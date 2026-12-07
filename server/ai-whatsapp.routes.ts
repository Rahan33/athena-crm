import { Router, Request } from 'express';
import path from 'path';
import { prisma, runWithTenant, currentTenantId, getDefaultTenantId } from './db';
import makeWASocket, { useMultiFileAuthState as loadBaileysAuthState, DisconnectReason, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import pino from 'pino';
import twilio from 'twilio';
import { twilioConfig } from './env';
import { generateAICompletion, type AIProviderId } from './ai.service';
import { AuthenticatedUser, encryptSensitiveField } from './security.middleware';

const router = Router();

// --------------------------------------------------------
// WHATSAPP WEB SESSIONS, ONE PER TENANT
// Each tenant links its own phone. Sessions, QR codes, replies and logs never cross tenants.
// --------------------------------------------------------
type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

interface WhatsAppSession {
  tenantId: string | undefined;
  socket: any;
  qr: string | null;
  status: ConnectionStatus;
  activeNumber: string | null;
}

const sessions = new Map<string, WhatsAppSession>();
const NO_TENANT = '__none__';

function sessionFor(tenantId: string | undefined): WhatsAppSession {
  const key = tenantId || NO_TENANT;
  let session = sessions.get(key);
  if (!session) {
    session = { tenantId, socket: null, qr: null, status: 'disconnected', activeNumber: null };
    sessions.set(key, session);
  }
  return session;
}

/**
 * Login data folder for a tenant's WhatsApp link. The default tenant keeps the original
 * folder so an existing link survives; other tenants get their own folder.
 */
async function authFolderFor(tenantId: string | undefined): Promise<string> {
  const defaultTenantId = await getDefaultTenantId();
  if (!tenantId || tenantId === defaultTenantId) return 'whatsapp_auth_info';
  return path.join('whatsapp_auth_info_tenants', tenantId.replace(/[^a-zA-Z0-9_-]/g, ''));
}

const tenantOf = (req: Request & { user?: AuthenticatedUser }) => req.user?.tenantId;

async function generateWhatsAppReply(inboundText: string, provider: AIProviderId = 'auto', model?: string, apiKey?: string) {
  const products = await prisma.product.findMany({ take: 12, select: { name: true, sku: true, price: true, stock: true } }).catch(() => []);
  const catalogContext = products.length > 0
    ? products.map(p => `${p.name} (SKU: ${p.sku}, Price: ${p.price}, Stock: ${p.stock})`).join('; ')
    : 'No catalog items configured yet.';

  return generateAICompletion({
    provider,
    model,
    apiKey,
    systemPrompt: `You are Athena Business OS WhatsApp AI Assistant. Reply concisely, politely, and accurately to customer WhatsApp messages using the live product inventory below. Never invent prices or order numbers.\nLive Catalog: ${catalogContext}`,
    prompt: inboundText
  });
}

async function startWhatsAppWeb(session: WhatsAppSession) {
  if (session.status === 'connected' || session.status === 'connecting') return;

  session.status = 'connecting';
  session.qr = null;
  // Baileys events fire outside any request, so database work re-enters the tenant explicitly.
  const inTenant = <T>(fn: () => Promise<T>) => runWithTenant(session.tenantId, fn);

  try {
    const { state, saveCreds } = await loadBaileysAuthState(await authFolderFor(session.tenantId));
    const { version } = await fetchLatestBaileysVersion();

    const socket = makeWASocket({
      version,
      logger: pino({ level: 'silent' }) as any,
      printQRInTerminal: false,
      auth: state,
      generateHighQualityLinkPreview: true,
    });
    session.socket = socket;

    socket.ev.on('creds.update', saveCreds);

    socket.ev.on('connection.update', async (update: any) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        session.qr = await QRCode.toDataURL(qr);
      }

      if (connection === 'close') {
        const shouldReconnect = (lastDisconnect?.error as any)?.output?.statusCode !== DisconnectReason.loggedOut;
        console.log(`WhatsApp connection closed (tenant ${session.tenantId ?? 'none'}). Reconnecting:`, shouldReconnect);
        session.status = 'disconnected';
        session.qr = null;
        session.socket = null;
        if (shouldReconnect) {
          void startWhatsAppWeb(session);
        }
      } else if (connection === 'open') {
        console.log(`WhatsApp Web connected (tenant ${session.tenantId ?? 'none'})`);
        session.status = 'connected';
        session.qr = null;
        session.activeNumber = socket?.user?.id?.split(':')[0] || 'Unknown';
      }
    });

    socket.ev.on('messages.upsert', async (m: any) => {
      const msg = m.messages[0];
      if (!msg.message || msg.key.fromMe) return;

      const senderNumber = msg.key.remoteJid?.split('@')[0];
      const textMessage = msg.message?.conversation || msg.message?.extendedTextMessage?.text || '';
      if (!textMessage) return;

      await inTenant(async () => {
        const aiResult = await generateWhatsAppReply(textMessage);
        const aiResponse = aiResult.live
          ? aiResult.text
          : `Thanks for reaching out! We received: "${textMessage}". ${aiResult.text}`;

        await prisma.aiInteractionLog.create({
          data: {
            customerName: 'WhatsApp User (' + senderNumber + ')',
            channel: 'WhatsApp',
            inboundMessage: textMessage,
            aiResponse,
            provider: aiResult.provider,
            model: aiResult.model
          }
        }).catch(err => console.error('Failed to persist AI interaction log:', err));

        if (session.socket && session.status === 'connected') {
          try {
            await session.socket.sendMessage(msg.key.remoteJid!, { text: aiResponse });
          } catch (err) {
            console.error('Error sending reply via Baileys:', err);
          }
        }
      }).catch(err => console.error('WhatsApp auto-reply failed:', err));
    });

  } catch (err) {
    console.error('Error starting WhatsApp Web:', err);
    session.status = 'disconnected';
  }
}

// --------------------------------------------------------
// API ENDPOINTS FOR FRONTEND INTEGRATION
// --------------------------------------------------------

router.get('/web-status', async (req, res) => {
  const session = sessionFor(tenantOf(req));
  res.json({
    success: true,
    status: session.status,
    qrCode: session.qr,
    activeNumber: session.activeNumber
  });
});

router.post('/web-connect', async (req, res) => {
  const session = sessionFor(tenantOf(req));
  if (session.status === 'disconnected') {
    void startWhatsAppWeb(session);
  }
  res.json({ success: true, message: 'Connection started' });
});

router.post('/web-disconnect', async (req, res) => {
  const session = sessionFor(tenantOf(req));
  if (session.socket) {
    try { session.socket.logout(); } catch { /* already closed */ }
    session.socket = null;
  }
  session.status = 'disconnected';
  session.qr = null;
  session.activeNumber = null;
  res.json({ success: true, message: 'Logged out' });
});

router.get('/logs', async (req, res) => {
  try {
    const logs = await prisma.aiInteractionLog.findMany({
      orderBy: { timestamp: 'desc' },
      take: 100
    });
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load interaction logs' });
  }
});

router.post('/test-reply', async (req, res) => {
  try {
    const { customerName = 'Test Customer', message, provider = 'auto', model, apiKey } = req.body;
    if (!message) return res.status(400).json({ error: 'message is required' });
    const aiResult = await generateWhatsAppReply(message, provider, model, apiKey);
    const saved = await prisma.aiInteractionLog.create({
      data: {
        customerName,
        channel: 'WhatsApp',
        inboundMessage: message,
        aiResponse: aiResult.text,
        provider: aiResult.provider,
        model: aiResult.model
      }
    });
    res.status(201).json({ ...saved, live: aiResult.live, warning: aiResult.warning });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to generate AI reply' });
  }
});

// Provider API keys are stored encrypted and never sent back to the browser.
function publicAccount<T extends { apiKey?: string | null }>(account: T) {
  const { apiKey, ...rest } = account;
  return { ...rest, hasApiKey: Boolean(apiKey) };
}

// Original Meta/Twilio Accounts DB Routes (kept for backward compatibility)
router.get('/accounts', async (req, res) => {
  try {
    const accounts = await prisma.whatsAppAccount.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ success: true, accounts: accounts.map(publicAccount) });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to load accounts' });
  }
});
router.post('/accounts/connect', async (req, res) => {
  const { phoneNumber, businessName, provider, apiKey } = req.body;
  if (!phoneNumber || !businessName) {
    return res.status(400).json({ success: false, error: 'phoneNumber and businessName are required' });
  }
  const storedKey = apiKey ? encryptSensitiveField(String(apiKey)) : undefined;
  try {
    let account = await prisma.whatsAppAccount.findUnique({ where: { phoneNumber } });
    if (account) {
      account = await prisma.whatsAppAccount.update({
        where: { phoneNumber },
        data: { businessName, provider, ...(storedKey ? { apiKey: storedKey } : {}), status: 'Connected', webhookUrl: 'https://api.athena.com/webhooks/whatsapp' }
      });
    } else {
      account = await prisma.whatsAppAccount.create({ data: { phoneNumber, businessName, provider, apiKey: storedKey, status: 'Connected', webhookUrl: 'https://api.athena.com/webhooks/whatsapp' } });
    }
    res.json({ success: true, account: publicAccount(account) });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to connect account' });
  }
});
router.post('/accounts/:id/disconnect', async (req, res) => {
  try {
    const account = await prisma.whatsAppAccount.update({
      where: { id: req.params.id },
      data: { status: 'Disconnected', apiKey: null }
    });
    res.json({ success: true, account: publicAccount(account) });
  } catch {
    res.status(404).json({ success: false, error: 'Account not found' });
  }
});

// Unified Outbound WhatsApp & SMS Dispatcher (uses the calling tenant's WhatsApp session)
export async function sendUnifiedMessage(params: { to?: string; phone?: string; message: string; channel?: 'whatsapp' | 'sms' }) {
  const rawRecipient = (params.to || params.phone || '').trim();
  const cleanPhone = rawRecipient.replace(/[^0-9]/g, '');
  const channel = params.channel || 'whatsapp';
  const message = params.message || '';
  const session = sessions.get(currentTenantId() || NO_TENANT);

  // 1. Log in Prisma CommunicationLog
  try {
    const adminUser = await prisma.user.findFirst();
    await prisma.communicationLog.create({
      data: {
        type: channel === 'sms' ? 'SMS' : 'WhatsApp',
        direction: 'Outbound',
        content: `[To: ${rawRecipient}] ${message}`,
        createdById: adminUser ? adminUser.id : null
      }
    });
  } catch (e) {
    console.error('Failed to log communication:', e);
  }

  // 2. If this tenant's WhatsApp Web session is connected and channel is whatsapp, send live
  if (channel === 'whatsapp' && session?.socket && session.status === 'connected' && cleanPhone) {
    try {
      await session.socket.sendMessage(`${cleanPhone}@s.whatsapp.net`, { text: message });
      await prisma.aiInteractionLog.create({
        data: {
          customerName: `Outbound (${cleanPhone})`,
          channel: 'WhatsApp',
          inboundMessage: '(Outbound Dispatch)',
          aiResponse: message,
          provider: 'baileys-web',
          model: 'whatsapp-web'
        }
      }).catch(() => null);
      return {
        success: true,
        transport: 'baileys-web',
        recipient: cleanPhone,
        message: 'WhatsApp message sent live via connected WhatsApp Web session'
      };
    } catch (err) {
      console.error('Baileys send failed, falling back:', err);
    }
  }

  // 3. Try Twilio when explicitly requested via SMS or configured
  if (rawRecipient && twilioConfig.configured) {
    try {
      const client = twilio(twilioConfig.accountSid, twilioConfig.authToken);
      let formattedTo = rawRecipient.startsWith('+') ? rawRecipient : '+' + rawRecipient;
      if (channel === 'whatsapp') formattedTo = 'whatsapp:' + formattedTo;
      const fromNumber = channel === 'whatsapp' ? 'whatsapp:' + twilioConfig.whatsappFrom : twilioConfig.smsFrom;
      const msg = await client.messages.create({ body: message, from: fromNumber, to: formattedTo });
      await prisma.telephonyCallLog.create({
        data: {
          id: msg.sid,
          callId: 'MSG-' + msg.sid.substring(0, 6),
          contactName: 'Outbound Dispatch',
          phoneNumber: formattedTo,
          direction: 'Outbound',
          durationSeconds: 0,
          status: 'Sent',
          agentName: 'Unified Messaging',
          tagsJson: JSON.stringify([channel === 'whatsapp' ? 'WhatsApp' : 'SMS']),
          hasRecording: false
        }
      }).catch(() => null);
      return {
        success: true,
        transport: 'twilio',
        sid: msg.sid,
        status: msg.status,
        recipient: cleanPhone,
        whatsappUrl: `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`,
        message: 'Message dispatched via Twilio and logged'
      };
    } catch (twilioErr) {
      // Fall back to WhatsApp Web URL / logged scaffold
    }
  }

  const whatsappUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
  return {
    success: true,
    transport: 'web-link',
    recipient: cleanPhone,
    whatsappUrl,
    message: 'Message logged in CRM communications with WhatsApp Web dispatch link'
  };
}

router.post('/send', async (req, res) => {
  try {
    const { to, phone, message, channel } = req.body;
    if (!message) return res.status(400).json({ success: false, error: 'Message content is required' });
    const result = await sendUnifiedMessage({ to, phone, message, channel });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to dispatch message' });
  }
});

export default router;

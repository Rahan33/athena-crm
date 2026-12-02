import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import makeWASocket, { useMultiFileAuthState as loadBaileysAuthState, DisconnectReason, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import pino from 'pino';
import twilio from 'twilio';
import { twilioConfig } from './env';
import { generateAICompletion, type AIProviderId } from './ai.service';

const router = Router();
const prisma = new PrismaClient();


// --------------------------------------------------------
// IN-MEMORY SOCKET STATE FOR WHATSAPP WEB CONNECTION
// --------------------------------------------------------
let waSocket: any = null;
let currentQR: string | null = null;
let connectionStatus: 'disconnected' | 'connecting' | 'connected' = 'disconnected';
let activeUserNumber: string | null = null;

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

async function startWhatsAppWeb() {
  if (connectionStatus === 'connected' || connectionStatus === 'connecting') return;
  
  connectionStatus = 'connecting';
  currentQR = null;

  try {
    const { state, saveCreds } = await loadBaileysAuthState('whatsapp_auth_info');
    const { version } = await fetchLatestBaileysVersion();

    waSocket = makeWASocket({
      version,
      logger: pino({ level: 'silent' }) as any,
      printQRInTerminal: false,
      auth: state,
      generateHighQualityLinkPreview: true,
    });

    waSocket.ev.on('creds.update', saveCreds);

    waSocket.ev.on('connection.update', async (update: any) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        currentQR = await QRCode.toDataURL(qr);
      }

      if (connection === 'close') {
        const shouldReconnect = (lastDisconnect?.error as any)?.output?.statusCode !== DisconnectReason.loggedOut;
        console.log('WhatsApp connection closed. Reconnecting:', shouldReconnect);
        connectionStatus = 'disconnected';
        currentQR = null;
        waSocket = null;
        if (shouldReconnect) {
          startWhatsAppWeb();
        }
      } else if (connection === 'open') {
        console.log('WhatsApp Web Connected!');
        connectionStatus = 'connected';
        currentQR = null;
        activeUserNumber = waSocket?.user?.id?.split(':')[0] || 'Unknown';
      }
    });

    waSocket.ev.on('messages.upsert', async (m: any) => {
      const msg = m.messages[0];
      if (!msg.message || msg.key.fromMe) return;

      const senderNumber = msg.key.remoteJid?.split('@')[0];
      const textMessage = msg.message?.conversation || msg.message?.extendedTextMessage?.text || '';

      if (textMessage) {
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

        if (waSocket && connectionStatus === 'connected') {
          try {
            await waSocket.sendMessage(msg.key.remoteJid!, { text: aiResponse });
          } catch (err) {
            console.error('Error sending reply via Baileys:', err);
          }
        }
      }
    });

  } catch (err) {
    console.error("Error starting WhatsApp Web:", err);
    connectionStatus = 'disconnected';
  }
}

// --------------------------------------------------------
// API ENDPOINTS FOR FRONTEND INTEGRATION
// --------------------------------------------------------

router.get('/web-status', async (req, res) => {
  res.json({
    success: true,
    status: connectionStatus,
    qrCode: currentQR,
    activeNumber: activeUserNumber
  });
});

router.post('/web-connect', async (req, res) => {
  if (connectionStatus === 'disconnected') {
    startWhatsAppWeb();
  }
  res.json({ success: true, message: "Connection started" });
});

router.post('/web-disconnect', async (req, res) => {
  if (waSocket) {
    waSocket.logout();
    waSocket = null;
  }
  connectionStatus = 'disconnected';
  currentQR = null;
  res.json({ success: true, message: "Logged out" });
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

// Original Meta/Twilio Accounts DB Routes (kept for backward compatibility)
router.get('/accounts', async (req, res) => {
  try {
    const accounts = await prisma.whatsAppAccount.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ success: true, accounts });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});
router.post('/accounts/connect', async (req, res) => {
  const { phoneNumber, businessName, provider, apiKey } = req.body;
  try {
    let account = await prisma.whatsAppAccount.findUnique({ where: { phoneNumber } });
    if (account) {
      account = await prisma.whatsAppAccount.update({
        where: { phoneNumber },
        data: { businessName, provider, apiKey, status: 'Connected', webhookUrl: 'https://api.athena.com/webhooks/whatsapp' }
      });
    } else {
      account = await prisma.whatsAppAccount.create({ data: { phoneNumber, businessName, provider, apiKey, status: 'Connected', webhookUrl: 'https://api.athena.com/webhooks/whatsapp' } });
    }
    res.json({ success: true, account });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});
router.post('/accounts/:id/disconnect', async (req, res) => {
  try {
    const account = await prisma.whatsAppAccount.update({
      where: { id: req.params.id },
      data: { status: 'Disconnected', apiKey: null }
    });
    res.json({ success: true, account });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Unified Outbound WhatsApp & SMS Dispatcher
export async function sendUnifiedMessage(params: { to?: string; phone?: string; message: string; channel?: 'whatsapp' | 'sms' }) {
  const rawRecipient = (params.to || params.phone || '').trim();
  const cleanPhone = rawRecipient.replace(/[^0-9]/g, '');
  const channel = params.channel || 'whatsapp';
  const message = params.message || '';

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

  // 2. If Baileys WhatsApp Web is connected and channel is whatsapp, send live
  if (channel === 'whatsapp' && waSocket && connectionStatus === 'connected' && cleanPhone) {
    try {
      await waSocket.sendMessage(`${cleanPhone}@s.whatsapp.net`, { text: message });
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
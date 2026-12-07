import { Router } from 'express';
import express from 'express';
import twilio from 'twilio';
import { prisma } from './db';
import { sendUnifiedMessage } from './ai-whatsapp.routes';
import { generateAICompletion } from './ai.service';
import { twilioConfig } from './env';

const router = Router();

const isProduction = process.env.NODE_ENV === 'production';

/** Public base URL Twilio uses to reach this server (set PUBLIC_BASE_URL behind a proxy or load balancer). */
function publicBaseUrl(req: express.Request): string {
  return (process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
}

/**
 * Twilio webhooks are public URLs, so only accept requests signed by Twilio
 * (X-Twilio-Signature: HMAC of the URL + form params, keyed with the account auth token).
 * For local testing without Twilio, TWILIO_SKIP_WEBHOOK_VALIDATION=true is honoured outside production only.
 */
export function verifyTwilioSignature(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!isProduction && process.env.TWILIO_SKIP_WEBHOOK_VALIDATION === 'true') return next();
  if (!twilioConfig.authToken) {
    return res.status(503).json({ error: 'Twilio is not configured on the server.' });
  }
  const signature = req.get('X-Twilio-Signature');
  const url = publicBaseUrl(req) + req.originalUrl;
  if (!signature || !twilio.validateRequest(twilioConfig.authToken, signature, url, req.body || {})) {
    return res.status(403).json({ error: 'Invalid Twilio signature' });
  }
  next();
}
// Endpoint to generate Access Token for WebRTC Client
router.get('/token', (req, res) => {
  const { accountSid, apiKey, apiSecret, twimlAppSid } = twilioConfig;
  if (!accountSid || !apiKey || !apiSecret || !twimlAppSid) {
    return res.status(503).json({ error: 'Twilio Voice is not configured on the server.' });
  }

  const AccessToken = twilio.jwt.AccessToken;
  const VoiceGrant = AccessToken.VoiceGrant;

  const identity = 'agent-' + Math.random().toString(36).substring(7);

  const voiceGrant = new VoiceGrant({
    outgoingApplicationSid: twimlAppSid,
    incomingAllow: true,
  });

  const token = new AccessToken(accountSid, apiKey, apiSecret, { identity });
  token.addGrant(voiceGrant);

  res.json({
    identity: identity,
    token: token.toJwt(),
  });
});

// TwiML webhook for outbound calls
router.post('/voice', verifyTwilioSignature, async (req, res) => {
  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();
  const body = req.body || {};
  let callerId = body.CallerId || ''; 
  if (callerId && !callerId.startsWith('+')) callerId = '+' + callerId.trim();
  callerId = callerId.replace(/\s/g, '');
  
  let to = body.To || '';
  if (to && !to.startsWith('+')) to = '+' + to.trim();
  to = to.replace(/\s/g, '');
  const callSid = body.CallSid;

  if (callSid) {
    await prisma.telephonyCallLog.upsert({
      where: { id: callSid },
      update: { status: 'In Progress' },
      create: {
        id: callSid,
        callId: 'TEL-' + callSid.substring(0, 6),
        contactName: 'Twilio Outbound',
        phoneNumber: to || 'Unknown',
        direction: 'Outbound',
        durationSeconds: 0,
        status: 'In Progress',
        agentName: 'Enterprise Agent',
        tagsJson: JSON.stringify(['Twilio']),
        hasRecording: false
      }
    }).catch(() => null);
  }

  const dial = response.dial({
    callerId: callerId,
    record: 'record-from-answer',
    recordingStatusCallback: `${publicBaseUrl(req)}/api/telephony/recording-status`
  });
  
  if (to) {
    dial.number(to);
  } else {
    response.say('Welcome to Athena CRM.');
  }

  res.set('Content-Type', 'text/xml');
  res.send(response.toString());
});

// Webhook for when recording finishes
router.post('/recording-status', verifyTwilioSignature, async (req, res) => {
  const body = req.body || {};
  const callSid = body.CallSid;
  const recordingUrl = body.RecordingUrl;
  const duration = body.RecordingDuration;
  
  if (callSid) {
    await prisma.telephonyCallLog.updateMany({
      where: { id: callSid },
      data: {
        hasRecording: true,
        recordingUrl: recordingUrl ? `${recordingUrl}.mp3` : null,
        durationSeconds: parseInt(duration) || 0,
        status: 'Completed'
      }
    }).catch(() => null);
  }
  
  res.sendStatus(200);
});

router.post('/debug-error', (req, res) => { console.log('[FRONTEND ERROR]', req.body); res.sendStatus(200); });

// Delegate SMS/WhatsApp sends to the unified messaging dispatcher
router.post('/send-message', async (req, res) => {
  try {
    const { to, message, channel } = req.body;
    const result = await sendUnifiedMessage({ to, message, channel });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Incoming Webhook for Twilio to hit when a customer replies
router.post('/webhook/incoming', express.urlencoded({ extended: true }), verifyTwilioSignature, async (req, res) => {
  const From = req.body.From || '';
  const Body = req.body.Body || '';
  const incomingMsg = Body.toLowerCase();
  
  let intent = 'General Inquiry';
  if (incomingMsg.includes('order') || incomingMsg.includes('track') || incomingMsg.includes('where is')) {
    intent = 'Order Tracking';
  } else if (incomingMsg.includes('hours') || incomingMsg.includes('open')) {
    intent = 'Business Hours';
  } else if (incomingMsg.includes('support') || incomingMsg.includes('help')) {
    intent = 'Support Request';
  }

  const aiResult = await generateAICompletion({
    systemPrompt: 'You are Athena CRM Support AI replying via SMS/WhatsApp webhook. Keep replies concise (1-2 sentences) and helpful.',
    prompt: `Customer (${From}) wrote: "${Body}". Detected intent: ${intent}.`
  });

  const aiReply = aiResult.live
    ? aiResult.text
    : (intent === 'Order Tracking'
      ? 'We received your order tracking inquiry and our team is checking your dispatch status shortly.'
      : intent === 'Support Request'
      ? 'We have logged your support request and an agent will follow up with you shortly.'
      : 'Thank you for contacting Athena CRM! Our team will assist you shortly.');

  try {
     const MessagingResponse = twilio.twiml.MessagingResponse;
     const response = new MessagingResponse();
     response.message(aiReply);
     
     await prisma.telephonyCallLog.create({
       data: {
         id: 'IN-' + Math.random().toString(36).substring(7),
         callId: 'MSG-IN-' + Math.random().toString(36).substring(4),
         contactName: 'Customer Inquiry',
         phoneNumber: From || 'Unknown',
         direction: 'Inbound',
         durationSeconds: 0,
         status: 'Resolved',
         agentName: aiResult.live ? `AI Bot (${aiResult.provider})` : 'AI Bot',
         tagsJson: JSON.stringify(['Inbound', 'AI Handled', intent]),
         hasRecording: false
       }
     }).catch(() => null);

     res.set('Content-Type', 'text/xml');
     res.send(response.toString());
  } catch (err: any) {
     console.error('Webhook Error:', err);
     res.status(500).json({ error: err.message });
  }
});

export default router;

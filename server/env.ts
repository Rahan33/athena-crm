import dotenv from 'dotenv';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Read a required secret from the environment.
 * In production a missing value stops the server instead of silently using a
 * well-known default. In development a placeholder is used with a warning.
 */
function requireSecret(name: string, devFallback: string): string {
  const value = process.env[name];
  if (value) return value;
  if (isProduction) {
    throw new Error(`Missing required environment variable ${name}. Set it in server/.env or your deployment secrets.`);
  }
  console.warn(`[env] ${name} is not set; using an insecure development placeholder.`);
  return devFallback;
}

export const JWT_SECRET = requireSecret('JWT_SECRET', 'dev-only-jwt-secret-change-me');

// aes-256-cbc needs exactly 32 bytes
export const ENCRYPTION_KEY = requireSecret('ENCRYPTION_KEY', '0123456789abcdef0123456789abcdef');
if (Buffer.byteLength(ENCRYPTION_KEY) !== 32) {
  throw new Error('ENCRYPTION_KEY must be exactly 32 bytes (e.g. 32 hex characters).');
}

/** Twilio is optional: when not configured, Twilio sending is skipped. */
export const twilioConfig = {
  accountSid: process.env.TWILIO_ACCOUNT_SID || '',
  authToken: process.env.TWILIO_AUTH_TOKEN || '',
  // Twilio Voice (browser calling) uses an API key pair + TwiML app
  apiKey: process.env.TWILIO_API_KEY || '',
  apiSecret: process.env.TWILIO_API_SECRET || '',
  twimlAppSid: process.env.TWILIO_TWIML_APP_SID || '',
  smsFrom: process.env.TWILIO_SMS_FROM || '+17372508034',
  // Twilio's public WhatsApp sandbox number
  whatsappFrom: process.env.TWILIO_WHATSAPP_FROM || '+14155238886',
  get configured() {
    return Boolean(this.accountSid && this.authToken);
  },
};

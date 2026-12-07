/**
 * Regression tests for the login, webhook, upload, CORS and AI-host hardening.
 * Runs against its own throwaway database (server/prisma/test-auth-hardening.db).
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import twilio from 'twilio';
import { startTestServer, makeApi, type TestServer } from './helpers/test-server';

const TWILIO_TEST_TOKEN = 'test-twilio-auth-token';
const ALLOWED_ORIGIN = 'https://allowed.example';

let server: TestServer;
const api = makeApi(() => server.baseUrl);
let adminToken = '';

before(async () => {
  // Read once when the server modules load, so set them first (dotenv never overrides these).
  process.env.TWILIO_AUTH_TOKEN = TWILIO_TEST_TOKEN;
  process.env.TWILIO_ACCOUNT_SID = 'ACtest';
  process.env.CORS_ORIGIN = ALLOWED_ORIGIN;
  delete process.env.TWILIO_SKIP_WEBHOOK_VALIDATION;
  server = await startTestServer('auth-hardening');
  const res = await api('/api/auth/login', { method: 'POST', body: { username: 'admin', password: 'skillstar@2026' } });
  assert.equal(res.status, 200);
  adminToken = res.data.token;
});

after(async () => {
  await server?.close();
});

test('The master password backdoor no longer works', async () => {
  const res = await api('/api/auth/login', { method: 'POST', body: { username: 'admin', password: 'master123' } });
  assert.equal(res.status, 401);
});

test('Plain-text passwords in the database are hashed at startup and still log in', async () => {
  const { migrateLegacyCredentials } = await import('../auth.routes');
  const tenant = await server.rawPrisma.tenant.findUnique({ where: { code: 'ATHENA-HQ' } });
  await server.rawPrisma.user.create({
    data: {
      username: 'legacy.user', email: 'legacy@athena.test', name: 'Legacy', password: 'OldPlain#123',
      role: 'Employee', department: 'General', status: 'APPROVED', tenantId: tenant.id
    }
  });

  await migrateLegacyCredentials();

  const { PrismaClient } = await import('@prisma/client');
  const direct = new PrismaClient();
  const row = await direct.user.findUnique({ where: { username: 'legacy.user' }, select: { password: true } });
  await direct.$disconnect();
  assert.match(row!.password, /^\$2[aby]\$/, 'password should now be a bcrypt hash');

  const res = await api('/api/auth/login', { method: 'POST', body: { username: 'legacy.user', password: 'OldPlain#123' } });
  assert.equal(res.status, 200);
});

test('Repeated failed logins lock the account for that client', async () => {
  for (let i = 0; i < 10; i++) {
    const bad = await api('/api/auth/login', { method: 'POST', body: { username: 'hr@athena.com', password: `wrong-${i}` } });
    assert.equal(bad.status, 401);
  }
  const locked = await api('/api/auth/login', { method: 'POST', body: { username: 'hr@athena.com', password: 'password123' } });
  assert.equal(locked.status, 429, 'correct password is refused while locked out');
});

test('Company portal: hashed passwords, OTP attempt limit, token-based admin endpoints', async () => {
  const email = 'owner@acme.test';
  const password = 'Acme#Pass123';

  assert.equal((await api('/api/auth/company-register', { method: 'POST', body: { companyName: 'Acme', email, password: 'short' } })).status, 400);
  assert.equal((await api('/api/auth/company-register', { method: 'POST', body: { companyName: 'Acme', email, password } })).status, 200);

  // Stored as a hash, never the password itself
  const { PrismaClient } = await import('@prisma/client');
  const direct = new PrismaClient();
  const { persistNamespace } = await import('../state-store');
  await persistNamespace('auth');
  const stored = await direct.persistedState.findUnique({ where: { key: 'auth:companies' } });
  await direct.$disconnect();
  assert.ok(stored, 'company store persisted');
  assert.ok(!stored!.payload.includes(password), 'plain-text password must not be stored');

  assert.equal((await api('/api/auth/company-login', { method: 'POST', body: { email, password: 'wrong-password' } })).status, 401);
  assert.equal((await api('/api/auth/company-login', { method: 'POST', body: { email: 'nobody@x.test', password } })).status, 401);

  // Wrong codes burn the OTP after 5 tries
  let login = await api('/api/auth/company-login', { method: 'POST', body: { email, password } });
  assert.equal(login.status, 200);
  const burned = login.data.fallbackOtp as string;
  assert.match(burned, /^\d{6}$/);
  for (let i = 0; i < 5; i++) {
    const wrong = burned === '000000' ? '111111' : '000000';
    assert.equal((await api('/api/auth/verify-otp', { method: 'POST', body: { email, otp: wrong } })).status, 401);
  }
  assert.equal((await api('/api/auth/verify-otp', { method: 'POST', body: { email, otp: burned } })).status, 401, 'OTP is void after too many attempts');

  login = await api('/api/auth/company-login', { method: 'POST', body: { email, password } });
  const verified = await api('/api/auth/verify-otp', { method: 'POST', body: { email, otp: login.data.fallbackOtp } });
  assert.equal(verified.status, 200);
  const companyToken = verified.data.token;

  // Admin endpoints need the company admin's token, not a password in the URL
  assert.equal((await api(`/api/auth/company-details?email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`)).status, 401);
  const details = await api('/api/auth/company-details', { token: companyToken });
  assert.equal(details.status, 200);
  assert.ok(!JSON.stringify(details.data).includes('passwordHash'));

  const added = await api('/api/auth/add-subuser', {
    method: 'POST', token: companyToken,
    body: { subUsername: 'clerk', subPassword: 'Clerk#Pass123', permissions: ['tickets'] }
  });
  assert.equal(added.status, 200);
  assert.deepEqual(added.data.subUsers, [{ username: 'clerk', permissions: ['tickets'] }]);

  // A staff token is not a company admin
  assert.equal((await api('/api/auth/add-subuser', { method: 'POST', token: adminToken, body: { subUsername: 'x', subPassword: 'Xxxxxxxx1' } })).status, 403);

  const subLogin = await api('/api/auth/company-login', { method: 'POST', body: { email, subUsername: 'clerk', password: 'Clerk#Pass123' } });
  assert.equal(subLogin.status, 200);
});

test('Twilio webhooks only accept requests signed by Twilio', async () => {
  const path = '/api/telephony/recording-status';
  const params = { CallSid: 'CA123', RecordingUrl: 'https://api.twilio.com/rec', RecordingDuration: '5' };
  const body = new URLSearchParams(params).toString();
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };

  const unsigned = await fetch(server.baseUrl + path, { method: 'POST', headers, body });
  assert.equal(unsigned.status, 403);

  const forged = await fetch(server.baseUrl + path, { method: 'POST', headers: { ...headers, 'X-Twilio-Signature': 'forged' }, body });
  assert.equal(forged.status, 403);

  const signature = twilio.getExpectedTwilioSignature(TWILIO_TEST_TOKEN, server.baseUrl + path, params);
  const signed = await fetch(server.baseUrl + path, { method: 'POST', headers: { ...headers, 'X-Twilio-Signature': signature }, body });
  assert.equal(signed.status, 200);
});

test('Uploads: unsafe types refused, files stored under random names', async () => {
  const upload = async (name: string, content: string, type: string) => {
    const form = new FormData();
    form.append('file', new Blob([content], { type }), name);
    return fetch(server.baseUrl + '/api/upload', { method: 'POST', headers: { Authorization: `Bearer ${adminToken}` }, body: form });
  };

  assert.equal((await upload('evil.html', '<script>alert(1)</script>', 'text/html')).status, 400);
  assert.equal((await upload('evil.svg', '<svg onload="alert(1)"/>', 'image/svg+xml')).status, 400);

  const ok = await upload('../../quarterly notes.txt', 'hello', 'text/plain');
  assert.equal(ok.status, 200);
  const { url } = await ok.json();
  const storedName = url.split('/uploads/')[1];
  assert.match(storedName, /^[0-9a-f-]{36}\.txt$/, 'random name, original name not used on disk');

  const served = await fetch(`${server.baseUrl}/uploads/${storedName}`);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('x-content-type-options'), 'nosniff');
});

test('CORS only allows configured origins', async () => {
  const preflight = (origin: string) => fetch(server.baseUrl + '/api/health', {
    method: 'OPTIONS',
    headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' }
  });
  assert.equal((await preflight(ALLOWED_ORIGIN)).headers.get('access-control-allow-origin'), ALLOWED_ORIGIN);
  assert.equal((await preflight('capacitor://localhost')).headers.get('access-control-allow-origin'), 'capacitor://localhost');
  assert.equal((await preflight('https://evil.example')).headers.get('access-control-allow-origin'), null);
});

test('AI requests cannot point the server at arbitrary hosts', async () => {
  const { resolveOllamaHost } = await import('../ai.service');
  const fallback = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
  assert.equal(resolveOllamaHost('http://169.254.169.254/latest/meta-data'), fallback);
  assert.equal(resolveOllamaHost('http://internal-db:5432'), fallback);
  assert.equal(resolveOllamaHost('not a url'), fallback);
  assert.equal(resolveOllamaHost(fallback), new URL(fallback).origin);
});

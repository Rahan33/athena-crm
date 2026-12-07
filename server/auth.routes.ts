import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { JWT_SECRET } from './env';
import { MODULES, getPermissionEntry, normalizeRole } from './rbac';
import { createApprovalWorkflow } from './approvals.routes';
import { registerPersistedStore, persistNamespace } from './state-store';
import { AuthenticatedUser, authenticateToken, authRateLimiter } from './security.middleware';

const router = Router();
// Separate client: the shared rawPrisma omits password hashes, which login needs.
const prisma = new PrismaClient();

const isProduction = process.env.NODE_ENV === 'production';
const BCRYPT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;

interface CompanySubUser {
  username: string;
  passwordHash: string;
  permissions: string[];
}

interface CompanyAccount {
  companyName: string;
  email: string;
  passwordHash: string;
  role: 'CompanyAdmin';
  subUsers: CompanySubUser[];
}

let companies: CompanyAccount[] = [];
registerPersistedStore('auth', 'companies', () => companies, v => { companies = v; });

interface OtpRecord {
  otpHash: string;
  expires: number;
  attempts: number;
  loginRole: string;
  loginUsername: string;
  permissions: string[];
}
const otpStore = new Map<string, OtpRecord>();
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

export const isBcryptHash = (value: unknown): value is string =>
  typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value);

// A real bcrypt hash to compare against when the account does not exist, so a
// missing account takes as long to reject as a wrong password (no user enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('athena-dummy-password', BCRYPT_ROUNDS);

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

function buildUserPermissionsMap(rawRole: string, moduleAdminScopes?: string[]) {
  const perms: Record<string, any> = {};
  for (const mod of MODULES) {
    perms[mod] = getPermissionEntry(rawRole, mod, moduleAdminScopes);
  }
  return perms;
}

function parseModuleScopes(raw?: string | null): string[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

// ------------------------------------------
// Email delivery for company OTPs
// SMTP_URL (e.g. smtps://user:pass@smtp.example.com) is used when set.
// Without it, development uses a throwaway Ethereal inbox; production refuses to send.
// ------------------------------------------
const MAIL_FROM = process.env.SMTP_FROM || '"Athena OS" <noreply@athena.local>';
let transporter: nodemailer.Transporter | null = null;
let usingTestInbox = false;

if (process.env.SMTP_URL) {
  transporter = nodemailer.createTransport(process.env.SMTP_URL);
} else if (!isProduction && process.env.NODE_ENV !== 'test') {
  nodemailer.createTestAccount().then((account) => {
    transporter = nodemailer.createTransport({
      host: account.smtp.host,
      port: account.smtp.port,
      secure: account.smtp.secure,
      auth: { user: account.user, pass: account.pass },
    });
    usingTestInbox = true;
  }).catch(err => console.warn('[auth] Could not create a test mail inbox:', err?.message || err));
}

// ------------------------------------------
// Failed-login lockout (per IP + account), on top of the per-IP authRateLimiter
// ------------------------------------------
const LOGIN_MAX_FAILURES = 10;
const LOGIN_FAILURE_WINDOW_MS = 15 * 60 * 1000;
const loginFailures = new Map<string, { count: number; resetAt: number }>();

const failureKey = (req: Request, identifier: string) =>
  `${req.ip || req.socket.remoteAddress || 'unknown'}:${identifier.toLowerCase()}`;

function isLockedOut(key: string): number {
  const entry = loginFailures.get(key);
  if (!entry) return 0;
  if (Date.now() > entry.resetAt) {
    loginFailures.delete(key);
    return 0;
  }
  return entry.count >= LOGIN_MAX_FAILURES ? Math.ceil((entry.resetAt - Date.now()) / 1000) : 0;
}

function recordLoginFailure(key: string) {
  const now = Date.now();
  const entry = loginFailures.get(key);
  if (!entry || now > entry.resetAt) {
    loginFailures.set(key, { count: 1, resetAt: now + LOGIN_FAILURE_WINDOW_MS });
  } else {
    entry.count++;
  }
}

function tooManyAttempts(res: Response, retryAfterSeconds: number) {
  res.setHeader('Retry-After', String(retryAfterSeconds));
  return res.status(429).json({
    error: 'Too many failed login attempts. Please try again later.',
    retryAfterSeconds
  });
}

/**
 * Hash any credentials still stored in plain text (accounts created by older versions).
 * Runs once at startup; afterwards login only accepts bcrypt hashes.
 */
export async function migrateLegacyCredentials(): Promise<void> {
  const legacyUsers = await prisma.user.findMany({
    where: { NOT: { password: { startsWith: '$2' } } },
    select: { id: true, password: true }
  });
  for (const u of legacyUsers) {
    if (isBcryptHash(u.password)) continue;
    await prisma.user.update({
      where: { id: u.id },
      data: { password: await bcrypt.hash(u.password, BCRYPT_ROUNDS) }
    });
  }

  let companiesChanged = false;
  for (const company of companies as any[]) {
    if (!company.passwordHash && typeof company.password === 'string') {
      company.passwordHash = await bcrypt.hash(company.password, BCRYPT_ROUNDS);
      delete company.password;
      companiesChanged = true;
    }
    for (const sub of company.subUsers || []) {
      if (!sub.passwordHash && typeof sub.password === 'string') {
        sub.passwordHash = await bcrypt.hash(sub.password, BCRYPT_ROUNDS);
        delete sub.password;
        companiesChanged = true;
      }
    }
  }
  if (companiesChanged) await persistNamespace('auth');

  if (legacyUsers.length || companiesChanged) {
    console.log(`[auth] Hashed legacy plain-text passwords (${legacyUsers.length} staff account(s)${companiesChanged ? ', company accounts' : ''}).`);
  }
}

// ==========================================
// 1. UNIFIED STAFF AUTH (Prisma DB + JWT)
// ==========================================

router.post('/login', authRateLimiter, async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const identifier = username || email;

    if (typeof identifier !== 'string' || typeof password !== 'string' || !identifier || !password) {
      return res.status(400).json({ error: 'Username/email and password required' });
    }

    const key = failureKey(req, identifier);
    const lockedFor = isLockedOut(key);
    if (lockedFor) return tooManyAttempts(res, lockedFor);

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: identifier },
          { email: identifier }
        ]
      }
    });

    // Only bcrypt hashes are accepted; legacy plain-text values are hashed at startup.
    const storedHash = user && isBcryptHash(user.password) ? user.password : DUMMY_HASH;
    const isPasswordValid = (await bcrypt.compare(password, storedHash)) && Boolean(user) && storedHash !== DUMMY_HASH;

    if (!user || !isPasswordValid) {
      recordLoginFailure(key);
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    loginFailures.delete(key);

    if (user.status !== 'APPROVED') {
      return res.status(403).json({ error: 'Account is pending approval by Admin' });
    }

    const normRole = normalizeRole(user.role);
    const moduleAdminScopes = parseModuleScopes((user as any).moduleAdminScopesJson);
    const payload = {
      id: user.id,
      userId: user.id,
      name: user.name,
      email: user.email,
      role: normRole,
      department: user.department,
      tenantId: (user as any).tenantId || undefined,
      branchId: (user as any).branchId || undefined,
      managerId: (user as any).managerId || undefined,
      customerId: (user as any).customerId || undefined,
      moduleAdminScopes
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
    res.json({
      token,
      user: {
        ...payload,
        username: user.username,
        status: user.status,
        permissions: buildUserPermissionsMap(normRole, moduleAdminScopes)
      }
    });
  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/me', authenticateToken, async (req: Request & { user?: AuthenticatedUser }, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  res.json({
    user: {
      ...req.user,
      permissions: buildUserPermissionsMap(req.user.role, req.user.moduleAdminScopes)
    }
  });
});

router.post('/register', authRateLimiter, async (req, res) => {
  try {
    const { username, email, password, name, department } = req.body;

    if (!username || !email || !password || !name) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] }
    });

    if (existingUser) {
      return res.status(400).json({ error: 'Username or email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const defaultTenant = await prisma.tenant.findUnique({ where: { code: 'ATHENA-HQ' } }).catch(() => null);
    const defaultBranch = defaultTenant
      ? await prisma.branch.findFirst({ where: { tenantId: defaultTenant.id } }).catch(() => null)
      : null;

    const createdUser = await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        name,
        department: department || 'General',
        role: 'Employee',
        status: 'PENDING',
        tenantId: defaultTenant?.id || null,
        branchId: defaultBranch?.id || null
      }
    });

    await createApprovalWorkflow({
      entityType: 'UserRegistration',
      entityId: createdUser.id,
      title: `New Staff Account: ${createdUser.name} (@${createdUser.username})`,
      summary: `Email: ${createdUser.email} | Department: ${createdUser.department}`,
      requesterId: createdUser.id,
      requesterName: createdUser.name,
      department: createdUser.department,
      tenantId: defaultTenant?.id || undefined
    }).catch(() => null);

    res.json({ message: 'Registration successful. Pending admin approval.' });
  } catch (error) {
    console.error('Registration failed:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// ==========================================
// 2. COMPANY PORTAL & OTP AUTH (Sub-Users)
// ==========================================

const findCompany = (email: unknown) =>
  typeof email === 'string' ? companies.find(c => c.email.toLowerCase() === email.toLowerCase()) : undefined;

/** Company data safe to send to the browser (no password hashes). */
function publicCompany(company: CompanyAccount) {
  return {
    companyName: company.companyName,
    email: company.email,
    role: company.role,
    subUsers: company.subUsers.map(u => ({ username: u.username, permissions: u.permissions }))
  };
}

/** Company admin endpoints use the company admin's login token, never a password in the request. */
function requireCompanyAdmin(req: Request & { user?: AuthenticatedUser; company?: CompanyAccount }, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  if (req.user.rawRole !== 'CompanyAdmin') return res.status(403).json({ error: 'Only the company admin can do this' });
  const company = findCompany(req.user.email);
  if (!company) return res.status(404).json({ error: 'Company not found' });
  req.company = company;
  next();
}

router.post('/company-register', authRateLimiter, async (req, res) => {
  const { companyName, email, password } = req.body;
  if (!companyName || !email || !password) return res.status(400).json({ error: 'All fields required' });
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'A valid email is required' });
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
  }
  if (findCompany(email)) return res.status(400).json({ error: 'Already registered' });

  companies.push({
    companyName: String(companyName),
    email,
    passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    role: 'CompanyAdmin',
    subUsers: []
  });
  await persistNamespace('auth');
  res.json({ message: 'Registration successful' });
});

router.post('/company-login', authRateLimiter, async (req, res) => {
  const { email, password, subUsername } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  const key = failureKey(req, `company:${email}:${subUsername || ''}`);
  const lockedFor = isLockedOut(key);
  if (lockedFor) return tooManyAttempts(res, lockedFor);

  const company = findCompany(email);
  let loginRole = 'CompanyAdmin';
  let loginUsername = 'Admin';
  let permissions = ['all'];
  let valid = false;

  if (company && subUsername) {
    const subUser = company.subUsers.find(u => u.username === subUsername);
    valid = await bcrypt.compare(password, subUser?.passwordHash || DUMMY_HASH) && Boolean(subUser);
    if (subUser) {
      loginRole = 'CompanyMember';
      loginUsername = subUser.username;
      permissions = subUser.permissions;
    }
  } else {
    valid = await bcrypt.compare(password, company?.passwordHash || DUMMY_HASH) && Boolean(company);
  }

  // Same answer for an unknown company and a wrong password.
  if (!company || !valid) {
    recordLoginFailure(key);
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  loginFailures.delete(key);

  const otp = crypto.randomInt(100000, 1000000).toString();
  otpStore.set(company.email.toLowerCase(), {
    otpHash: sha256(otp),
    expires: Date.now() + OTP_TTL_MS,
    attempts: 0,
    loginRole,
    loginUsername,
    permissions
  });

  if (!transporter) {
    if (isProduction) {
      otpStore.delete(company.email.toLowerCase());
      return res.status(503).json({ error: 'Email delivery is not configured. Set SMTP_URL on the server.' });
    }
    // Development only: no mail server, so hand the code back for testing.
    console.log(`[OTP][dev] ${company.email} (${loginUsername}): ${otp}`);
    return res.json({ message: 'OTP generated (development mode, no mail server)', fallbackOtp: otp });
  }

  try {
    const info = await transporter.sendMail({
      from: MAIL_FROM,
      to: company.email,
      subject: `Your Athena login code (${loginUsername})`,
      text: `Your one-time login code is ${otp}. It expires in 10 minutes.`,
    });
    return res.json({
      message: 'OTP sent to company email',
      ...(usingTestInbox ? { previewUrl: nodemailer.getTestMessageUrl(info) } : {})
    });
  } catch (err) {
    console.error('[auth] Failed to send OTP email:', (err as Error)?.message || err);
    otpStore.delete(company.email.toLowerCase());
    return res.status(502).json({ error: 'Could not send the login code. Please try again.' });
  }
});

router.post('/verify-otp', authRateLimiter, (req, res) => {
  const { email, otp } = req.body;
  if (typeof email !== 'string' || typeof otp !== 'string') {
    return res.status(400).json({ error: 'Email and OTP required' });
  }
  const storeKey = email.toLowerCase();
  const record = otpStore.get(storeKey);
  if (!record || Date.now() > record.expires) {
    otpStore.delete(storeKey);
    return res.status(401).json({ error: 'Invalid or expired OTP' });
  }
  if (!safeEqual(sha256(otp.trim()), record.otpHash)) {
    record.attempts++;
    if (record.attempts >= OTP_MAX_ATTEMPTS) otpStore.delete(storeKey); // must log in again for a new code
    return res.status(401).json({ error: 'Invalid or expired OTP' });
  }
  otpStore.delete(storeKey);

  const company = findCompany(email);
  if (!company) return res.status(401).json({ error: 'Invalid or expired OTP' });

  const token = jwt.sign(
    {
      id: company.email,
      userId: company.email,
      name: `${company.companyName} (${record.loginUsername})`,
      email: company.email,
      role: 'Customer',
      rawRole: record.loginRole,
      department: 'External'
    },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
  res.json({
    token,
    user: {
      email: company.email,
      companyName: company.companyName,
      name: `${company.companyName} (${record.loginUsername})`,
      role: record.loginRole,
      username: record.loginUsername,
      permissions: record.permissions
    }
  });
});

router.post('/add-subuser', requireCompanyAdmin, async (req: Request & { company?: CompanyAccount }, res) => {
  const company = req.company!;
  const { subUsername, subPassword, permissions } = req.body;

  if (typeof subUsername !== 'string' || !subUsername.trim()) {
    return res.status(400).json({ error: 'Sub-username is required' });
  }
  if (typeof subPassword !== 'string' || subPassword.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
  }
  if (company.subUsers.length >= 4) {
    return res.status(403).json({ error: 'Limit reached. Please purchase more licenses.' });
  }
  if (company.subUsers.find(u => u.username === subUsername)) {
    return res.status(400).json({ error: 'Sub-username already exists' });
  }

  company.subUsers.push({
    username: subUsername.trim(),
    passwordHash: await bcrypt.hash(subPassword, BCRYPT_ROUNDS),
    permissions: Array.isArray(permissions) ? permissions.map(String) : []
  });
  await persistNamespace('auth');
  res.json({ message: 'Sub-user added', subUsers: publicCompany(company).subUsers });
});

router.post('/remove-subuser', requireCompanyAdmin, async (req: Request & { company?: CompanyAccount }, res) => {
  const company = req.company!;
  const { subUsername } = req.body;
  company.subUsers = company.subUsers.filter(u => u.username !== subUsername);
  await persistNamespace('auth');
  res.json({ message: 'Sub-user removed', subUsers: publicCompany(company).subUsers });
});

router.get('/company-details', requireCompanyAdmin, (req: Request & { company?: CompanyAccount }, res) => {
  res.json({ company: publicCompany(req.company!) });
});

export default router;

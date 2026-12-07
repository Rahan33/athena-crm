import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { prisma, rawPrisma, runWithTenant, getDefaultTenantId } from './db';
import { JWT_SECRET, ENCRYPTION_KEY } from './env';
import {
  MatrixModule,
  MatrixRole,
  hasModulePermission,
  normalizeRole,
  type ScopedActor
} from './rbac';

const IV_LENGTH = 16;

export interface SecurityAuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: string;
  ipAddress: string;
  userAgent: string;
  method: string;
  endpoint: string;
  statusCode: number;
  latencyMs: number;
  status: 'SUCCESS' | 'WARNING' | 'FORBIDDEN' | 'FAILED';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  actionSummary: string;
}

const MAX_AUDIT_LOGS = 1000;
export const securityAuditLogs: SecurityAuditLog[] = [];

export function recordAuditLog(
  log: Omit<SecurityAuditLog, 'id' | 'timestamp'> & {
    entity?: string;
    entityId?: string;
    tenantId?: string;
    beforeJson?: string;
    afterJson?: string;
  }
) {
  // Never store credentials that arrive in a URL (tokens, keys, passwords).
  log = {
    ...log,
    endpoint: String(log.endpoint || '').replace(
      /([?&](?:token|access_token|api_key|apikey|key|password|otp)=)[^&#]*/gi,
      '$1[REDACTED]'
    )
  };
  const newLog: SecurityAuditLog = {
    id: `SEC-AUDIT-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
    timestamp: new Date().toISOString(),
    userId: log.userId,
    userName: log.userName,
    userRole: log.userRole,
    ipAddress: log.ipAddress,
    userAgent: log.userAgent,
    method: log.method,
    endpoint: log.endpoint,
    statusCode: log.statusCode,
    latencyMs: log.latencyMs,
    status: log.status,
    severity: log.severity,
    actionSummary: log.actionSummary
  };
  securityAuditLogs.unshift(newLog);
  if (securityAuditLogs.length > MAX_AUDIT_LOGS) {
    securityAuditLogs.pop();
  }

  // Persist asynchronously to Prisma AuditLog (fallback to userId: null if unauthenticated/missing FK)
  const validUserId =
    log.userId && log.userId !== 'anonymous' && log.userId !== 'system' ? log.userId : null;
  const derivedEntity =
    log.entity ||
    log.endpoint
      .replace(/^\/api\//, '')
      .split('?')[0]
      .split('/')
      .slice(0, 2)
      .join(':') ||
    'system';

  void prisma.auditLog
    .create({
      data: {
        tenantId: log.tenantId || null,
        action: `${log.method} ${log.status}`,
        entity: derivedEntity,
        entityId: log.entityId || null,
        details: log.actionSummary,
        userId: validUserId,
        userName: log.userName,
        userRole: log.userRole,
        method: log.method,
        endpoint: log.endpoint,
        statusCode: log.statusCode,
        severity: log.severity,
        ipAddress: log.ipAddress,
        beforeJson: log.beforeJson || null,
        afterJson: log.afterJson || null
      }
    })
    .catch(async () => {
      if (validUserId) {
        await prisma.auditLog
          .create({
            data: {
              tenantId: log.tenantId || null,
              action: `${log.method} ${log.status}`,
              entity: derivedEntity,
              entityId: log.entityId || null,
              details: log.actionSummary,
              userId: null,
              userName: log.userName,
              userRole: log.userRole,
              method: log.method,
              endpoint: log.endpoint,
              statusCode: log.statusCode,
              severity: log.severity,
              ipAddress: log.ipAddress
            }
          })
          .catch(() => null);
      }
    });
}

// ------------------------------------------
// 1. ENTERPRISE SECURITY HEADERS (Helmet-grade)
// ------------------------------------------
export function enterpriseSecurityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: https: blob:; connect-src 'self' * ws: wss:;"
  );
  res.removeHeader('X-Powered-By');
  next();
}

// ------------------------------------------
// 2. RATE LIMITER & BRUTE-FORCE SHIELD
// ------------------------------------------
interface RateLimitBucket {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitBucket>();

export function createRateLimiter(options: { maxRequests: number; windowMs: number; label: string }) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const key = `${options.label}:${ip}`;
    const now = Date.now();

    let bucket = rateLimitStore.get(key);
    if (!bucket || now > bucket.resetTime) {
      bucket = { count: 1, resetTime: now + options.windowMs };
      rateLimitStore.set(key, bucket);
    } else {
      bucket.count++;
    }

    res.setHeader('X-RateLimit-Limit', options.maxRequests);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, options.maxRequests - bucket.count));
    res.setHeader('X-RateLimit-Reset', Math.ceil(bucket.resetTime / 1000));

    if (bucket.count > options.maxRequests) {
      recordAuditLog({
        userId: 'anonymous',
        userName: 'Anonymous Client',
        userRole: 'Unauthenticated',
        ipAddress: ip,
        userAgent: req.headers['user-agent'] || 'Unknown',
        method: req.method,
        endpoint: req.originalUrl,
        statusCode: 429,
        latencyMs: 1,
        status: 'FORBIDDEN',
        severity: 'HIGH',
        actionSummary: `Rate limit threshold of ${options.maxRequests} req/${options.windowMs / 1000}s exceeded.`
      });

      return res.status(429).json({
        error: 'Too Many Requests',
        message: `Enterprise DDoS rate limit exceeded for ${options.label}. Please back off and try again later.`,
        retryAfterSeconds: Math.ceil((bucket.resetTime - now) / 1000)
      });
    }

    next();
  };
}

export const authRateLimiter = createRateLimiter({ maxRequests: 60, windowMs: 5 * 60 * 1000, label: 'AuthGuard' });
export const apiRateLimiter = createRateLimiter({ maxRequests: 1000, windowMs: 60 * 1000, label: 'GlobalApiGuard' });

// ------------------------------------------
// 3. RBAC AUTHENTICATION & FAIL-CLOSED VERIFICATION
// ------------------------------------------
export interface AuthenticatedUser extends ScopedActor {
  id: string;
  name: string;
  email: string;
  role: MatrixRole;
  rawRole?: string;
  department: string;
  tenantId?: string;
  branchId?: string;
  managerId?: string;
  customerId?: string;
  moduleAdminScopes?: string[];
}

const PUBLIC_API_PREFIXES = [
  '/api/auth/',
  '/api/health',
  '/api/telephony/voice',
  '/api/telephony/recording-status',
  '/api/telephony/webhook/incoming'
];

function isPublicRequest(req: Request): boolean {
  if (!req.path.startsWith('/api')) return true;
  return PUBLIC_API_PREFIXES.some(prefix => req.path.startsWith(prefix) || req.path === prefix.replace(/\/$/, ''));
}

// Current role/tenant/status per user, so admin changes apply without waiting for the token to expire.
const USER_CACHE_MS = 15_000;
const userCache = new Map<string, { at: number; row: any | null }>();

export function invalidateUserCache(userId?: string) {
  if (userId) userCache.delete(userId);
  else userCache.clear();
}

async function loadCurrentUser(userId: string) {
  const hit = userCache.get(userId);
  if (hit && Date.now() - hit.at < USER_CACHE_MS) return hit.row;
  const row = await rawPrisma.user
    .findUnique({
      where: { id: userId },
      select: {
        id: true, name: true, email: true, role: true, department: true, status: true,
        tenantId: true, branchId: true, managerId: true, customerId: true, moduleAdminScopesJson: true
      }
    })
    .catch(() => null);
  userCache.set(userId, { at: Date.now(), row });
  return row;
}

function parseScopes(raw?: string | null): string[] | undefined {
  if (!raw) return undefined;
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Verify a JWT and build the request user from the token plus the user's current
 * database record. Returns null when the token is invalid or the account is no longer active.
 * Shared by HTTP requests and Socket.io connections.
 */
export async function resolveAuthenticatedUser(token: string): Promise<AuthenticatedUser | null> {
  let decoded: any;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
  if (!decoded || typeof decoded !== 'object') return null;

  const id = decoded.id || decoded.userId;
  if (!id) return null;

  const dbUser = await loadCurrentUser(String(id));
  if (dbUser && dbUser.status !== 'APPROVED') return null; // disabled, rejected or still pending

  const rawRole = dbUser?.role ?? decoded.rawRole ?? decoded.role ?? 'Employee';
  const tenantId = dbUser?.tenantId ?? decoded.tenantId ?? (await getDefaultTenantId()) ?? undefined;

  return {
    id: String(id),
    name: dbUser?.name ?? decoded.name ?? 'Authenticated User',
    email: dbUser?.email ?? decoded.email ?? '',
    role: normalizeRole(dbUser?.role ?? decoded.role ?? 'Employee'),
    rawRole,
    department: dbUser?.department ?? decoded.department ?? 'General',
    tenantId,
    branchId: dbUser?.branchId ?? decoded.branchId ?? undefined,
    managerId: dbUser?.managerId ?? decoded.managerId ?? undefined,
    customerId: dbUser?.customerId ?? decoded.customerId ?? undefined,
    moduleAdminScopes: dbUser
      ? parseScopes(dbUser.moduleAdminScopesJson)
      : Array.isArray(decoded.moduleAdminScopes) ? decoded.moduleAdminScopes : undefined
  };
}

export function authenticateToken(req: Request & { user?: AuthenticatedUser }, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  // Tokens are only accepted in the Authorization header (never in the URL, where they leak into logs).
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : undefined;

  if (!token) {
    if (isPublicRequest(req)) {
      return next();
    }
    return res.status(401).json({
      error: 'Authentication required',
      message: 'Missing Bearer token. Please log in to obtain a JWT token.'
    });
  }

  resolveAuthenticatedUser(token)
    .then(user => {
      if (!user) {
        if (isPublicRequest(req)) return next();
        return res.status(401).json({ error: 'Invalid or expired authentication token.' });
      }
      req.user = user;
      // Every database query made while handling this request is limited to the user's tenant.
      runWithTenant(user.tenantId, () => next());
    })
    .catch(next);
}

/**
 * Re-enter the tenant context after body parsing. Body parsers resume on stream
 * events that run outside the context set in authenticateToken, so mount this
 * after express.json()/urlencoded().
 */
export function bindTenantContext(req: Request & { user?: AuthenticatedUser }, _res: Response, next: NextFunction) {
  if (!req.user) return next();
  runWithTenant(req.user.tenantId, () => next());
}

// Legacy Role-Based Authorization Guard (preserved + normalized)
export function requireRole(allowedRoles: string[]) {
  const normalizedAllowed = allowedRoles.map(r => normalizeRole(r));
  return (req: Request & { user?: AuthenticatedUser }, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const userNorm = normalizeRole(req.user.role);
    if (!allowedRoles.includes(req.user.role) && !normalizedAllowed.includes(userNorm)) {
      recordAuditLog({
        userId: req.user.id,
        userName: req.user.name,
        userRole: req.user.role,
        tenantId: req.user.tenantId,
        ipAddress: req.ip || '127.0.0.1',
        userAgent: req.headers['user-agent'] || 'Unknown',
        method: req.method,
        endpoint: req.originalUrl,
        statusCode: 403,
        latencyMs: 1,
        status: 'FORBIDDEN',
        severity: 'MEDIUM',
        actionSummary: `Access denied. Endpoint requires one of [${allowedRoles.join(', ')}] roles.`
      });

      return res.status(403).json({
        error: 'Forbidden',
        message: `Insufficient role permissions. Required: ${allowedRoles.join(', ')}. Current: ${req.user.role}`
      });
    }

    next();
  };
}

// Phase 0 Module Permission Matrix Guard
export function requireModulePermission(module: MatrixModule, required?: 'V' | 'E' | 'A' | 'F' | 'T') {
  return (req: Request & { user?: AuthenticatedUser }, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    let action = required;
    if (!action) {
      if (req.method === 'GET' || req.method === 'HEAD') {
        action = 'V';
      } else if (
        /\/(approve|reject|decision|refund|close-shift|sync-payroll)/i.test(req.path)
      ) {
        action = 'A';
      } else {
        action = 'E';
      }
    }

    const allowed = hasModulePermission(req.user.role, module, action, req.user.moduleAdminScopes);
    if (!allowed) {
      recordAuditLog({
        userId: req.user.id,
        userName: req.user.name,
        userRole: req.user.role,
        tenantId: req.user.tenantId,
        entity: module,
        ipAddress: req.ip || '127.0.0.1',
        userAgent: req.headers['user-agent'] || 'Unknown',
        method: req.method,
        endpoint: req.originalUrl,
        statusCode: 403,
        latencyMs: 1,
        status: 'FORBIDDEN',
        severity: 'MEDIUM',
        actionSummary: `RBAC matrix denied ${req.user.role} (${action}) access on module ${module}.`
      });

      return res.status(403).json({
        error: 'Forbidden',
        message: `Role "${req.user.role}" does not have "${action}" permission for module "${module}".`
      });
    }

    next();
  };
}

// ------------------------------------------
// 4. AUTOMATIC SECURITY AUDIT INTERCEPTOR
// ------------------------------------------
export function auditInterceptor(req: Request & { user?: AuthenticatedUser }, res: Response, next: NextFunction) {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const isMutating = ['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method);
    const isExport = req.originalUrl.toLowerCase().includes('export');
    const isAuth = req.originalUrl.includes('/auth/');

    if (isMutating || isExport || isAuth || res.statusCode >= 400) {
      const user = req.user || {
        id: 'anonymous',
        name: 'Unauthenticated User',
        role: 'Guest' as any,
        email: '',
        department: ''
      };

      const severity: SecurityAuditLog['severity'] =
        res.statusCode >= 500
          ? 'HIGH'
          : res.statusCode === 403 || res.statusCode === 401
          ? 'MEDIUM'
          : 'LOW';

      recordAuditLog({
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        tenantId: (user as AuthenticatedUser).tenantId,
        ipAddress: req.ip || req.socket.remoteAddress || '127.0.0.1',
        userAgent: req.headers['user-agent'] || 'Unknown',
        method: req.method,
        endpoint: req.originalUrl,
        statusCode: res.statusCode,
        latencyMs: duration,
        status: res.statusCode < 400 ? 'SUCCESS' : res.statusCode === 403 ? 'FORBIDDEN' : 'FAILED',
        severity,
        actionSummary: `${req.method} ${req.originalUrl} executed in ${duration}ms [HTTP ${res.statusCode}]`
      });
    }
  });

  next();
}

// ------------------------------------------
// 5. DATA PRIVACY & CRYPTOGRAPHY UTILITIES
// ------------------------------------------
export function encryptSensitiveField(text: string): string {
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
  } catch {
    return text;
  }
}

export function decryptSensitiveField(text: string): string {
  try {
    const textParts = text.split(':');
    const iv = Buffer.from(textParts.shift()!, 'hex');
    const encryptedText = Buffer.from(textParts.join(':'), 'hex');
    const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
  } catch {
    return text;
  }
}

export function maskPAN(pan?: string): string {
  if (!pan || pan.length < 5) return '*****';
  return pan.slice(0, 3) + '****' + pan.slice(-2);
}

export function maskAadhaar(aadhaar?: string): string {
  if (!aadhaar || aadhaar.length < 4) return 'XXXX-XXXX-XXXX';
  return 'XXXX-XXXX-' + aadhaar.slice(-4);
}

export function maskBankAccount(acc?: string): string {
  if (!acc || acc.length < 4) return '******';
  return '******' + acc.slice(-4);
}

export function maskSalaryAmount(amount: number, userRole: string): string {
  const norm = normalizeRole(userRole);
  if (['Super Admin', 'Module Admin', 'HR', 'Finance'].includes(norm)) {
    return `₹${amount.toLocaleString()}`;
  }
  return '₹ ***,*** (Confidential)';
}

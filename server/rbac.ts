import { rawPrisma as prisma, getDefaultTenantId } from './db';


export const ROLES = [
  'Super Admin',
  'Module Admin',
  'Manager',
  'Employee',
  'HR',
  'Finance',
  'Sales',
  'IT Admin',
  'Customer'
] as const;

export type MatrixRole = (typeof ROLES)[number];

export const MODULES = [
  'CRM',
  'HR',
  'ERP',
  'Finance',
  'POS',
  'eCommerce',
  'Office',
  'AI',
  'IT',
  'Admin'
] as const;

export type MatrixModule = (typeof MODULES)[number];
export type AccessFlag = 'F' | 'E' | 'V' | 'T' | 'A' | 'NONE';
export type RowScope = 'own' | 'team' | 'department' | 'branch' | 'all';

export interface PermissionEntry {
  access: AccessFlag[];
  scope: RowScope;
  notes?: string;
}

export const DEFAULT_PERMISSION_MATRIX: Record<MatrixRole, Record<MatrixModule, PermissionEntry>> = {
  'Super Admin': {
    CRM: { access: ['F'], scope: 'all' },
    HR: { access: ['F'], scope: 'all' },
    ERP: { access: ['F'], scope: 'all' },
    Finance: { access: ['F'], scope: 'all' },
    POS: { access: ['F'], scope: 'all' },
    eCommerce: { access: ['F'], scope: 'all' },
    Office: { access: ['F'], scope: 'all' },
    AI: { access: ['F'], scope: 'all' },
    IT: { access: ['F'], scope: 'all' },
    Admin: { access: ['F'], scope: 'all' }
  },
  'Module Admin': {
    CRM: { access: ['F'], scope: 'all' },
    HR: { access: ['F'], scope: 'all' },
    ERP: { access: ['F'], scope: 'all' },
    Finance: { access: ['F'], scope: 'all' },
    POS: { access: ['F'], scope: 'all' },
    eCommerce: { access: ['F'], scope: 'all' },
    Office: { access: ['F'], scope: 'all' },
    AI: { access: ['F'], scope: 'all' },
    IT: { access: ['F'], scope: 'all' },
    Admin: { access: ['NONE'], scope: 'own' }
  },
  Manager: {
    CRM: { access: ['V', 'T', 'A'], scope: 'team', notes: 'V/T, A' },
    HR: { access: ['T', 'A'], scope: 'team', notes: 'Leave, OT' },
    ERP: { access: ['E', 'A'], scope: 'team' },
    Finance: { access: ['V'], scope: 'department', notes: 'Budget' },
    POS: { access: ['E', 'A'], scope: 'branch', notes: 'Refunds' },
    eCommerce: { access: ['E'], scope: 'branch' },
    Office: { access: ['E'], scope: 'all' },
    AI: { access: ['V'], scope: 'team' },
    IT: { access: ['NONE'], scope: 'own' },
    Admin: { access: ['NONE'], scope: 'own' }
  },
  Employee: {
    CRM: { access: ['V'], scope: 'own', notes: 'Assigned only' },
    HR: { access: ['T'], scope: 'own', notes: 'Own only' },
    ERP: { access: ['E'], scope: 'own', notes: 'Own + tasks' },
    Finance: { access: ['E'], scope: 'own', notes: 'Own expenses' },
    POS: { access: ['E'], scope: 'own', notes: 'Cashier' },
    eCommerce: { access: ['NONE'], scope: 'own' },
    Office: { access: ['E'], scope: 'all' },
    AI: { access: ['V'], scope: 'own', notes: 'Use only' },
    IT: { access: ['V'], scope: 'own', notes: 'Own devices/vault' },
    Admin: { access: ['NONE'], scope: 'own' }
  },
  HR: {
    CRM: { access: ['NONE'], scope: 'own' },
    HR: { access: ['F'], scope: 'all' },
    ERP: { access: ['NONE'], scope: 'own' },
    Finance: { access: ['V'], scope: 'all', notes: 'Payroll' },
    POS: { access: ['NONE'], scope: 'own' },
    eCommerce: { access: ['NONE'], scope: 'own' },
    Office: { access: ['E'], scope: 'all' },
    AI: { access: ['V'], scope: 'department' },
    IT: { access: ['NONE'], scope: 'own' },
    Admin: { access: ['NONE'], scope: 'own' }
  },
  Finance: {
    CRM: { access: ['V'], scope: 'all' },
    HR: { access: ['V'], scope: 'all', notes: 'Payroll data' },
    ERP: { access: ['V'], scope: 'all' },
    Finance: { access: ['F'], scope: 'all' },
    POS: { access: ['V'], scope: 'all' },
    eCommerce: { access: ['V'], scope: 'all' },
    Office: { access: ['E'], scope: 'all' },
    AI: { access: ['V'], scope: 'department' },
    IT: { access: ['NONE'], scope: 'own' },
    Admin: { access: ['NONE'], scope: 'own' }
  },
  Sales: {
    CRM: { access: ['F'], scope: 'all' },
    HR: { access: ['NONE'], scope: 'own' },
    ERP: { access: ['V'], scope: 'all' },
    Finance: { access: ['V'], scope: 'own', notes: 'Invoices' },
    POS: { access: ['NONE'], scope: 'own' },
    eCommerce: { access: ['E'], scope: 'all' },
    Office: { access: ['E'], scope: 'all' },
    AI: { access: ['V'], scope: 'own', notes: 'Use only' },
    IT: { access: ['NONE'], scope: 'own' },
    Admin: { access: ['NONE'], scope: 'own' }
  },
  'IT Admin': {
    CRM: { access: ['NONE'], scope: 'own' },
    HR: { access: ['NONE'], scope: 'own' },
    ERP: { access: ['NONE'], scope: 'own' },
    Finance: { access: ['NONE'], scope: 'own' },
    POS: { access: ['NONE'], scope: 'own' },
    eCommerce: { access: ['NONE'], scope: 'own' },
    Office: { access: ['NONE'], scope: 'own' },
    AI: { access: ['E'], scope: 'all' },
    IT: { access: ['F'], scope: 'all' },
    Admin: { access: ['E'], scope: 'all' }
  },
  Customer: {
    CRM: { access: ['NONE'], scope: 'own', notes: 'Portal tickets only via /api/portal' },
    HR: { access: ['NONE'], scope: 'own' },
    ERP: { access: ['NONE'], scope: 'own' },
    Finance: { access: ['NONE'], scope: 'own', notes: 'Portal invoices only via /api/portal' },
    POS: { access: ['NONE'], scope: 'own' },
    eCommerce: { access: ['NONE'], scope: 'own' },
    Office: { access: ['NONE'], scope: 'own' },
    AI: { access: ['NONE'], scope: 'own' },
    IT: { access: ['NONE'], scope: 'own' },
    Admin: { access: ['NONE'], scope: 'own' }
  }
};

// Dynamic in-memory cache synced with RolePermissionRule table
let dynamicMatrixCache: Record<string, Record<string, PermissionEntry>> | null = null;

export function normalizeRole(rawRole?: string | null): MatrixRole {
  const val = (rawRole || 'Employee').trim();
  const map: Record<string, MatrixRole> = {
    Admin: 'Super Admin',
    'Super Admin': 'Super Admin',
    superadmin: 'Super Admin',
    'Module Admin': 'Module Admin',
    Manager: 'Manager',
    Employee: 'Employee',
    HR: 'HR',
    HRBP: 'HR',
    Finance: 'Finance',
    Auditor: 'Finance',
    Sales: 'Sales',
    'IT Admin': 'IT Admin',
    Customer: 'Customer',
    'Customer/External': 'Customer',
    CompanyAdmin: 'Customer',
    CompanyMember: 'Customer'
  };
  return map[val] || 'Employee';
}

export async function refreshPermissionMatrixCache() {
  try {
    const rows = await prisma.rolePermissionRule.findMany();
    if (rows.length === 0) return;
    const next: Record<string, Record<string, PermissionEntry>> = {};
    for (const r of rows) {
      if (!next[r.role]) next[r.role] = {};
      next[r.role][r.module] = {
        access: r.access.split(',').map(s => s.trim()).filter(Boolean) as AccessFlag[],
        scope: (r.scope as RowScope) || 'own',
        notes: r.notes || undefined
      };
    }
    dynamicMatrixCache = next;
  } catch {
    // fallback to DEFAULT_PERMISSION_MATRIX before DB hydration
  }
}

export function getPermissionEntry(
  rawRole: string | undefined,
  module: MatrixModule,
  moduleAdminScopes?: string[]
): PermissionEntry {
  const role = normalizeRole(rawRole);
  if (role === 'Module Admin' && Array.isArray(moduleAdminScopes) && moduleAdminScopes.length > 0) {
    if (!moduleAdminScopes.includes(module)) {
      return { access: ['NONE'], scope: 'own', notes: 'Outside assigned Module Admin scope' };
    }
  }
  const override = dynamicMatrixCache?.[role]?.[module];
  return override || DEFAULT_PERMISSION_MATRIX[role][module];
}

export function hasModulePermission(
  rawRole: string | undefined,
  module: MatrixModule,
  required: 'V' | 'E' | 'A' | 'F' | 'T',
  moduleAdminScopes?: string[]
): boolean {
  const entry = getPermissionEntry(rawRole, module, moduleAdminScopes);
  if (entry.access.includes('NONE') && entry.access.length === 1) return false;
  if (entry.access.includes('F')) return true;
  if (required === 'V') {
    return entry.access.some(flag => ['F', 'E', 'V', 'T', 'A'].includes(flag));
  }
  if (required === 'E') {
    return entry.access.some(flag => ['F', 'E', 'T'].includes(flag));
  }
  if (required === 'A') {
    return entry.access.some(flag => ['F', 'A'].includes(flag));
  }
  if (required === 'T') {
    return entry.access.some(flag => ['F', 'E', 'T'].includes(flag));
  }
  return entry.access.includes(required);
}

export function resolveRowScope(
  rawRole: string | undefined,
  module: MatrixModule,
  moduleAdminScopes?: string[]
): RowScope {
  return getPermissionEntry(rawRole, module, moduleAdminScopes).scope;
}

export interface ScopedActor {
  id: string;
  role: string;
  department?: string;
  tenantId?: string;
  branchId?: string;
  managerId?: string;
  customerId?: string;
  moduleAdminScopes?: string[];
}

export function filterRecordsByScope<T extends Record<string, any>>(
  records: T[],
  actor: ScopedActor | undefined,
  module: MatrixModule,
  opts?: {
    ownerKeys?: string[];
    departmentKey?: string;
    branchKey?: string;
    tenantKey?: string;
  }
): T[] {
  if (!actor) return [];
  const scope = resolveRowScope(actor.role, module, actor.moduleAdminScopes);
  const tenantKey = opts?.tenantKey || 'tenantId';
  let list = records;

  // Enforce tenant isolation whenever records carry tenantId
  if (actor.tenantId) {
    list = list.filter(r => !r[tenantKey] || r[tenantKey] === actor.tenantId);
  }

  if (scope === 'all') return list;

  const ownerKeys = opts?.ownerKeys || ['userId', 'employeeId', 'assignedToId', 'requesterId', 'createdById', 'customerId', 'ownerId'];
  const deptKey = opts?.departmentKey || 'department';
  const branchKey = opts?.branchKey || 'branchId';

  if (scope === 'branch') {
    if (!actor.branchId) return list;
    return list.filter(r => !r[branchKey] || r[branchKey] === actor.branchId);
  }

  if (scope === 'department' || scope === 'team') {
    return list.filter(r => {
      if (actor.department && r[deptKey] && r[deptKey] === actor.department) return true;
      if (r.managerId && r.managerId === actor.id) return true;
      return ownerKeys.some(k => r[k] && (r[k] === actor.id || (actor.customerId && r[k] === actor.customerId)));
    });
  }

  // scope === 'own'
  return list.filter(r =>
    ownerKeys.some(k => r[k] && (r[k] === actor.id || (actor.customerId && r[k] === actor.customerId))) ||
    (actor.department && !ownerKeys.some(k => r[k]) && r[deptKey] === actor.department)
  );
}

export function canViewSensitiveHRFinance(rawRole?: string): boolean {
  const role = normalizeRole(rawRole);
  return role === 'Super Admin' || role === 'Module Admin' || role === 'HR' || role === 'Finance';
}

function maskEnd(val: string, keep = 4, maskChar = '*'): string {
  if (!val) return '';
  if (val.length <= keep) return maskChar.repeat(val.length);
  return maskChar.repeat(Math.max(4, val.length - keep)) + val.slice(-keep);
}

export function applyFieldMasking<T>(rawRole: string | undefined, data: T): T {
  if (canViewSensitiveHRFinance(rawRole) || data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(item => applyFieldMasking(rawRole, item)) as unknown as T;
  }

  if (typeof data !== 'object') {
    return data;
  }

  const clone: Record<string, any> = { ...(data as Record<string, any>) };
  if (clone.panNumber) clone.panNumber = maskEnd(String(clone.panNumber), 2);
  if (clone.aadhaarNumber) clone.aadhaarNumber = `XXXX-XXXX-${String(clone.aadhaarNumber).slice(-4)}`;
  if (clone.bankName) clone.bankName = 'Confidential Bank';
  if (clone.accountNumber) clone.accountNumber = maskEnd(String(clone.accountNumber), 4);
  if (clone.ifscCode) clone.ifscCode = '****CONFIDENTIAL';
  if ('ctc' in clone && clone.ctc !== undefined) clone.ctc = null;
  if ('baseSalary' in clone && clone.baseSalary !== undefined) clone.baseSalary = null;
  if ('netSalary' in clone && clone.netSalary !== undefined) clone.netSalary = null;
  if ('salary' in clone && clone.salary !== undefined) clone.salary = null;
  if (clone.ctcMasked === undefined && ('ctc' in clone || 'baseSalary' in clone)) {
    clone.salaryMasked = true;
  }
  if (clone.employeeDetail && typeof clone.employeeDetail === 'object') {
    clone.employeeDetail = applyFieldMasking(rawRole, clone.employeeDetail);
  }
  return clone as T;
}

export function assertSeparationOfDuties(creatorId?: string | null, approverId?: string | null): { allowed: boolean; reason?: string } {
  if (creatorId && approverId && creatorId === approverId) {
    return {
      allowed: false,
      reason: 'Separation of duties violation: the creator or requester cannot approve their own record.'
    };
  }
  return { allowed: true };
}

// ------------------------------------------
// Admin guard rails (privilege escalation protection)
// ------------------------------------------

/** Roles that can change security settings; only a Super Admin may grant or edit them. */
export const PRIVILEGED_ROLES: MatrixRole[] = ['Super Admin', 'Module Admin', 'IT Admin'];

export interface RoleChangeActor {
  id: string;
  role: string;
  tenantId?: string;
}

export interface RoleChangeTarget {
  id: string;
  role: string;
  tenantId?: string | null;
}

/**
 * Decide whether `actor` may change `target`'s role, status, tenant or module scopes.
 * - nobody edits their own access
 * - only a Super Admin grants, removes or edits a privileged role
 * - only a platform admin moves users between tenants
 * - admins only manage users in their own tenant (platform admins excepted)
 */
export function checkUserAccessChange(
  actor: RoleChangeActor,
  target: RoleChangeTarget,
  change: { role?: string; tenantId?: string | null; touchesAccess: boolean },
  isPlatformAdmin: boolean
): { allowed: boolean; reason?: string } {
  const actorRole = normalizeRole(actor.role);
  const currentRole = normalizeRole(target.role);
  const nextRole = change.role ? normalizeRole(change.role) : currentRole;

  if (change.touchesAccess && actor.id === target.id) {
    return { allowed: false, reason: 'You cannot change your own role, status, tenant or module scopes.' };
  }
  if (!isPlatformAdmin && target.tenantId && actor.tenantId && target.tenantId !== actor.tenantId) {
    return { allowed: false, reason: 'User belongs to another tenant.' };
  }
  if (
    (PRIVILEGED_ROLES.includes(currentRole) || PRIVILEGED_ROLES.includes(nextRole)) &&
    actorRole !== 'Super Admin'
  ) {
    return { allowed: false, reason: `Only a Super Admin can grant or change the ${[currentRole, nextRole].filter(r => PRIVILEGED_ROLES.includes(r)).join('/')} role.` };
  }
  if (change.tenantId !== undefined && change.tenantId !== (target.tenantId ?? null) && !isPlatformAdmin) {
    return { allowed: false, reason: 'Only a platform Super Admin can move users between tenants.' };
  }
  return { allowed: true };
}

/** A platform admin is a Super Admin of the default (platform) tenant; they may manage every tenant. */
export async function isPlatformAdmin(user?: { role: string; tenantId?: string } | null): Promise<boolean> {
  if (!user || normalizeRole(user.role) !== 'Super Admin') return false;
  const defaultTenantId = await getDefaultTenantId();
  return !user.tenantId || user.tenantId === defaultTenantId;
}

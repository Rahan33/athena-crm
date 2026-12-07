import { AsyncLocalStorage } from 'node:async_hooks';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Shared database access with automatic tenant isolation.
 *
 * - `prisma`    : use this everywhere. Inside a request it only reads/writes the
 *                 caller's tenant rows (set by authenticateToken / socket auth).
 * - `rawPrisma` : unscoped. Only for system tasks (seeding, migrations, the
 *                 login portal) that must see every tenant.
 *
 * Outside any tenant context (startup, public webhooks) reads are not filtered
 * and new rows are assigned to the default tenant.
 */

export const DEFAULT_TENANT_CODE = 'ATHENA-HQ';

// Password hashes are never returned by this client (the login portal uses its own client).
export const rawPrisma = new PrismaClient({ omit: { user: { password: true } } });

interface TenantContext {
  tenantId?: string;
}

const tenantStorage = new AsyncLocalStorage<TenantContext>();

export function runWithTenant<T>(tenantId: string | undefined, fn: () => T): T {
  return tenantStorage.run({ tenantId }, fn);
}

export function currentTenantId(): string | undefined {
  return tenantStorage.getStore()?.tenantId;
}

let cachedDefaultTenantId: string | null = null;

export async function getDefaultTenantId(): Promise<string | null> {
  if (cachedDefaultTenantId) return cachedDefaultTenantId;
  const tenant = await rawPrisma.tenant.findUnique({ where: { code: DEFAULT_TENANT_CODE } });
  cachedDefaultTenantId = tenant?.id ?? null;
  return cachedDefaultTenantId;
}

/** Models whose rows belong to a tenant. Child rows (e.g. PosOrderItem) follow their parent. */
export const TENANT_MODELS = new Set<string>([
  'User', 'ApprovalRequest', 'AuditLog',
  'LeaveRequest', 'Channel', 'Message', 'Lead', 'Customer', 'SalesDocument', 'SupportTicket',
  'CommunicationLog', 'EmployeeDetail', 'HemShift', 'AttendanceLog', 'LeaveBalance', 'PayrollRecord',
  'PerformanceReview', 'Task', 'JobOpening', 'FinanceTransaction', 'Product', 'Supplier', 'Project',
  'Asset', 'PosOrder', 'EmailMessage', 'MeetingSession', 'OnlineStoreSettings', 'WebProduct', 'WebOrder',
  'OndcOrder', 'PaymentTransaction', 'PaymentLink', 'WhatsAppAccount', 'AiInteractionLog', 'CrmDeal',
  'CrmGoal', 'CrmCampaign', 'TelephonyCallLog', 'HrDocument', 'HrCommunication', 'HrSurvey',
  'StatutoryReport', 'HrLetterTemplate', 'HrLetterHistory', 'HrFormSubmission', 'RecruitmentRequisition',
  'SourcingChannel', 'SourcingCampaign', 'RecruitmentCandidate', 'CandidateCommunication',
  'CommunicationTemplate', 'BackgroundScreening', 'OfferLetter'
]);

// model name -> (relation field -> related model name), used to reach nested creates
const RELATIONS = new Map<string, Map<string, string>>(
  Prisma.dmmf.datamodel.models.map(m => [
    m.name,
    new Map(m.fields.filter(f => f.kind === 'object').map(f => [f.name, f.type as string]))
  ])
);

const WHERE_OPS = new Set([
  'findMany', 'findFirst', 'findFirstOrThrow', 'count', 'aggregate', 'groupBy', 'updateMany', 'deleteMany'
]);
const UNIQUE_WHERE_OPS = new Set(['findUnique', 'findUniqueOrThrow', 'update', 'delete', 'upsert']);

const asArray = <T>(v: T | T[]) => (Array.isArray(v) ? v : [v]);

/**
 * Stamp tenantId onto a write payload and every nested create inside it.
 * stampSelf=false is for update payloads: the row itself keeps its tenant,
 * but rows created underneath it still get one.
 */
function stampTenant(model: string, data: any, tenantId: string | null, stampSelf = true): any {
  if (Array.isArray(data)) return data.map(d => stampTenant(model, d, tenantId, stampSelf));
  if (!data || typeof data !== 'object') return data;

  const out: Record<string, any> = { ...data };
  // (skip when the payload links the tenant through a relation, e.g. `tenant: { connect }`)
  if (stampSelf && TENANT_MODELS.has(model) && out.tenantId == null && !('tenant' in out) && tenantId) {
    out.tenantId = tenantId;
  }

  const relations = RELATIONS.get(model);
  if (!relations) return out;
  for (const [field, related] of relations) {
    const nested = out[field];
    if (!nested || typeof nested !== 'object' || Array.isArray(nested)) continue;
    const next: Record<string, any> = { ...nested };
    if (next.create) next.create = stampTenant(related, next.create, tenantId);
    if (next.createMany?.data) {
      next.createMany = { ...next.createMany, data: stampTenant(related, next.createMany.data, tenantId) };
    }
    if (next.connectOrCreate) {
      next.connectOrCreate = asArray(next.connectOrCreate).map((c: any) => ({
        ...c,
        create: stampTenant(related, c.create, tenantId)
      }));
    }
    if (next.upsert) {
      next.upsert = asArray(next.upsert).map((u: any) => ({
        ...u,
        create: stampTenant(related, u.create, tenantId),
        update: stampTenant(related, u.update, tenantId, false)
      }));
    }
    if (next.update && !Array.isArray(next.update)) {
      next.update = 'data' in next.update
        ? { ...next.update, data: stampTenant(related, next.update.data, tenantId, false) }
        : stampTenant(related, next.update, tenantId, false);
    }
    out[field] = next;
  }
  return out;
}

export const prisma = rawPrisma.$extends({
  name: 'tenant-isolation',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const contextTenant = currentTenantId();
        const writeTenant = contextTenant ?? (await getDefaultTenantId());
        const a: any = args ?? {};

        // Stamp tenant on everything this operation creates (including nested rows).
        if (operation === 'create' || operation === 'createMany') {
          a.data = stampTenant(model, a.data, writeTenant);
        } else if (operation === 'upsert') {
          a.create = stampTenant(model, a.create, writeTenant);
          a.update = stampTenant(model, a.update, writeTenant, false);
        } else if (operation === 'update' || operation === 'updateMany') {
          a.data = stampTenant(model, a.data, writeTenant, false); // never re-tenant the row itself
          if (contextTenant && a.data && 'tenantId' in a.data) delete a.data.tenantId;
        }

        // Restrict reads/updates/deletes to the caller's tenant.
        if (contextTenant && TENANT_MODELS.has(model)) {
          if (WHERE_OPS.has(operation)) {
            a.where = a.where ? { AND: [a.where, { tenantId: contextTenant }] } : { tenantId: contextTenant };
          } else if (UNIQUE_WHERE_OPS.has(operation)) {
            a.where = { ...(a.where ?? {}), tenantId: contextTenant };
          }
        }

        return query(a);
      }
    }
  }
});

export type DB = typeof prisma;

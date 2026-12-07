import express, { Request, Response } from 'express';
import { prisma, rawPrisma, currentTenantId } from './db';
import { AuthenticatedUser, recordAuditLog } from './security.middleware';
import { assertSeparationOfDuties, hasModulePermission, normalizeRole, ROLES } from './rbac';

const router = express.Router();

export const APPROVAL_ENTITY_TYPES = [
  'Leave',
  'Overtime',
  'Expense',
  'Quote',
  'Invoice',
  'Payroll',
  'UserRegistration'
] as const;

export type ApprovalEntityType = (typeof APPROVAL_ENTITY_TYPES)[number];

/** Built-in chains, used when no ApprovalChainRule matches. */
export const DEFAULT_APPROVAL_CHAINS: Record<ApprovalEntityType, string[]> = {
  Leave: ['Manager', 'HR'],
  Overtime: ['Manager', 'HR'],
  Expense: ['Manager', 'Finance'],
  Quote: ['Manager', 'Finance'],
  Invoice: ['Finance', 'Super Admin'],
  Payroll: ['Finance', 'Super Admin'],
  UserRegistration: ['Super Admin']
};

export function isApprovalEntityType(value: unknown): value is ApprovalEntityType {
  return typeof value === 'string' && (APPROVAL_ENTITY_TYPES as readonly string[]).includes(value);
}

/** Validate a chain definition: a non-empty list of known roles. */
export function parseChainSteps(raw: unknown): string[] | null {
  const steps = typeof raw === 'string' ? safeJson(raw) : raw;
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > 10) return null;
  if (!steps.every(s => typeof s === 'string' && (ROLES as readonly string[]).includes(s))) return null;
  return steps as string[];
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Resolve the approval chain for a request: the active rule for this entity type
 * with the highest minAmount <= amount; a tenant's own rule beats a global one.
 */
export async function getApprovalChainForEntity(
  entityType: ApprovalEntityType,
  amount?: number | null,
  tenantId?: string | null
): Promise<string[]> {
  const value = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const rules = await rawPrisma.approvalChainRule
    .findMany({
      where: {
        entityType,
        isActive: true,
        minAmount: { lte: value },
        OR: [{ tenantId: null }, ...(tenantId ? [{ tenantId }] : [])]
      },
      orderBy: { minAmount: 'desc' }
    })
    .catch(() => []);

  const pick = rules.find(r => tenantId && r.tenantId === tenantId) ?? rules.find(r => r.tenantId === null);
  const steps = pick ? parseChainSteps(pick.steps) : null;
  return steps ?? DEFAULT_APPROVAL_CHAINS[entityType];
}

/** Approved staff in the tenant who can act on a step for `role` (Super Admins can act on any step). */
async function findStepApprovers(role: string, tenantId: string | null | undefined, excludeUserId: string) {
  const users = await rawPrisma.user.findMany({
    where: { status: 'APPROVED', id: { not: excludeUserId }, ...(tenantId ? { tenantId } : {}) },
    select: { id: true, role: true }
  });
  return users.filter(u => {
    const r = normalizeRole(u.role);
    return r === role || r === 'Super Admin';
  });
}

async function notifyStepApprovers(params: {
  role: string;
  stepNumber: number;
  tenantId?: string | null;
  requesterId: string;
  entityType: string;
  title: string;
  requesterName: string;
}) {
  const approvers = await findStepApprovers(params.role, params.tenantId, params.requesterId);
  for (const approver of approvers.slice(0, 10)) {
    await prisma.notification
      .create({
        data: {
          userId: approver.id,
          title: `Approval Required: ${params.entityType}`,
          message: `${params.requesterName} submitted "${params.title}" (Step ${params.stepNumber}: ${params.role}).`,
          link: '/approvals'
        }
      })
      .catch(() => null);
  }
}

export async function createApprovalWorkflow(params: {
  entityType: ApprovalEntityType;
  entityId: string;
  title: string;
  summary?: string;
  amount?: number;
  requesterId: string;
  requesterName: string;
  department?: string;
  branchId?: string;
  tenantId?: string;
}) {
  const tenantId = params.tenantId ?? currentTenantId() ?? null;
  const chain = await getApprovalChainForEntity(params.entityType, params.amount, tenantId);
  const created = await prisma.approvalRequest.create({
    data: {
      tenantId,
      entityType: params.entityType,
      entityId: params.entityId,
      title: params.title,
      summary: params.summary || '',
      amount: params.amount !== undefined ? Number(params.amount) : null,
      requesterId: params.requesterId,
      requesterName: params.requesterName,
      department: params.department || null,
      branchId: params.branchId || null,
      currentStep: 1,
      totalSteps: chain.length,
      status: 'Pending',
      steps: {
        create: chain.map((role, idx) => ({
          stepOrder: idx + 1,
          approverRole: role,
          decision: 'Pending'
        }))
      }
    },
    include: { steps: { orderBy: { stepOrder: 'asc' } } }
  });

  await notifyStepApprovers({
    role: chain[0],
    stepNumber: 1,
    tenantId,
    requesterId: params.requesterId,
    entityType: params.entityType,
    title: params.title,
    requesterName: params.requesterName
  });

  return created;
}

/**
 * Can `user` decide the current step of `request`?
 * - Super Admin: any step
 * - Module Admin: any step except account approvals (needs Admin permission)
 * - Manager step: only the requester's own manager, or a Manager of the same department
 * - Other steps: a user holding that step's role
 */
async function canActOnStep(
  user: AuthenticatedUser,
  request: { entityType: string; requesterId: string; department: string | null },
  stepRole: string
): Promise<{ allowed: boolean; reason?: string }> {
  const callerRole = normalizeRole(user.role);
  if (callerRole === 'Super Admin') return { allowed: true };

  if (callerRole === 'Module Admin') {
    if (request.entityType === 'UserRegistration' && !hasModulePermission(user.role, 'Admin', 'A', user.moduleAdminScopes)) {
      return { allowed: false, reason: 'Approving new accounts requires Admin permission.' };
    }
    return { allowed: true };
  }

  if (callerRole !== normalizeRole(stepRole)) {
    return { allowed: false, reason: `Current step requires role "${stepRole}", not "${callerRole}".` };
  }

  if (normalizeRole(stepRole) === 'Manager') {
    const requester = await rawPrisma.user
      .findUnique({ where: { id: request.requesterId }, select: { managerId: true, department: true } })
      .catch(() => null);
    const isTheirManager = requester?.managerId === user.id;
    const requestDepartment = request.department ?? requester?.department ?? null;
    const sameDepartment = !!requestDepartment && requestDepartment === user.department;
    if (!isTheirManager && !sameDepartment) {
      return { allowed: false, reason: "Only the requester's manager or a manager of their department can approve this step." };
    }
  }
  return { allowed: true };
}

// GET /api/approvals - Scoped approval queue (tenant filtering is automatic)
router.get('/', async (req: Request & { user?: AuthenticatedUser }, res: Response) => {
  try {
    const user = req.user!;
    const role = normalizeRole(user.role);
    const allRequests = await prisma.approvalRequest.findMany({
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
      orderBy: { createdAt: 'desc' }
    });

    const filtered = allRequests.filter(item => {
      if (role === 'Super Admin' || role === 'Module Admin') return true;
      if (role === 'HR') {
        return ['Leave', 'Overtime', 'UserRegistration'].includes(item.entityType) || item.requesterId === user.id;
      }
      if (role === 'Finance') {
        return ['Expense', 'Quote', 'Invoice', 'Payroll'].includes(item.entityType) || item.requesterId === user.id;
      }
      if (role === 'Manager') {
        return item.department === user.department || item.requesterId === user.id;
      }
      return item.requesterId === user.id;
    });

    res.json(filtered);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load approvals inbox' });
  }
});

// POST /api/approvals - Create a new approval request
router.post('/', async (req: Request & { user?: AuthenticatedUser }, res: Response) => {
  try {
    const user = req.user!;
    const { entityType, entityId, title, summary, amount, department } = req.body;
    if (!entityType || !entityId || !title) {
      return res.status(400).json({ error: 'entityType, entityId, and title are required' });
    }
    if (!isApprovalEntityType(entityType)) {
      return res.status(400).json({ error: `entityType must be one of: ${APPROVAL_ENTITY_TYPES.join(', ')}` });
    }
    if (entityType === 'UserRegistration') {
      return res.status(400).json({ error: 'Account approvals are created automatically at registration.' });
    }
    if (amount !== undefined && amount !== null && !Number.isFinite(Number(amount))) {
      return res.status(400).json({ error: 'amount must be a number' });
    }

    // Only one open request per record
    const open = await prisma.approvalRequest.findFirst({
      where: { entityType, entityId: String(entityId), status: 'Pending' }
    });
    if (open) return res.status(409).json({ error: 'An approval request for this record is already pending.', request: open });

    const request = await createApprovalWorkflow({
      entityType,
      entityId: String(entityId),
      title,
      summary,
      amount,
      requesterId: user.id,
      requesterName: user.name,
      department: department || user.department,
      branchId: user.branchId,
      tenantId: user.tenantId
    });

    res.status(201).json(request);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create approval workflow' });
  }
});

// POST /api/approvals/:id/decision - Advance or reject the current step
router.post('/:id/decision', async (req: Request & { user?: AuthenticatedUser }, res: Response) => {
  try {
    const user = req.user!;
    const { decision, comment } = req.body as { decision: 'Approved' | 'Rejected'; comment?: string };
    if (!['Approved', 'Rejected'].includes(decision)) {
      return res.status(400).json({ error: 'decision must be Approved or Rejected' });
    }

    const existing = await prisma.approvalRequest.findUnique({
      where: { id: String(req.params.id) },
      include: { steps: { orderBy: { stepOrder: 'asc' } } }
    });

    if (!existing) {
      return res.status(404).json({ error: 'Approval request not found' });
    }
    if (existing.status !== 'Pending') {
      return res.status(400).json({ error: `Request is already ${existing.status}` });
    }

    // Separation of Duties: maker cannot approve own request
    const sodCheck = assertSeparationOfDuties(existing.requesterId, user.id);
    if (!sodCheck.allowed) {
      return res.status(403).json({ error: sodCheck.reason });
    }

    const activeStep = existing.steps.find(s => s.stepOrder === existing.currentStep);
    if (!activeStep) {
      return res.status(400).json({ error: 'No active approval step remaining' });
    }

    const permission = await canActOnStep(user, existing, activeStep.approverRole);
    if (!permission.allowed) {
      return res.status(403).json({ error: permission.reason });
    }

    let nextStatus = 'Pending';
    let nextStepNum = existing.currentStep;
    if (decision === 'Rejected') {
      nextStatus = 'Rejected';
    } else if (existing.currentStep < existing.totalSteps) {
      nextStepNum = existing.currentStep + 1;
    } else {
      nextStatus = 'Approved';
    }

    // Claim the step atomically: if someone else decided it first, stop here.
    const claimed = await prisma.approvalRequest.updateMany({
      where: { id: existing.id, status: 'Pending', currentStep: existing.currentStep },
      data: { status: nextStatus, currentStep: nextStepNum }
    });
    if (claimed.count === 0) {
      return res.status(409).json({ error: 'This step was already decided by someone else. Refresh and try again.' });
    }

    await prisma.approvalStep.update({
      where: { id: activeStep.id },
      data: {
        decision,
        approverId: user.id,
        approverName: user.name,
        comment: comment || '',
        decidedAt: new Date()
      }
    });

    const updated = await prisma.approvalRequest.findUnique({
      where: { id: existing.id },
      include: { steps: { orderBy: { stepOrder: 'asc' } } }
    });

    // Sync final state back to core Prisma entities if applicable
    if (nextStatus !== 'Pending') {
      if (existing.entityType === 'Leave') {
        await prisma.leaveRequest
          .updateMany({ where: { id: existing.entityId }, data: { status: nextStatus } })
          .catch(() => null);
      } else if (existing.entityType === 'UserRegistration') {
        await rawPrisma.user
          .updateMany({
            where: { id: existing.entityId, ...(existing.tenantId ? { tenantId: existing.tenantId } : {}) },
            data: { status: nextStatus === 'Approved' ? 'APPROVED' : 'REJECTED' }
          })
          .catch(() => null);
      }
    } else {
      const nextStep = existing.steps.find(s => s.stepOrder === nextStepNum);
      if (nextStep) {
        await notifyStepApprovers({
          role: nextStep.approverRole,
          stepNumber: nextStepNum,
          tenantId: existing.tenantId,
          requesterId: existing.requesterId,
          entityType: existing.entityType,
          title: existing.title,
          requesterName: existing.requesterName
        });
      }
    }

    await prisma.notification.create({
      data: {
        userId: existing.requesterId,
        title: `${existing.entityType} ${nextStatus === 'Pending' ? `Step ${existing.currentStep} Approved` : nextStatus}`,
        message: `"${existing.title}" was ${decision.toLowerCase()} by ${user.name} (${normalizeRole(user.role)}).`,
        link: '/approvals'
      }
    }).catch(() => null);

    recordAuditLog({
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      tenantId: user.tenantId,
      entity: `ApprovalRequest:${existing.entityType}`,
      entityId: existing.id,
      beforeJson: JSON.stringify({ status: existing.status, currentStep: existing.currentStep }),
      afterJson: JSON.stringify({ status: nextStatus, currentStep: nextStepNum }),
      ipAddress: req.ip || '127.0.0.1',
      userAgent: req.headers['user-agent'] || 'Unknown',
      method: 'POST',
      endpoint: req.originalUrl,
      statusCode: 200,
      latencyMs: 1,
      status: 'SUCCESS',
      severity: 'LOW',
      actionSummary: `${user.name} (${normalizeRole(user.role)}) ${decision} step ${existing.currentStep}/${existing.totalSteps} for ${existing.entityType} "${existing.title}".`
    });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to process approval decision' });
  }
});

export default router;

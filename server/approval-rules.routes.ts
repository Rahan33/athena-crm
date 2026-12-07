import express, { Request, Response } from 'express';
import { rawPrisma } from './db';
import { AuthenticatedUser, recordAuditLog, requireModulePermission } from './security.middleware';
import { isPlatformAdmin } from './rbac';
import {
  APPROVAL_ENTITY_TYPES,
  DEFAULT_APPROVAL_CHAINS,
  isApprovalEntityType,
  parseChainSteps
} from './approvals.routes';

/**
 * Admin API for configurable approval chains: /api/admin/approval-rules
 *
 * A rule says "requests of this type with amount >= minAmount go through these roles".
 * Tenant admins manage their own tenant's rules; global rules (tenantId null) apply to
 * every tenant and only a platform Super Admin may change them.
 */
const router = express.Router();
type AuthedRequest = Request & { user?: AuthenticatedUser };

function serialize(rule: any) {
  return { ...rule, steps: parseChainSteps(rule.steps) ?? [] };
}

function audit(req: AuthedRequest, entityId: string, summary: string, before?: unknown, after?: unknown) {
  recordAuditLog({
    userId: req.user!.id,
    userName: req.user!.name,
    userRole: req.user!.role,
    tenantId: req.user!.tenantId,
    entity: 'ApprovalChainRule',
    entityId,
    beforeJson: before ? JSON.stringify(before) : undefined,
    afterJson: after ? JSON.stringify(after) : undefined,
    ipAddress: req.ip || '127.0.0.1',
    userAgent: req.headers['user-agent'] || 'Unknown',
    method: req.method,
    endpoint: req.originalUrl,
    statusCode: 200,
    latencyMs: 1,
    status: 'SUCCESS',
    severity: 'MEDIUM',
    actionSummary: summary
  });
}

/** Validate the body and work out which tenant the rule belongs to. */
async function readRuleInput(req: AuthedRequest) {
  const { entityType, minAmount = 0, steps, isActive = true, scope = 'tenant' } = req.body ?? {};
  if (!isApprovalEntityType(entityType)) {
    return { error: `entityType must be one of: ${APPROVAL_ENTITY_TYPES.join(', ')}` };
  }
  const amount = Number(minAmount);
  if (!Number.isFinite(amount) || amount < 0) return { error: 'minAmount must be a number >= 0' };
  const parsedSteps = parseChainSteps(steps);
  if (!parsedSteps) return { error: 'steps must be a list of 1-10 known roles' };
  if (scope !== 'tenant' && scope !== 'global') return { error: 'scope must be tenant or global' };
  if (scope === 'global' && !(await isPlatformAdmin(req.user))) {
    return { error: 'Only a platform Super Admin can manage global rules', status: 403 };
  }
  return {
    data: {
      entityType,
      minAmount: amount,
      steps: JSON.stringify(parsedSteps),
      isActive: Boolean(isActive),
      tenantId: scope === 'global' ? null : req.user?.tenantId ?? null
    }
  };
}

/** The rule if the caller may change it (own tenant's rule, or a global rule for platform admins). */
async function findEditableRule(req: AuthedRequest, id: string) {
  const rule = await rawPrisma.approvalChainRule.findUnique({ where: { id } });
  if (!rule) return { error: 'Rule not found', status: 404 };
  if (rule.tenantId === null) {
    if (!(await isPlatformAdmin(req.user))) return { error: 'Only a platform Super Admin can change global rules', status: 403 };
  } else if (rule.tenantId !== req.user?.tenantId) {
    return { error: 'Rule not found', status: 404 };
  }
  return { rule };
}

// List the rules that apply to the caller's tenant, plus the built-in defaults
router.get('/', requireModulePermission('Admin', 'V'), async (req: AuthedRequest, res: Response) => {
  const rules = await rawPrisma.approvalChainRule.findMany({
    where: { OR: [{ tenantId: null }, { tenantId: req.user?.tenantId ?? '__none__' }] },
    orderBy: [{ entityType: 'asc' }, { minAmount: 'asc' }]
  });
  res.json({
    entityTypes: APPROVAL_ENTITY_TYPES,
    defaults: DEFAULT_APPROVAL_CHAINS,
    canEditGlobal: await isPlatformAdmin(req.user),
    rules: rules.map(serialize)
  });
});

router.post('/', requireModulePermission('Admin', 'E'), async (req: AuthedRequest, res: Response) => {
  try {
    const input = await readRuleInput(req);
    if ('error' in input) return res.status(input.status ?? 400).json({ error: input.error });
    const duplicate = await rawPrisma.approvalChainRule.findFirst({
      where: { tenantId: input.data.tenantId, entityType: input.data.entityType, minAmount: input.data.minAmount }
    });
    if (duplicate) return res.status(409).json({ error: 'A rule for this type and amount already exists. Edit it instead.' });
    const created = await rawPrisma.approvalChainRule.create({ data: input.data });
    audit(req, created.id, `Created approval rule: ${created.entityType} >= ${created.minAmount} -> ${created.steps}`, undefined, created);
    res.status(201).json(serialize(created));
  } catch (err) {
    res.status(500).json({ error: 'Failed to create approval rule' });
  }
});

router.put('/:id', requireModulePermission('Admin', 'E'), async (req: AuthedRequest, res: Response) => {
  try {
    const found = await findEditableRule(req, String(req.params.id));
    if ('error' in found) return res.status(found.status).json({ error: found.error });
    const input = await readRuleInput({ ...req, body: { scope: found.rule.tenantId === null ? 'global' : 'tenant', ...req.body } } as AuthedRequest);
    if ('error' in input) return res.status(input.status ?? 400).json({ error: input.error });
    const updated = await rawPrisma.approvalChainRule.update({ where: { id: found.rule.id }, data: input.data });
    audit(req, updated.id, `Updated approval rule: ${updated.entityType} >= ${updated.minAmount} -> ${updated.steps}`, found.rule, updated);
    res.json(serialize(updated));
  } catch (err) {
    res.status(500).json({ error: 'Failed to update approval rule' });
  }
});

router.delete('/:id', requireModulePermission('Admin', 'E'), async (req: AuthedRequest, res: Response) => {
  try {
    const found = await findEditableRule(req, String(req.params.id));
    if ('error' in found) return res.status(found.status).json({ error: found.error });
    await rawPrisma.approvalChainRule.delete({ where: { id: found.rule.id } });
    audit(req, found.rule.id, `Deleted approval rule: ${found.rule.entityType} >= ${found.rule.minAmount}`, found.rule);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete approval rule' });
  }
});

export default router;

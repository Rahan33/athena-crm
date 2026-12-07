import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, type TestServer } from './helpers/test-server';


let testServer: TestServer;
let prisma: any;
let baseUrl = '';

async function api(path: string, options: { method?: string; token?: string; body?: any } = {}) {
  const headers: Record<string, string> = {};
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function login(emailOrUsername: string, password: string) {
  const res = await api('/api/auth/login', {
    method: 'POST',
    body: { email: emailOrUsername, password }
  });
  assert.equal(res.status, 200, `Expected 200 login for ${emailOrUsername}, got ${res.status}: ${JSON.stringify(res.data)}`);
  assert.ok(res.data?.token, `Missing JWT token for ${emailOrUsername}`);
  return res.data;
}

const tokens: Record<string, string> = {};
const users: Record<string, any> = {};

before(async () => {
  // Fresh, migrated test database (never dev.db)
  testServer = await startTestServer('rbac-phase0');
  baseUrl = testServer.baseUrl;
  prisma = testServer.prisma;

  // Log in all 9 seeded roles once
  const creds: Array<[string, string, string]> = [
    ['Super Admin', 'admin', 'skillstar@2026'],
    ['Module Admin', 'moduleadmin@athena.com', 'password123'],
    ['Manager', 'manager@athena.com', 'password123'],
    ['Employee', 'employee@athena.com', 'password123'],
    ['HR', 'hr@athena.com', 'password123'],
    ['Finance', 'finance@athena.com', 'password123'],
    ['Sales', 'sales@athena.com', 'password123'],
    ['IT Admin', 'itadmin@athena.com', 'password123'],
    ['Customer', 'customer@athena.com', 'password123']
  ];

  for (const [role, id, pw] of creds) {
    const auth = await login(id, pw);
    tokens[role] = auth.token;
    users[role] = auth.user;
  }
});

after(async () => {
  await testServer?.close();
});

test('T1: Fail-closed JWT auth rejects unauthenticated /api/* requests and keeps /api/health open', async () => {
  const health = await api('/api/health');
  assert.equal(health.status, 200);

  for (const protectedPath of ['/api/crm/leads', '/api/hem/employees', '/api/approvals', '/api/admin/roles', '/api/portal/me']) {
    const res = await api(protectedPath);
    assert.equal(res.status, 401, `Expected 401 for unauthenticated ${protectedPath}, got ${res.status}`);
  }
});

test('T2: 9-role x 10-module RBAC permission matrix enforces module boundaries', async () => {
  // IT Admin allowed on IT & Security, denied on CRM and Finance
  const itOk = await api('/api/security/posture', { token: tokens['IT Admin'] });
  assert.equal(itOk.status, 200);
  const itCrm = await api('/api/crm/leads', { token: tokens['IT Admin'] });
  assert.equal(itCrm.status, 403);
  const itFin = await api('/api/erp/invoices', { token: tokens['IT Admin'] });
  assert.equal(itFin.status, 403);

  // Sales has CRM & eCommerce, denied on HR Payroll & IT Security
  const salesCrm = await api('/api/crm/leads', { token: tokens['Sales'] });
  assert.equal(salesCrm.status, 200);
  const salesEco = await api('/api/ecommerce/products', { token: tokens['Sales'] });
  assert.equal(salesEco.status, 200);
  const salesHr = await api('/api/hem/payroll', { token: tokens['Sales'] });
  assert.equal(salesHr.status, 403);
  const salesIt = await api('/api/security/posture', { token: tokens['Sales'] });
  assert.equal(salesIt.status, 403);

  // Finance can read Finance invoices, cannot create CRM leads (view only), cannot access IT
  const finInv = await api('/api/erp/invoices', { token: tokens['Finance'] });
  assert.equal(finInv.status, 200);
  const finCrmCreate = await api('/api/crm/leads', {
    method: 'POST',
    token: tokens['Finance'],
    body: { name: 'Forbidden Lead', email: 'forbidden@test.com' }
  });
  assert.equal(finCrmCreate.status, 403);

  // Employee & Module Admin vs Admin Console
  const empAdmin = await api('/api/admin/roles', { token: tokens['Employee'] });
  assert.equal(empAdmin.status, 403);
  const modAdmin = await api('/api/admin/roles', { token: tokens['Module Admin'] });
  assert.equal(modAdmin.status, 403);
  const modCrm = await api('/api/crm/leads', { token: tokens['Module Admin'] });
  assert.equal(modCrm.status, 200);
  const superAdminRoles = await api('/api/admin/roles', { token: tokens['Super Admin'] });
  assert.equal(superAdminRoles.status, 200);
  assert.equal(superAdminRoles.data.roles.length, 9);
  assert.equal(superAdminRoles.data.modules.length, 10);

  // Customer blocked from internal ERP/HR/CRM endpoints
  const custLeads = await api('/api/crm/leads', { token: tokens['Customer'] });
  assert.equal(custLeads.status, 403);
  const custEmp = await api('/api/hem/employees', { token: tokens['Customer'] });
  assert.equal(custEmp.status, 403);
});

test('T3: Field-level PII and salary masking restricts salary/PAN/Aadhaar/bank details to HR & Finance', async () => {
  const hrRes = await api('/api/hem/employees', { token: tokens['HR'] });
  assert.equal(hrRes.status, 200);
  const hrEmp = hrRes.data.find((e: any) => e.email === 'employee@athena.com');
  assert.ok(hrEmp, 'Seeded employee@athena.com should be returned to HR');
  assert.equal(hrEmp.employeeDetail.panNumber, 'ABCDE1234F');
  assert.equal(hrEmp.employeeDetail.aadhaarNumber, '456789012345');
  assert.equal(hrEmp.employeeDetail.accountNumber, '50100234567890');
  assert.equal(hrEmp.employeeDetail.baseSalary, 150000);
  assert.ok(!hrEmp.employeeDetail.salaryMasked);

  const mgrRes = await api('/api/hem/employees', { token: tokens['Manager'] });
  assert.equal(mgrRes.status, 200);
  const mgrEmp = mgrRes.data.find((e: any) => e.email === 'employee@athena.com');
  assert.ok(mgrEmp, 'Manager in same department should see employee record');
  assert.equal(mgrEmp.employeeDetail.salaryMasked, true);
  assert.equal(mgrEmp.employeeDetail.baseSalary, null);
  assert.equal(mgrEmp.employeeDetail.ctc, null);
  assert.notEqual(mgrEmp.employeeDetail.panNumber, 'ABCDE1234F');
  assert.notEqual(mgrEmp.employeeDetail.aadhaarNumber, '456789012345');
  assert.notEqual(mgrEmp.employeeDetail.accountNumber, '50100234567890');
});

test('T4 & T5: Unified multi-step Leave Approval Chain (Employee -> Manager -> HR) & Separation of Duties', async () => {
  // 1. Employee submits Leave Request -> creates unified ApprovalRequest
  const leaveCreate = await api('/api/hem/leaves/requests', {
    method: 'POST',
    token: tokens['Employee'],
    body: {
      startDate: '2026-12-20',
      endDate: '2026-12-21',
      daysCount: 2,
      reason: 'Phase 0 RBAC test leave'
    }
  });
  assert.equal(leaveCreate.status, 201);
  const approvalId = leaveCreate.data.approvalRequestId;
  assert.ok(approvalId, 'Leave creation must attach unified approvalRequestId');

  // 2. Employee row-scope check: Employee can view own leave
  const empLeaves = await api('/api/hem/leaves/requests', { token: tokens['Employee'] });
  assert.equal(empLeaves.status, 200);
  assert.ok(empLeaves.data.some((l: any) => l.id === leaveCreate.data.id));

  // 3. Separation of Duties: Employee cannot approve their own leave request
  const selfApprove = await api(`/api/approvals/${approvalId}/decision`, {
    method: 'POST',
    token: tokens['Employee'],
    body: { decision: 'Approved', comment: 'Trying self approval' }
  });
  assert.equal(selfApprove.status, 403);

  // 4. HR cannot skip Manager at Step 1
  const hrEarlyApprove = await api(`/api/approvals/${approvalId}/decision`, {
    method: 'POST',
    token: tokens['HR'],
    body: { decision: 'Approved' }
  });
  assert.equal(hrEarlyApprove.status, 403);

  // 5. Manager approves Step 1 -> advances to Step 2 (HR)
  const mgrApprove = await api(`/api/approvals/${approvalId}/decision`, {
    method: 'POST',
    token: tokens['Manager'],
    body: { decision: 'Approved', comment: 'Manager approved' }
  });
  assert.equal(mgrApprove.status, 200);
  assert.equal(mgrApprove.data.status, 'Pending');
  assert.equal(mgrApprove.data.currentStep, 2);

  // 6. HR approves Step 2 -> Final Approved
  const hrApprove = await api(`/api/approvals/${approvalId}/decision`, {
    method: 'POST',
    token: tokens['HR'],
    body: { decision: 'Approved', comment: 'HR approved' }
  });
  assert.equal(hrApprove.status, 200);
  assert.equal(hrApprove.data.status, 'Approved');

  // 7. Separation of Duties on Finance Invoice & ERP Expense Claim
  const finInv = await api('/api/erp/invoices', {
    method: 'POST',
    token: tokens['Finance'],
    body: {
      customerName: 'Acme Client Corp',
      items: [{ name: 'Consulting', qty: 1, rate: 10000, taxRate: 18 }]
    }
  });
  assert.equal(finInv.status, 201);
  const invSelfApprove = await api(`/api/erp/invoices/${finInv.data.id}/approve`, {
    method: 'POST',
    token: tokens['Finance'],
    body: { decision: 'Approved' }
  });
  assert.equal(invSelfApprove.status, 403, 'Finance maker must not be able to approve own invoice');

  const adminInvApprove = await api(`/api/erp/invoices/${finInv.data.id}/approve`, {
    method: 'POST',
    token: tokens['Super Admin'],
    body: { decision: 'Approved' }
  });
  assert.equal(adminInvApprove.status, 200);
  assert.equal(adminInvApprove.data.invoice?.status, 'Approved');

  // 8. Separation of Duties on ERP Expense Claim
  const expCreate = await api('/api/erp/expenses/claims', {
    method: 'POST',
    token: tokens['Employee'],
    body: { title: 'Phase 0 Test Travel', totalAmount: 2400, claimHead: 'Travel' }
  });
  assert.equal(expCreate.status, 201);
  assert.ok(expCreate.data.approvalRequestId, 'Expense claim should attach unified approvalRequestId');
  const expSelfApprove = await api(`/api/erp/expenses/claims/${expCreate.data.id}/status`, {
    method: 'PUT',
    token: tokens['Employee'],
    body: { action: 'Approve' }
  });
  assert.equal(expSelfApprove.status, 403);
});

test('T6: Customer Portal isolation scopes tickets and invoices strictly to logged-in Customer', async () => {
  const portalRes = await api('/api/portal/me', { token: tokens['Customer'] });
  assert.equal(portalRes.status, 200);
  assert.equal(portalRes.data.customer?.email, 'customer@athena.com');

  const ticketSubjects = (portalRes.data.tickets || []).map((t: any) => t.subject);
  assert.ok(ticketSubjects.some((s: string) => s.includes('Acme Onboarding')), 'Customer should see Acme ticket');
  assert.ok(!ticketSubjects.some((s: string) => s.includes('Beta Logistics')), 'Customer must NOT see Beta Logistics tickets');

  const invoiceTotals = (portalRes.data.invoices || []).map((i: any) => i.totalAmount);
  assert.ok(invoiceTotals.includes(45000), 'Customer should see Acme invoice (45000)');
  assert.ok(!invoiceTotals.includes(98000), 'Customer must NOT see Beta invoice (98000)');

  // Customer creates own support ticket via Portal
  const createTicket = await api('/api/portal/tickets', {
    method: 'POST',
    token: tokens['Customer'],
    body: { subject: 'Portal Isolation Test Ticket', description: 'Submitted via portal test', priority: 'Low' }
  });
  assert.equal(createTicket.status, 201);
  assert.equal(createTicket.data.customerEmail, 'customer@athena.com');
});

test('T7: Persistent AuditLog records mutations and 403 security denials', async () => {
  // Perform a Super Admin role update and verify audit trail persists
  const putRes = await api('/api/admin/roles', {
    method: 'PUT',
    token: tokens['Super Admin'],
    body: { role: 'IT Admin', module: 'CRM', access: 'NONE', scope: 'own', notes: 'Verified in RBAC test' }
  });
  assert.equal(putRes.status, 200);

  await new Promise(r => setTimeout(r, 150));

  const auditRes = await api('/api/admin/audit-logs', { token: tokens['Super Admin'] });
  assert.equal(auditRes.status, 200);
  assert.ok(Array.isArray(auditRes.data) && auditRes.data.length > 0, 'Audit logs should contain persistent events');
  assert.ok(
    auditRes.data.some((l: any) => l.statusCode === 403 || l.severity === 'CRITICAL'),
    'Audit logs must capture 403 authorization failures'
  );
  assert.ok(
    auditRes.data.some((l: any) => l.entity === 'RolePermissionRule'),
    'Audit logs must capture RBAC rule updates'
  );
});

/**
 * Regression tests for the Phase 0 review findings.
 * Runs against its own throwaway database (server/prisma/test-security-fixes.db).
 *
 * The login portal (auth routes) is intentionally out of scope and unchanged.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { io as ioClient, type Socket } from 'socket.io-client';
import { startTestServer, makeApi, type TestServer } from './helpers/test-server';

let server: TestServer;
const api = makeApi(() => server.baseUrl);
const tokens: Record<string, string> = {};
const users: Record<string, any> = {};

async function login(email: string, password: string) {
  const res = await api('/api/auth/login', { method: 'POST', body: { email, password } });
  assert.equal(res.status, 200, `login failed for ${email}: ${JSON.stringify(res.data)}`);
  return res.data as { token: string; user: any };
}

/** Create an approved user directly in the database and log in as them. */
async function createUser(opts: { email: string; role: string; department: string; tenantId: string; managerId?: string }) {
  await server.rawPrisma.user.create({
    data: {
      username: opts.email, // unique across tenants
      email: opts.email,
      name: opts.email,
      password: await bcrypt.hash('Test#Pass123', 10),
      role: opts.role,
      department: opts.department,
      status: 'APPROVED',
      tenantId: opts.tenantId,
      managerId: opts.managerId
    }
  });
  return login(opts.email, 'Test#Pass123');
}

before(async () => {
  server = await startTestServer('security-fixes');
  const accounts: Array<[string, string, string]> = [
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
  for (const [role, id, pw] of accounts) {
    const auth = await login(id, pw);
    tokens[role] = auth.token;
    users[role] = auth.user;
  }
});

after(async () => {
  await server?.close();
});

test('Privilege escalation: IT Admin cannot promote themselves or edit the permission matrix', async () => {
  const selfPromote = await api(`/api/admin/users/${users['IT Admin'].id}/role`, {
    method: 'PUT',
    token: tokens['IT Admin'],
    body: { role: 'Super Admin' }
  });
  assert.equal(selfPromote.status, 403);

  const promoteOther = await api(`/api/admin/users/${users['Employee'].id}/role`, {
    method: 'PUT',
    token: tokens['IT Admin'],
    body: { role: 'Super Admin' }
  });
  assert.equal(promoteOther.status, 403, 'only a Super Admin may grant Super Admin');

  const matrixEdit = await api('/api/admin/roles', {
    method: 'PUT',
    token: tokens['IT Admin'],
    body: { role: 'IT Admin', module: 'Admin', access: 'F', scope: 'all' }
  });
  assert.equal(matrixEdit.status, 403);

  const stillItAdmin = await server.rawPrisma.user.findUnique({ where: { id: users['IT Admin'].id } });
  assert.equal(stillItAdmin.role, 'IT Admin');

  // A Super Admin can still manage roles, but not their own
  const adminSelf = await api(`/api/admin/users/${users['Super Admin'].id}/role`, {
    method: 'PUT',
    token: tokens['Super Admin'],
    body: { role: 'Employee' }
  });
  assert.equal(adminSelf.status, 403);
});

test('Privilege escalation: HEM onboarding cannot create privileged accounts', async () => {
  const res = await api('/api/hem/employees', {
    method: 'POST',
    token: tokens['Manager'],
    body: { name: 'Sneaky', email: 'sneaky@athena.com', role: 'Super Admin' }
  });
  assert.equal(res.status, 403);
  assert.equal(await server.rawPrisma.user.count({ where: { email: 'sneaky@athena.com' } }), 0);
});

test('Role and status changes apply immediately to existing tokens', async () => {
  const temp = await createUser({
    email: 'temp.sales@athena.com',
    role: 'Sales',
    department: 'Sales',
    tenantId: users['Super Admin'].tenantId
  });
  assert.equal((await api('/api/crm/leads', { token: temp.token })).status, 200);

  const disable = await api(`/api/admin/users/${temp.user.id}/role`, {
    method: 'PUT',
    token: tokens['Super Admin'],
    body: { status: 'REJECTED' }
  });
  assert.equal(disable.status, 200);
  assert.equal((await api('/api/crm/leads', { token: temp.token })).status, 401, 'disabled account must be cut off');
});

test('Tokens are only accepted in the Authorization header and never logged', async () => {
  const token = tokens['Sales'];
  const viaQuery = await api(`/api/crm/leads?token=${token}`);
  assert.equal(viaQuery.status, 401);

  await new Promise(r => setTimeout(r, 300)); // audit writes are async
  const leaked = await server.rawPrisma.auditLog.count({ where: { endpoint: { contains: token.slice(-24) } } });
  assert.equal(leaked, 0);
});

test('Approvals: only the requester\'s manager or a same-department manager can approve the Manager step', async () => {
  const tenantId = users['Super Admin'].tenantId;
  const outsider = await createUser({ email: 'mgr.sales@athena.com', role: 'Manager', department: 'Sales', tenantId });

  const created = await api('/api/approvals', {
    method: 'POST',
    token: tokens['Employee'],
    body: { entityType: 'Expense', entityId: `exp-${Date.now()}`, title: 'Team lunch', amount: 1200 }
  });
  assert.equal(created.status, 201);

  const wrongManager = await api(`/api/approvals/${created.data.id}/decision`, {
    method: 'POST',
    token: outsider.token,
    body: { decision: 'Approved' }
  });
  assert.equal(wrongManager.status, 403);

  const rightManager = await api(`/api/approvals/${created.data.id}/decision`, {
    method: 'POST',
    token: tokens['Manager'],
    body: { decision: 'Approved' }
  });
  assert.equal(rightManager.status, 200);
  assert.equal(rightManager.data.currentStep, 2);

  const again = await api(`/api/approvals/${created.data.id}/decision`, {
    method: 'POST',
    token: tokens['Manager'],
    body: { decision: 'Approved' }
  });
  assert.equal(again.status, 403, 'step 2 belongs to Finance, a Manager cannot decide it');
});

test('Approvals: unknown entity types are rejected', async () => {
  const res = await api('/api/approvals', {
    method: 'POST',
    token: tokens['Employee'],
    body: { entityType: 'Anything', entityId: 'x', title: 'x' }
  });
  assert.equal(res.status, 400);
});

test('Approval chains are configurable with amount thresholds', async () => {
  const rule = await api('/api/admin/approval-rules', {
    method: 'POST',
    token: tokens['Super Admin'],
    body: { entityType: 'Quote', minAmount: 100000, steps: ['Finance', 'Super Admin'] }
  });
  assert.equal(rule.status, 201, JSON.stringify(rule.data));

  const big = await api('/api/approvals', {
    method: 'POST',
    token: tokens['Sales'],
    body: { entityType: 'Quote', entityId: `q-big-${Date.now()}`, title: 'Big quote', amount: 250000 }
  });
  assert.deepEqual(big.data.steps.map((s: any) => s.approverRole), ['Finance', 'Super Admin']);

  const small = await api('/api/approvals', {
    method: 'POST',
    token: tokens['Sales'],
    body: { entityType: 'Quote', entityId: `q-small-${Date.now()}`, title: 'Small quote', amount: 5000 }
  });
  assert.deepEqual(small.data.steps.map((s: any) => s.approverRole), ['Manager', 'Finance']);

  // Only admins may change rules, and steps must be real roles
  const asEmployee = await api('/api/admin/approval-rules', {
    method: 'POST',
    token: tokens['Employee'],
    body: { entityType: 'Quote', minAmount: 1, steps: ['Finance'] }
  });
  assert.equal(asEmployee.status, 403);
  const badSteps = await api('/api/admin/approval-rules', {
    method: 'POST',
    token: tokens['Super Admin'],
    body: { entityType: 'Quote', minAmount: 2, steps: ['Nobody'] }
  });
  assert.equal(badSteps.status, 400);
});

test('Customer logins cannot use internal chat, files, uploads or seeding', async () => {
  for (const [method, path] of [['GET', '/api/files'], ['GET', '/api/channels'], ['POST', '/api/channels'], ['POST', '/api/upload']] as const) {
    const res = await api(path, { method, token: tokens['Customer'], body: method === 'POST' ? { name: 'x' } : undefined });
    assert.equal(res.status, 403, `${method} ${path} should be 403 for customers`);
  }
  assert.equal((await api('/api/seed', { method: 'POST', token: tokens['Employee'] })).status, 403);
});

test('Direct messages are private to their members', async () => {
  const dm = await api('/api/channels/dm', {
    method: 'POST',
    token: tokens['HR'],
    body: { targetUserId: users['Finance'].id, currentUserId: users['Employee'].id } // currentUserId is ignored
  });
  assert.equal(dm.status, 200);
  const memberIds = dm.data.users.map((u: any) => u.userId ?? u.user?.id).sort();
  assert.deepEqual(memberIds, [users['HR'].id, users['Finance'].id].sort());

  const outsiderRead = await api(`/api/channels/${dm.data.id}/messages`, { token: tokens['Sales'] });
  assert.equal(outsiderRead.status, 404);
  const memberRead = await api(`/api/channels/${dm.data.id}/messages`, { token: tokens['Finance'] });
  assert.equal(memberRead.status, 200);
});

test('Password hashes are never returned by the API', async () => {
  const res = await api('/api/hem/employees', { token: tokens['HR'] });
  assert.equal(res.status, 200);
  assert.ok(res.data.length > 0);
  assert.ok(res.data.every((u: any) => !('password' in u)), 'employee list must not include password');

  const adminUsers = await api('/api/admin/users', { token: tokens['Super Admin'] });
  assert.ok(adminUsers.data.every((u: any) => !('password' in u)));
});

test('Pending-user endpoints only act on accounts awaiting approval', async () => {
  const res = await api(`/api/admin/pending/${users['Employee'].id}`, {
    method: 'PUT',
    token: tokens['Super Admin'],
    body: { email: 'hijack@athena.com' }
  });
  assert.equal(res.status, 404);
  const del = await api(`/api/admin/pending/${users['Employee'].id}`, { method: 'DELETE', token: tokens['Super Admin'] });
  assert.equal(del.status, 404);
});

test('Tenant isolation: another tenant cannot see or change this tenant\'s data', async () => {
  const lead = await api('/api/crm/leads', {
    method: 'POST',
    token: tokens['Sales'],
    body: { name: 'Tenant A secret lead', email: 'lead@a.com' }
  });
  assert.ok([200, 201].includes(lead.status), JSON.stringify(lead.data));
  assert.equal(lead.data.tenantId, users['Sales'].tenantId, 'new rows are stamped with the creator\'s tenant');

  const otherTenant = await server.rawPrisma.tenant.create({ data: { name: 'Other Co', code: `OTHER-${Date.now()}` } });
  const otherSales = await createUser({ email: 'sales@other.com', role: 'Sales', department: 'Sales', tenantId: otherTenant.id });
  const otherAdmin = await createUser({ email: 'admin@other.com', role: 'Super Admin', department: 'Management', tenantId: otherTenant.id });

  const leads = await api('/api/crm/leads', { token: otherSales.token });
  assert.equal(leads.status, 200);
  assert.ok(!leads.data.some((l: any) => l.id === lead.data.id), 'other tenant must not list the lead');

  const update = await api(`/api/crm/leads/${lead.data.id}`, {
    method: 'PUT',
    token: otherSales.token,
    body: { name: 'hijacked' }
  });
  assert.notEqual(update.status, 200);
  const stored = await server.rawPrisma.lead.findUnique({ where: { id: lead.data.id } });
  assert.equal(stored.name, 'Tenant A secret lead');

  // A tenant's own Super Admin only sees their own tenant and users
  const tenants = await api('/api/admin/tenants', { token: otherAdmin.token });
  assert.deepEqual(tenants.data.map((t: any) => t.id), [otherTenant.id]);
  const otherUsers = await api('/api/admin/users', { token: otherAdmin.token });
  assert.ok(otherUsers.data.every((u: any) => u.tenantId === otherTenant.id));
  const crossTenantRole = await api(`/api/admin/users/${users['Employee'].id}/role`, {
    method: 'PUT',
    token: otherAdmin.token,
    body: { role: 'HR' }
  });
  assert.equal(crossTenantRole.status, 404);
  const createTenant = await api('/api/admin/tenants', { method: 'POST', token: otherAdmin.token, body: { name: 'X', code: 'X1' } });
  assert.equal(createTenant.status, 403, 'only the platform Super Admin creates tenants');
});

test('ERP/HEM in-memory stores are separate per tenant, including under concurrent load', async () => {
  const otherTenant = await server.rawPrisma.tenant.create({ data: { name: 'Store Co', code: `STORE-${Date.now()}` } });
  const otherAdmin = await createUser({ email: 'admin@storeco.com', role: 'Super Admin', department: 'Management', tenantId: otherTenant.id });
  const listClaims = async (token: string) => (await api('/api/erp/expenses/claims', { token })).data as any[];
  const createClaim = (token: string, title: string) =>
    api('/api/erp/expenses/claims', { method: 'POST', token, body: { title, totalAmount: 100, claimHead: 'Travel' } });

  const defaultsForNewTenant = await listClaims(otherAdmin.token);

  const a = await createClaim(tokens['Super Admin'], 'Tenant A claim');
  assert.equal(a.status, 201);
  const b = await createClaim(otherAdmin.token, 'Tenant B claim');
  assert.equal(b.status, 201);

  const aList = await listClaims(tokens['Super Admin']);
  const bList = await listClaims(otherAdmin.token);
  assert.ok(aList.some(c => c.id === a.data.id) && !aList.some(c => c.id === b.data.id), 'A sees only A');
  assert.ok(bList.some(c => c.id === b.data.id) && !bList.some(c => c.id === a.data.id), 'B sees only B');
  assert.ok(!defaultsForNewTenant.some(c => c.title === 'Phase 0 Test Travel'), 'a new tenant never starts with another tenant\'s data');

  // Interleave many requests from both tenants at once
  const burst = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      i % 2 === 0 ? createClaim(tokens['Super Admin'], `A-burst-${i}`) : createClaim(otherAdmin.token, `B-burst-${i}`)
    )
  );
  assert.ok(burst.every(r => r.status === 201));
  const aAfter = await listClaims(tokens['Super Admin']);
  const bAfter = await listClaims(otherAdmin.token);
  assert.equal(aAfter.filter(c => String(c.title).startsWith('B-burst')).length, 0);
  assert.equal(bAfter.filter(c => String(c.title).startsWith('A-burst')).length, 0);
  assert.equal(aAfter.filter(c => String(c.title).startsWith('A-burst')).length, 10);
  assert.equal(bAfter.filter(c => String(c.title).startsWith('B-burst')).length, 10);

  // Each tenant's data is saved under its own key; the default tenant keeps the original key
  await new Promise(r => setTimeout(r, 300));
  const otherRow = await server.rawPrisma.persistedState.findUnique({ where: { key: `t:${otherTenant.id}:erp:expenseClaims` } });
  assert.ok(otherRow && otherRow.payload.includes('Tenant B claim') && !otherRow.payload.includes('Tenant A claim'));
  const defaultRow = await server.rawPrisma.persistedState.findUnique({ where: { key: 'erp:expenseClaims' } });
  assert.ok(defaultRow && defaultRow.payload.includes('Tenant A claim') && !defaultRow.payload.includes('Tenant B claim'));
});

test('Socket.io requires a login and keeps the sender honest', async () => {
  const connect = (auth?: Record<string, string>) =>
    new Promise<{ socket: Socket; error?: string }>(resolve => {
      const socket = ioClient(server.baseUrl, { auth, transports: ['websocket'], reconnection: false });
      socket.on('connect', () => resolve({ socket }));
      socket.on('connect_error', err => resolve({ socket, error: err.message }));
    });

  const anon = await connect();
  assert.match(anon.error ?? '', /Authentication required/);
  anon.socket.close();

  const customer = await connect({ token: tokens['Customer'] });
  assert.ok(customer.error, 'customers cannot open internal chat sockets');
  customer.socket.close();

  const channel = await api('/api/channels', { method: 'POST', token: tokens['HR'], body: { name: 'hr-team', isGroup: true } });
  const hr = await connect({ token: tokens['HR'] });
  assert.equal(hr.error, undefined);
  const received = new Promise<any>(resolve => hr.socket.on('receive_message', resolve));
  hr.socket.emit('join_room', channel.data.id);
  await new Promise(r => setTimeout(r, 200));
  hr.socket.emit('send_message', { channelId: channel.data.id, content: 'hello', userId: users['Super Admin'].id });
  const message = await received;
  assert.equal(message.userId, users['HR'].id, 'sender comes from the token, not the payload');
  hr.socket.close();
});

test('Demo logins are not created in production unless explicitly enabled', async () => {
  const { shouldSeedDemoData } = await import('../seed');
  const saved = { NODE_ENV: process.env.NODE_ENV, SEED_DEMO_USERS: process.env.SEED_DEMO_USERS };
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.SEED_DEMO_USERS;
    assert.equal(shouldSeedDemoData(), false);
    process.env.SEED_DEMO_USERS = 'true';
    assert.equal(shouldSeedDemoData(), true);
    process.env.NODE_ENV = 'development';
    process.env.SEED_DEMO_USERS = 'false';
    assert.equal(shouldSeedDemoData(), false);
  } finally {
    process.env.NODE_ENV = saved.NODE_ENV;
    if (saved.SEED_DEMO_USERS === undefined) delete process.env.SEED_DEMO_USERS;
    else process.env.SEED_DEMO_USERS = saved.SEED_DEMO_USERS;
  }
});

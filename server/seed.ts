import { rawPrisma as prisma, TENANT_MODELS } from './db';
import { DEFAULT_APPROVAL_CHAINS } from './approvals.routes';
import bcrypt from 'bcryptjs';
import {
  DEFAULT_PERMISSION_MATRIX,
  MODULES,
  ROLES,
  refreshPermissionMatrixCache
} from './rbac';


export async function ensurePhase0Seeded() {
  // 1. Default Tenant & Branches
  let tenant = await prisma.tenant.findUnique({ where: { code: 'ATHENA-HQ' } });
  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: {
        name: 'Athena Enterprise Pvt Ltd',
        code: 'ATHENA-HQ',
        plan: 'Enterprise',
        status: 'Active'
      }
    });
  }

  let hqBranch = await prisma.branch.findUnique({
    where: { tenantId_code: { tenantId: tenant.id, code: 'HQ-01' } }
  });
  if (!hqBranch) {
    hqBranch = await prisma.branch.create({
      data: {
        tenantId: tenant.id,
        name: 'Headquarters (Mumbai)',
        code: 'HQ-01',
        location: 'Mumbai, IN'
      }
    });
  }

  let blrBranch = await prisma.branch.findUnique({
    where: { tenantId_code: { tenantId: tenant.id, code: 'BLR-02' } }
  });
  if (!blrBranch) {
    blrBranch = await prisma.branch.create({
      data: {
        tenantId: tenant.id,
        name: 'Bengaluru Tech Hub',
        code: 'BLR-02',
        location: 'Bengaluru, IN'
      }
    });
  }

  // 2. Seed RBAC Matrix Rules (9 roles x 10 modules)
  for (const role of ROLES) {
    for (const mod of MODULES) {
      const rule = DEFAULT_PERMISSION_MATRIX[role][mod];
      await prisma.rolePermissionRule.upsert({
        where: { role_module: { role, module: mod } },
        update: role === 'Customer' ? { access: rule.access.join(','), scope: rule.scope, notes: rule.notes || null } : {},
        create: {
          role,
          module: mod,
          access: rule.access.join(','),
          scope: rule.scope,
          notes: rule.notes || null
        }
      });
    }
  }
  await refreshPermissionMatrixCache();


  // 3. Upgrade a legacy "admin" account to Super Admin in the default tenant
  const legacyAdmin = await prisma.user.findFirst({ where: { username: 'admin' } });
  if (legacyAdmin && (legacyAdmin.role === 'Admin' || !legacyAdmin.tenantId)) {
    await prisma.user.update({
      where: { id: legacyAdmin.id },
      data: {
        role: legacyAdmin.role === 'Admin' ? 'Super Admin' : legacyAdmin.role,
        tenantId: legacyAdmin.tenantId || tenant.id,
        branchId: legacyAdmin.branchId || hqBranch.id
      }
    });
  }

  // 4. Demo accounts and records (see shouldSeedDemoData), or a bootstrap admin from env
  if (shouldSeedDemoData()) {
    await seedDemoData(tenant, hqBranch, blrBranch);
  } else {
    await ensureBootstrapAdmin(tenant.id, hqBranch.id);
  }

  // 5. Rows created before multi-tenancy (or by system jobs) belong to the default tenant
  await backfillTenantIds(tenant.id);

  // 6. Default approval chains as editable global rules (only on first run)
  await seedDefaultApprovalRules();
}

/**
 * Demo logins (admin / skillstar@2026 and the role accounts with password123) are created
 * automatically in development. In production they are only created when SEED_DEMO_USERS=true.
 * SEED_DEMO_USERS=false turns them off everywhere.
 */
export function shouldSeedDemoData(): boolean {
  const flag = (process.env.SEED_DEMO_USERS || '').toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

/** Without demo data, create the first Super Admin from ADMIN_EMAIL / ADMIN_PASSWORD (if none exists). */
async function ensureBootstrapAdmin(tenantId: string, branchId: string) {
  const existing = await prisma.user.count({ where: { role: { in: ['Super Admin', 'Admin'] }, status: 'APPROVED' } });
  if (existing > 0) return;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn('[seed] No Super Admin exists. Set ADMIN_EMAIL and ADMIN_PASSWORD (or SEED_DEMO_USERS=true) and restart.');
    return;
  }
  await prisma.user.create({
    data: {
      username: 'admin',
      email,
      name: 'Super Admin',
      password: await bcrypt.hash(password, 10),
      role: 'Super Admin',
      department: 'Management',
      status: 'APPROVED',
      tenantId,
      branchId
    }
  });
  console.log(`[seed] Created bootstrap Super Admin ${email}.`);
}

/** Assign every tenant-owned row and user without a tenant to the default tenant. */
async function backfillTenantIds(defaultTenantId: string) {
  for (const model of TENANT_MODELS) {
    const delegate = (prisma as any)[model.charAt(0).toLowerCase() + model.slice(1)];
    if (!delegate?.updateMany) continue;
    await delegate.updateMany({ where: { tenantId: null }, data: { tenantId: defaultTenantId } });
  }
  await prisma.user.updateMany({ where: { tenantId: null }, data: { tenantId: defaultTenantId } });
}

async function seedDefaultApprovalRules() {
  if ((await prisma.approvalChainRule.count()) > 0) return;
  const rules = Object.entries(DEFAULT_APPROVAL_CHAINS).map(([entityType, steps]) => ({
    entityType,
    minAmount: 0,
    steps: JSON.stringify(steps),
    tenantId: null
  }));
  // Example threshold: expenses of Rs 50,000 or more also need a Super Admin
  rules.push({ entityType: 'Expense', minAmount: 50000, steps: JSON.stringify(['Manager', 'Finance', 'Super Admin']), tenantId: null });
  await prisma.approvalChainRule.createMany({ data: rules });
}

async function seedDemoData(
  tenant: { id: string },
  hqBranch: { id: string },
  blrBranch: { id: string }
) {
  // 3. Seed or upgrade default Admin -> Super Admin
  const defaultPassword = await bcrypt.hash('password123', 10);
  const adminPassword = await bcrypt.hash('skillstar@2026', 10);

  let superAdmin = await prisma.user.findFirst({ where: { username: 'admin' } });
  if (!superAdmin) {
    superAdmin = await prisma.user.create({
      data: {
        username: 'admin',
        email: 'admin@skillstar.com',
        name: 'Super Admin',
        password: adminPassword,
        role: 'Super Admin',
        department: 'Management',
        status: 'APPROVED',
        tenantId: tenant.id,
        branchId: hqBranch.id
      }
    });
  } else if (superAdmin.role === 'Admin' || !superAdmin.tenantId) {
    superAdmin = await prisma.user.update({
      where: { id: superAdmin.id },
      data: {
        role: superAdmin.role === 'Admin' ? 'Super Admin' : superAdmin.role,
        tenantId: superAdmin.tenantId || tenant.id,
        branchId: superAdmin.branchId || hqBranch.id
      }
    });
  }

  // 4. Seed Customer accounts for Customer Portal Isolation
  let acmeCustomer = await prisma.customer.findFirst({ where: { email: 'customer@athena.com' } });
  if (!acmeCustomer) {
    acmeCustomer = await prisma.customer.create({
      data: {
        name: 'Acme Client Corp',
        company: 'Acme Enterprises',
        email: 'customer@athena.com',
        phone: '+91 98200 11223',
        assignedToId: superAdmin.id
      }
    });
  }

  let betaCustomer = await prisma.customer.findFirst({ where: { email: 'beta@client.com' } });
  if (!betaCustomer) {
    betaCustomer = await prisma.customer.create({
      data: {
        name: 'Beta Logistics Ltd',
        company: 'Beta Logistics',
        email: 'beta@client.com',
        phone: '+91 98200 99887',
        assignedToId: superAdmin.id
      }
    });
  }

  // 5. Seed Manager first so Employee reports to Manager
  let managerUser = await prisma.user.findUnique({ where: { email: 'manager@athena.com' } });
  if (!managerUser) {
    managerUser = await prisma.user.create({
      data: {
        username: 'manager',
        email: 'manager@athena.com',
        name: 'Priya Nair (Manager)',
        password: defaultPassword,
        role: 'Manager',
        department: 'Technology & Engineering',
        status: 'APPROVED',
        tenantId: tenant.id,
        branchId: hqBranch.id
      }
    });
  }

  const seededAccounts = [
    {
      username: 'moduleadmin',
      email: 'moduleadmin@athena.com',
      name: 'Vikram Rao (Module Admin)',
      role: 'Module Admin',
      department: 'Operations',
      branchId: hqBranch.id,
      moduleAdminScopesJson: JSON.stringify(['CRM', 'HR', 'ERP', 'Finance', 'POS', 'eCommerce', 'Office', 'AI', 'IT'])
    },
    {
      username: 'employee',
      email: 'employee@athena.com',
      name: 'Aarav Sharma (Employee)',
      role: 'Employee',
      department: 'Technology & Engineering',
      branchId: hqBranch.id,
      managerId: managerUser.id
    },
    {
      username: 'hr',
      email: 'hr@athena.com',
      name: 'Meera Iyer (HR)',
      role: 'HR',
      department: 'Human Resources',
      branchId: hqBranch.id
    },
    {
      username: 'finance',
      email: 'finance@athena.com',
      name: 'Karthik Menon (Finance)',
      role: 'Finance',
      department: 'Finance',
      branchId: hqBranch.id
    },
    {
      username: 'sales',
      email: 'sales@athena.com',
      name: 'Riya Kapoor (Sales)',
      role: 'Sales',
      department: 'Sales',
      branchId: blrBranch.id
    },
    {
      username: 'itadmin',
      email: 'itadmin@athena.com',
      name: 'Dev Patel (IT Admin)',
      role: 'IT Admin',
      department: 'IT & Security',
      branchId: hqBranch.id
    },
    {
      username: 'customer',
      email: 'customer@athena.com',
      name: 'Acme Client Portal',
      role: 'Customer',
      department: 'External',
      branchId: hqBranch.id,
      customerId: acmeCustomer.id
    }
  ];

  for (const acc of seededAccounts) {
    const exists = await prisma.user.findUnique({ where: { email: acc.email } });
    if (!exists) {
      await prisma.user.create({
        data: {
          ...acc,
          password: defaultPassword,
          status: 'APPROVED',
          tenantId: tenant.id
        }
      });
    }
  }

  // 6. Ensure EmployeeDetail exists with sensitive fields for masking verification
  const empUser = await prisma.user.findUnique({ where: { email: 'employee@athena.com' } });
  if (empUser) {
    const existingDetail = await prisma.employeeDetail.findUnique({ where: { userId: empUser.id } });
    if (!existingDetail) {
      await prisma.employeeDetail.create({
        data: {
          userId: empUser.id,
          empCode: 'EMP-1002',
          phone: '+91 98111 22334',
          designation: 'Senior Software Engineer',
          panNumber: 'ABCDE1234F',
          aadhaarNumber: '456789012345',
          bankName: 'HDFC Bank',
          accountNumber: '50100234567890',
          ifscCode: 'HDFC0001234',
          ctc: 1800000,
          baseSalary: 150000,
          skills: 'React, TypeScript, Prisma'
        }
      });
    }
  }

  // 7. Seed Customer-scoped & separate-customer records for portal isolation verification
  const ticketCount = await prisma.supportTicket.count();
  if (ticketCount === 0) {
    await prisma.supportTicket.create({
      data: {
        ticketNumber: 'TCK-1001',
        customerId: acmeCustomer.id,
        customerName: acmeCustomer.name,
        customerEmail: acmeCustomer.email,
        subject: 'Acme Onboarding API Key Request',
        description: 'Requesting production webhook credentials for Acme portal.',
        priority: 'High',
        category: 'Client Support',
        status: 'Open'
      }
    });
    await prisma.supportTicket.create({
      data: {
        ticketNumber: 'TCK-1002',
        customerId: betaCustomer.id,
        customerName: betaCustomer.name,
        customerEmail: betaCustomer.email,
        subject: 'Beta Logistics Confidential SLA Escalation',
        description: 'Private logistics escalation belonging only to Beta Logistics.',
        priority: 'Urgent',
        category: 'Client Support',
        status: 'Open'
      }
    });
  }

  const salesDocCount = await prisma.salesDocument.count();
  if (salesDocCount === 0) {
    await prisma.salesDocument.create({
      data: {
        type: 'Invoice',
        customerId: acmeCustomer.id,
        createdById: superAdmin.id,
        totalAmount: 45000,
        status: 'Sent',
        items: JSON.stringify([{ name: 'Athena Enterprise License', qty: 1, price: 45000 }])
      }
    });
    await prisma.salesDocument.create({
      data: {
        type: 'Invoice',
        customerId: betaCustomer.id,
        createdById: superAdmin.id,
        totalAmount: 98000,
        status: 'Paid',
        items: JSON.stringify([{ name: 'Beta Logistics Fleet Suite', qty: 1, price: 98000 }])
      }
    });
  }
}

// Allow running directly via `npx tsx seed.ts`
const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.ts');
if (isDirectRun) {
  ensurePhase0Seeded()
    .then(() => {
      console.log('Phase 0 seed completed successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

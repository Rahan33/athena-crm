/**
 * Bring the database to the latest migration. Safe to run on every start.
 *
 * Handles databases created before migrations existed:
 * - schema from before Phase 0 (created with `prisma db push`): record the baseline, then migrate
 * - schema partly upgraded with `prisma db push`: apply the remaining difference, then record all migrations
 *
 * Usage: npm run db:setup   (uses DATABASE_URL)
 */
import { execSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const schema = path.join('prisma', 'schema.prisma');

const run = (cmd: string) => execSync(cmd, { cwd: serverDir, stdio: 'inherit', env: process.env });
const capture = (cmd: string) => execSync(cmd, { cwd: serverDir, env: process.env }).toString();

async function listTables(): Promise<Set<string>> {
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.$queryRawUnsafe<{ name: string }[]>("SELECT name FROM sqlite_master WHERE type = 'table'");
    return new Set(rows.map(r => r.name));
  } finally {
    await prisma.$disconnect();
  }
}

const migrations = readdirSync(path.join(serverDir, 'prisma', 'migrations'), { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => d.name)
  .sort();

const tables = await listTables();

if (!tables.has('_prisma_migrations') && tables.has('User')) {
  if (tables.has('Tenant')) {
    console.log('[db-setup] Database was upgraded with `db push`; applying the remaining schema difference.');
    const script = capture(`npx prisma migrate diff --from-schema-datasource ${schema} --to-schema-datamodel ${schema} --script`);
    if (script.trim() && !script.includes('This is an empty migration')) {
      execSync(`npx prisma db execute --stdin --schema ${schema}`, { cwd: serverDir, input: script, env: process.env, stdio: ['pipe', 'inherit', 'inherit'] });
    }
    for (const name of migrations) run(`npx prisma migrate resolve --applied ${name}`);
  } else {
    console.log('[db-setup] Existing database without migration history; recording the baseline.');
    run('npx prisma migrate resolve --applied 0_baseline');
  }
}

run('npx prisma migrate deploy');
console.log('[db-setup] Database is up to date.');

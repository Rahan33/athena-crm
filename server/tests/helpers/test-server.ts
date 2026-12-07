/**
 * Test harness: every test file gets its own fresh SQLite database (server/prisma/test-<name>.db),
 * migrated from prisma/migrations, so tests never touch dev.db.
 *
 * Call startTestServer() inside before(): it must run before any server module is imported,
 * because the Prisma client reads DATABASE_URL when it is created.
 */
import { execSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export interface TestServer {
  baseUrl: string;
  prisma: any;
  rawPrisma: any;
  close: () => Promise<void>;
}

export async function startTestServer(name: string): Promise<TestServer> {
  process.env.VITEST = 'true'; // index.ts: do not auto-listen on PORT
  process.env.NODE_ENV = 'test';
  delete process.env.SEED_DEMO_USERS; // demo logins are seeded outside production
  const dbFile = path.join(serverDir, 'prisma', `test-${name}.db`);
  for (const f of [dbFile, `${dbFile}-journal`]) if (existsSync(f)) rmSync(f);
  process.env.DATABASE_URL = `file:./test-${name}.db`;

  execSync('npx prisma migrate deploy', { cwd: serverDir, env: process.env, stdio: 'pipe' });

  const seed = await import('../../seed');
  await seed.ensurePhase0Seeded();
  const serverMod = await import('../../index');
  const db = await import('../../db');

  const server: http.Server = await new Promise(resolve => {
    const s = serverMod.httpServer.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address() as { port: number };

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    prisma: db.prisma,
    rawPrisma: db.rawPrisma,
    close: async () => {
      await new Promise<void>(resolve => server.close(() => resolve()));
      await db.rawPrisma.$disconnect();
    }
  };
}

export function makeApi(getBaseUrl: () => string) {
  return async function api(apiPath: string, options: { method?: string; token?: string; body?: any } = {}) {
    const headers: Record<string, string> = {};
    if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${getBaseUrl()}${apiPath}`, {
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
  };
}

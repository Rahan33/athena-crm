import { PrismaClient } from '@prisma/client';
import type { Request, Response, NextFunction } from 'express';

const prisma = new PrismaClient();

interface RegisteredStore {
  key: string;
  namespace: string;
  get: () => any;
  set: (val: any) => void;
  lastHash: string;
}

const registry: RegisteredStore[] = [];
const writeQueues = new Map<string, Promise<void>>();

export function registerPersistedStore(
  namespace: string,
  key: string,
  get: () => any,
  set: (val: any) => void
) {
  registry.push({
    namespace,
    key,
    get,
    set,
    lastHash: ''
  });
}

function applyLoadedValue(item: RegisteredStore, loaded: any) {
  const current = item.get();
  if (Array.isArray(current) && Array.isArray(loaded)) {
    current.splice(0, current.length, ...loaded);
    item.set(current);
  } else if (
    current &&
    typeof current === 'object' &&
    !Array.isArray(current) &&
    loaded &&
    typeof loaded === 'object' &&
    !Array.isArray(loaded)
  ) {
    for (const k of Object.keys(current)) {
      if (!(k in loaded)) delete current[k];
    }
    Object.assign(current, loaded);
    item.set(current);
  } else {
    item.set(loaded);
  }
}

export async function hydratePersistedNamespace(namespace?: string): Promise<void> {
  const targets = namespace ? registry.filter(r => r.namespace === namespace) : registry;
  if (targets.length === 0) return;

  const rows = await prisma.persistedState.findMany({
    where: namespace ? { namespace } : undefined
  });
  const rowMap = new Map(rows.map(r => [`${r.namespace}:${r.key}`, r.payload]));

  for (const item of targets) {
    const compositeKey = `${item.namespace}:${item.key}`;
    const existing = rowMap.get(compositeKey);
    if (existing !== undefined) {
      try {
        const parsed = JSON.parse(existing);
        applyLoadedValue(item, parsed);
        item.lastHash = existing;
      } catch (err) {
        console.error(`Failed to parse persisted state for ${compositeKey}:`, err);
      }
    } else {
      const serialized = JSON.stringify(item.get());
      item.lastHash = serialized;
      await prisma.persistedState.upsert({
        where: { key: compositeKey },
        update: { namespace: item.namespace, payload: serialized },
        create: { key: compositeKey, namespace: item.namespace, payload: serialized }
      });
    }
  }
}

export function persistNamespace(namespace: string): Promise<void> {
  const prev = writeQueues.get(namespace) || Promise.resolve();
  const next = prev
    .then(async () => {
      const targets = registry.filter(r => r.namespace === namespace);
      for (const item of targets) {
        const serialized = JSON.stringify(item.get());
        if (serialized === item.lastHash) continue;
        const compositeKey = `${item.namespace}:${item.key}`;
        await prisma.persistedState.upsert({
          where: { key: compositeKey },
          update: { namespace: item.namespace, payload: serialized },
          create: { key: compositeKey, namespace: item.namespace, payload: serialized }
        });
        item.lastHash = serialized;
      }
    })
    .catch(err => {
      console.error(`Persistence error for namespace ${namespace}:`, err);
    });
  writeQueues.set(namespace, next);
  return next;
}

export async function flushAllPersistedStores(): Promise<void> {
  const namespaces = Array.from(new Set(registry.map(r => r.namespace)));
  await Promise.all(namespaces.map(ns => persistNamespace(ns)));
}

export function createPersistenceMiddleware(namespace: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
      res.on('finish', () => {
        if (res.statusCode < 400) {
          void persistNamespace(namespace);
        }
      });
    }
    next();
  };
}

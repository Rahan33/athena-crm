import { rawPrisma as prisma, getDefaultTenantId } from './db';
import type { Request, Response, NextFunction } from 'express';

/**
 * Persisted in-memory stores (ERP/HEM keep much of their data in module-level
 * arrays/objects, saved as JSON in the PersistedState table).
 *
 * Tenant isolation: stores in TENANT_SCOPED_NAMESPACES hold one copy per tenant.
 * The module variables always contain exactly one tenant's data (`loadedTenant`).
 * Requests that use these stores go through `tenantStateMiddleware`, which
 *   1. waits for its turn (one such request at a time, so tenants never interleave),
 *   2. swaps the variables to the caller's tenant (parking the previous tenant's data),
 *   3. after the response, saves that tenant's changes, then lets the next request in.
 *
 * Storage keys: the default tenant keeps the original keys (`erp:expenseClaims`) so
 * existing data is untouched; other tenants use `t:<tenantId>:erp:expenseClaims`.
 * A tenant with no saved data starts from the built-in defaults, never another tenant's data.
 *
 * Other namespaces (e.g. the login portal's `auth`) stay global and behave as before.
 */

export const TENANT_SCOPED_NAMESPACES = new Set(['erp', 'hem']);
const DEFAULT_TENANT_KEY = '__default__';

interface RegisteredStore {
  key: string;
  namespace: string;
  get: () => any;
  set: (val: any) => void;
  /** Pristine built-in value captured at registration (starting point for new tenants). */
  initial: string;
}

const registry: RegisteredStore[] = [];
const writeQueues = new Map<string, Promise<void>>();
/** Last saved JSON per storage key, to skip unchanged writes. */
const lastSaved = new Map<string, string>();

/** Tenant whose data is currently in the module variables. */
let loadedTenant = DEFAULT_TENANT_KEY;
/** Data of tenants not currently loaded: tenantKey -> store key -> value. */
const parkedTenants = new Map<string, Map<string, any>>();

const isTenantScoped = (item: RegisteredStore) => TENANT_SCOPED_NAMESPACES.has(item.namespace);
const storeId = (item: RegisteredStore) => `${item.namespace}:${item.key}`;

function storageKey(item: RegisteredStore, tenantKey: string): string {
  if (!isTenantScoped(item) || tenantKey === DEFAULT_TENANT_KEY) return storeId(item);
  return `t:${tenantKey}:${storeId(item)}`;
}

async function tenantKeyFor(tenantId?: string | null): Promise<string> {
  if (!tenantId) return DEFAULT_TENANT_KEY;
  return tenantId === (await getDefaultTenantId()) ? DEFAULT_TENANT_KEY : tenantId;
}

export function registerPersistedStore(
  namespace: string,
  key: string,
  get: () => any,
  set: (val: any) => void
) {
  registry.push({ namespace, key, get, set, initial: JSON.stringify(get() ?? null) });
}

/** Put `value` into the store, keeping the same array/object instance (other code may hold references). */
function applyValue(item: RegisteredStore, value: any) {
  const current = item.get();
  if (Array.isArray(current) && Array.isArray(value)) {
    current.splice(0, current.length, ...value);
    item.set(current);
  } else if (
    current && typeof current === 'object' && !Array.isArray(current) &&
    value && typeof value === 'object' && !Array.isArray(value)
  ) {
    for (const k of Object.keys(current)) {
      if (!(k in value)) delete current[k];
    }
    Object.assign(current, value);
    item.set(current);
  } else {
    item.set(value);
  }
}

/** A copy of the store's current contents that later in-place changes will not touch. */
function detachValue(item: RegisteredStore): any {
  const current = item.get();
  if (Array.isArray(current)) return current.slice();
  if (current && typeof current === 'object') return { ...current };
  return current;
}

async function saveStore(item: RegisteredStore, tenantKey: string, value: any) {
  const key = storageKey(item, tenantKey);
  const serialized = JSON.stringify(value ?? null);
  if (lastSaved.get(key) === serialized) return;
  await prisma.persistedState.upsert({
    where: { key },
    update: { namespace: item.namespace, payload: serialized },
    create: { key, namespace: item.namespace, payload: serialized }
  });
  lastSaved.set(key, serialized);
}

/** Load the default tenant (and global stores) at startup. */
export async function hydratePersistedNamespace(namespace?: string): Promise<void> {
  const targets = namespace ? registry.filter(r => r.namespace === namespace) : registry;
  if (targets.length === 0) return;

  const rows = await prisma.persistedState.findMany({
    where: { key: { in: targets.map(t => storageKey(t, DEFAULT_TENANT_KEY)) } }
  });
  const rowMap = new Map(rows.map(r => [r.key, r.payload]));

  for (const item of targets) {
    const key = storageKey(item, DEFAULT_TENANT_KEY);
    const existing = rowMap.get(key);
    if (existing !== undefined) {
      try {
        applyValue(item, JSON.parse(existing));
        lastSaved.set(key, existing);
      } catch (err) {
        console.error(`Failed to parse persisted state for ${key}:`, err);
      }
    } else {
      await saveStore(item, DEFAULT_TENANT_KEY, item.get());
    }
  }
  loadedTenant = DEFAULT_TENANT_KEY;
}

/** Switch the tenant-scoped module variables to `tenantKey`'s data. Call only while holding the lock. */
async function activateTenant(tenantKey: string) {
  if (tenantKey === loadedTenant) return;
  const scoped = registry.filter(isTenantScoped);

  // Park (and save) the outgoing tenant's data
  const outgoing = new Map<string, any>();
  for (const item of scoped) {
    const value = detachValue(item);
    outgoing.set(storeId(item), value);
    await saveStore(item, loadedTenant, value);
  }
  parkedTenants.set(loadedTenant, outgoing);

  // Bring in the incoming tenant's data: parked copy, else saved rows, else built-in defaults
  let incoming = parkedTenants.get(tenantKey);
  if (!incoming) {
    incoming = new Map();
    const keys = scoped.map(item => storageKey(item, tenantKey));
    const rows = await prisma.persistedState.findMany({ where: { key: { in: keys } } });
    const rowMap = new Map(rows.map(r => [r.key, r.payload]));
    for (const item of scoped) {
      const key = storageKey(item, tenantKey);
      const payload = rowMap.get(key);
      let value: any;
      try {
        value = JSON.parse(payload ?? item.initial);
      } catch {
        value = JSON.parse(item.initial);
      }
      if (payload !== undefined) lastSaved.set(key, payload);
      incoming.set(storeId(item), value);
    }
  }
  parkedTenants.delete(tenantKey);
  for (const item of scoped) applyValue(item, incoming.get(storeId(item)));
  loadedTenant = tenantKey;
}

export function persistNamespace(namespace: string): Promise<void> {
  const prev = writeQueues.get(namespace) || Promise.resolve();
  const next = prev
    .then(async () => {
      for (const item of registry.filter(r => r.namespace === namespace)) {
        await saveStore(item, isTenantScoped(item) ? loadedTenant : DEFAULT_TENANT_KEY, item.get());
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
  // Parked tenants were saved when they were swapped out.
}

// ---------- one-at-a-time access to the tenant-scoped stores ----------

let queueTail: Promise<void> = Promise.resolve();
const LOCK_TIMEOUT_MS = 60_000;

/** Run `fn` with exclusive access to the tenant-scoped stores, loaded for `tenantId`. */
export async function withTenantState<T>(tenantId: string | null | undefined, fn: () => Promise<T> | T): Promise<T> {
  let release!: () => void;
  const turn = new Promise<void>(resolve => (release = resolve));
  const waitFor = queueTail;
  queueTail = queueTail.then(() => turn);
  await waitFor;
  try {
    await activateTenant(await tenantKeyFor(tenantId));
    return await fn();
  } finally {
    release();
  }
}

/**
 * Express middleware for routes that read or change the tenant-scoped stores.
 * Holds the lock from before the handler runs until the response is finished and saved.
 */
export function tenantStateMiddleware(namespaces: string[]) {
  return (req: Request & { user?: { tenantId?: string } }, res: Response, next: NextFunction) => {
    let release!: () => void;
    const turn = new Promise<void>(resolve => (release = resolve));
    const waitFor = queueTail;
    queueTail = queueTail.then(() => turn);

    let released = false;
    const finish = async (save: boolean) => {
      if (released) return;
      released = true;
      clearTimeout(timer);
      try {
        if (save) for (const ns of namespaces) await persistNamespace(ns);
      } finally {
        release();
      }
    };
    // Safety net: a handler that never responds must not block every other tenant forever.
    const timer = setTimeout(() => {
      console.error(`[state-store] ${req.method} ${req.originalUrl} held the store lock for ${LOCK_TIMEOUT_MS}ms; releasing.`);
      void finish(true);
    }, LOCK_TIMEOUT_MS);

    // Save after successful writes (reads that change something are saved when the tenant is swapped out)
    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    res.on('finish', () => void finish(isWrite && res.statusCode < 400));
    res.on('close', () => void finish(isWrite && res.statusCode < 400));

    waitFor
      .then(() => tenantKeyFor(req.user?.tenantId))
      .then(activateTenant)
      .then(() => next())
      .catch(err => {
        void finish(false);
        next(err);
      });
  };
}

/** @deprecated kept for compatibility; use tenantStateMiddleware. */
export function createPersistenceMiddleware(namespace: string) {
  return tenantStateMiddleware([namespace]);
}

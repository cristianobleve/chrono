import { isDesktopApp } from "./desktop";

const SQLITE_DB_URL = "sqlite:chrono.db";
const STANDALONE_META_KEY = "chrono_standalone_meta_v1";
const CLOUD_CONFIG_KEY = "chrono_cloud_config_v1";
export const APP_STORE_STORAGE_KEY = "chrono_app_store_v8";
export const LOCAL_WORKSPACE_ID = "ws-local-personal";
export const LOCAL_USER_ID = "usr-local-owner";

export const LOCAL_STORAGE_KEYS = {
  clients: "chrono_local_clients_v1",
  costs: "chrono_local_costs_v1",
  assets: "chrono_local_assets_v1",
  nodes: "chrono_local_nodes_v1",
  nodeConnections: "chrono_local_node_connections_v1",
  nodeRuns: "chrono_local_node_runs_v1",
  inbox: "chrono_local_inbox_v1",
} as const;

export interface StandaloneBootstrapMeta {
  bootstrapped: boolean;
  primaryWorkspaceId: string;
  createdAt: string;
}

interface SqliteDatabase {
  execute: (query: string, bindValues?: unknown[]) => Promise<{ rowsAffected: number }>;
  select: <T>(query: string, bindValues?: unknown[]) => Promise<T>;
}

let dbInstancePromise: Promise<SqliteDatabase | null> | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let sqliteInitialized = false;
const pendingWrites = new Map<string, string>();
const writeTimers = new Map<string, ReturnType<typeof setTimeout>>();
let flushHookRegistered = false;

async function commitSqliteKey(key: string, value: string): Promise<void> {
  const db = await getSqliteDatabase();
  if (!db) return;
  await db.execute(
    "INSERT OR REPLACE INTO chrono_kv (key, value, updated_at) VALUES ($1, $2, $3)",
    [key, value, new Date().toISOString()]
  );
}

export function flushPendingSqliteWrites(): void {
  if (typeof window === "undefined" || !isDesktopApp()) return;
  for (const [key, timer] of writeTimers.entries()) {
    clearTimeout(timer);
    writeTimers.delete(key);
  }
  const entries = Array.from(pendingWrites.entries());
  pendingWrites.clear();
  for (const [key, value] of entries) {
    writeQueue = writeQueue
      .then(() => commitSqliteKey(key, value))
      .catch((err) => {
        console.warn("[desktopStorage] Flush error:", err);
      });
  }
}

async function getSqliteDatabase(): Promise<SqliteDatabase | null> {
  if (typeof window === "undefined" || !isDesktopApp()) {
    return null;
  }

  if (!dbInstancePromise) {
    dbInstancePromise = (async () => {
      try {
        const mod = await import("@tauri-apps/plugin-sql");
        const Database = mod.default;
        const db = (await Database.load(SQLITE_DB_URL)) as SqliteDatabase;
        await db.execute(
          `CREATE TABLE IF NOT EXISTS chrono_kv (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL
          )`
        );
        sqliteInitialized = true;
        return db;
      } catch (err) {
        console.warn("[desktopStorage] Fallback to localStorage (SQLite unavailable):", err);
        return null;
      }
    })();
  }

  return dbInstancePromise;
}

export function enqueueSqliteWrite(key: string, value: string): void {
  if (typeof window === "undefined" || !isDesktopApp()) return;
  if (!flushHookRegistered) {
    flushHookRegistered = true;
    window.addEventListener("pagehide", flushPendingSqliteWrites);
    window.addEventListener("beforeunload", flushPendingSqliteWrites);
  }

  pendingWrites.set(key, value);
  const existingTimer = writeTimers.get(key);
  if (existingTimer) {
    clearTimeout(existingTimer);
  }

  const timer = setTimeout(() => {
    writeTimers.delete(key);
    const latestValue = pendingWrites.get(key);
    if (latestValue === undefined) return;
    pendingWrites.delete(key);
    writeQueue = writeQueue
      .then(() => commitSqliteKey(key, latestValue))
      .catch((err) => {
        console.warn("[desktopStorage] Write queue error:", err);
      });
  }, 150);

  writeTimers.set(key, timer);
}

export async function readSqliteValue(key: string): Promise<string | null> {
  const db = await getSqliteDatabase();
  if (!db) return null;
  try {
    const rows = await db.select<Array<{ value: string }>>(
      "SELECT value FROM chrono_kv WHERE key = $1 LIMIT 1",
      [key]
    );
    return rows?.[0]?.value ?? null;
  } catch {
    return null;
  }
}

export async function deleteSqliteKey(key: string): Promise<void> {
  if (typeof window === "undefined" || !isDesktopApp()) return;
  writeQueue = writeQueue
    .then(async () => {
      const db = await getSqliteDatabase();
      if (!db) return;
      await db.execute("DELETE FROM chrono_kv WHERE key = $1", [key]);
    })
    .catch(() => {
      // Ignore cleanup failures
    });
}

export function readStandaloneMeta(): StandaloneBootstrapMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STANDALONE_META_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StandaloneBootstrapMeta;
  } catch {
    return null;
  }
}

export function writeStandaloneMeta(meta: StandaloneBootstrapMeta): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(meta);
  try {
    window.localStorage.setItem(STANDALONE_META_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
  enqueueSqliteWrite(STANDALONE_META_KEY, serialized);
}

export function saveCloudConfigToSqlite(serializedConfig: string): void {
  enqueueSqliteWrite(CLOUD_CONFIG_KEY, serializedConfig);
}

export function readLocalCollection<T>(key: string, fallback: T[] = []): T[] {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export function writeLocalCollection<T>(key: string, items: T[]): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(items);
  try {
    window.localStorage.setItem(key, serialized);
  } catch {
    // Ignore storage quota errors
  }
  if (isDesktopApp()) {
    enqueueSqliteWrite(key, serialized);
  }
}

/**
 * Ensures desktop SQLite and localStorage stay synchronized before any store mutations run.
 * If SQLite holds state (e.g. from a previous launch) and localStorage is empty, SQLite restores it.
 * If localStorage already holds legacy data and SQLite is empty, localStorage migrates into SQLite.
 */
export async function syncDesktopStorageOnBoot(): Promise<{
  sqliteActive: boolean;
  restoredFromSqlite: boolean;
}> {
  if (typeof window === "undefined" || !isDesktopApp()) {
    return { sqliteActive: false, restoredFromSqlite: false };
  }

  const db = await getSqliteDatabase();
  if (!db) {
    return { sqliteActive: false, restoredFromSqlite: false };
  }

  let restoredFromSqlite = false;

  const keysToSync = [
    APP_STORE_STORAGE_KEY,
    STANDALONE_META_KEY,
    CLOUD_CONFIG_KEY,
    LOCAL_STORAGE_KEYS.clients,
    LOCAL_STORAGE_KEYS.costs,
    LOCAL_STORAGE_KEYS.assets,
    LOCAL_STORAGE_KEYS.nodes,
    LOCAL_STORAGE_KEYS.nodeConnections,
    LOCAL_STORAGE_KEYS.nodeRuns,
    LOCAL_STORAGE_KEYS.inbox,
  ];

  for (const key of keysToSync) {
    const sqlVal = await readSqliteValue(key);
    let localVal: string | null = null;
    try {
      localVal = window.localStorage.getItem(key);
    } catch {
      localVal = null;
    }

    if (sqlVal && !localVal) {
      try {
        window.localStorage.setItem(key, sqlVal);
        if (key === APP_STORE_STORAGE_KEY) {
          restoredFromSqlite = true;
        }
      } catch {
        // Ignore quota failure
      }
    } else if (localVal && !sqlVal) {
      enqueueSqliteWrite(key, localVal);
    }
  }

  return { sqliteActive: sqliteInitialized, restoredFromSqlite };
}

export function isDesktopSqliteReady(): boolean {
  return sqliteInitialized;
}

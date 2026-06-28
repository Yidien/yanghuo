// Platform abstraction layer — detects runtime (tauri/web/capacitor) and exposes unified APIs
// Business code imports from here, no direct @tauri-apps or @capacitor imports elsewhere.

import type { Database } from '@tauri-apps/plugin-sql';

export type Runtime = 'tauri' | 'web';

let runtime: Runtime | null = null;

export async function detectRuntime(): Promise<Runtime> {
  if (runtime) return runtime;
  // Check Tauri by looking for its global
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    runtime = 'tauri';
    return runtime;
  }
  // Fall back to web (covers both plain browser and Capacitor-web fallback)
  runtime = 'web';
  return runtime;
}

// ───────────────────────────────────────────────────────────
// Database — Tauri SQL plugin (real file SQLite) vs web (jeep-sqlite + IndexedDB)
// ───────────────────────────────────────────────────────────
let tauriDb: Database | null = null;

export async function openDatabase(dbName: string): Promise<Database | null> {
  const rt = await detectRuntime();
  if (rt !== 'tauri') return null;
  if (tauriDb) return tauriDb;
  const { Database } = await import('@tauri-apps/plugin-sql');
  // SQLite path is relative to app data dir; sqlite: prefix tells plugin it's a SQLite DB
  tauriDb = await Database.load(`sqlite:${dbName}.db`);
  return tauriDb;
}

export async function executeSql(statement: string, params?: unknown[]): Promise<void> {
  const db = await openDatabase('yanghuo');
  if (!db) throw new Error('Database not available');
  await db.execute(statement, params);
}

export async function querySql<T = Record<string, unknown>>(statement: string, params?: unknown[]): Promise<T[]> {
  const db = await openDatabase('yanghuo');
  if (!db) throw new Error('Database not available');
  const result = await db.select<T[]>(statement, params);
  return result;
}

// ───────────────────────────────────────────────────────────
// File system — Tauri fs (real files) vs web (localStorage fallback)
// ───────────────────────────────────────────────────────────
export async function readFile(path: string): Promise<string> {
  const rt = await detectRuntime();
  if (rt === 'tauri') {
    const { readTextFile } = await import('@tauri-apps/plugin-fs');
    return await readTextFile(path);
  }
  return localStorage.getItem(`yanghuo:file:${path}`) || '';
}

export async function writeFile(path: string, data: string): Promise<void> {
  const rt = await detectRuntime();
  if (rt === 'tauri') {
    const { writeTextFile, mkdir } = await import('@tauri-apps/plugin-fs');
    const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
    if (dir) {
      try { await mkdir(dir, { recursive: true }); } catch { /* dir exists */ }
    }
    await writeTextFile(path, data);
  } else {
    localStorage.setItem(`yanghuo:file:${path}`, data);
  }
}

export async function deleteFile(path: string): Promise<void> {
  const rt = await detectRuntime();
  if (rt === 'tauri') {
    const { remove } = await import('@tauri-apps/plugin-fs');
    await remove(path);
  } else {
    localStorage.removeItem(`yanghuo:file:${path}`);
  }
}

// ───────────────────────────────────────────────────────────
// HTTP — Tauri http plugin bypasses CORS; web uses fetch directly
// ───────────────────────────────────────────────────────────
export async function isTauriRuntime(): Promise<boolean> {
  return (await detectRuntime()) === 'tauri';
}

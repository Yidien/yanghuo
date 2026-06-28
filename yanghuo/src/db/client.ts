// Database client — dual backend (Tauri SQL plugin for native, jeep-sqlite for web)
// All business code uses executeSQL/querySQL below; Drizzle is kept only for schema typing.

import { detectRuntime, executeSql as platformExecute, querySql as platformQuery } from '../services/platform';

let initialized = false;

const CREATE_TABLES = [
  `CREATE TABLE IF NOT EXISTS sparks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'knowledge',
    status TEXT NOT NULL DEFAULT 'ember',
    tags TEXT DEFAULT '[]',
    related TEXT DEFAULT '[]',
    embedding TEXT DEFAULT '[]',
    embedding_provider TEXT,
    deleted_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS content_cards (
    id TEXT PRIMARY KEY,
    spark_id TEXT NOT NULL REFERENCES sparks(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    summary TEXT,
    content TEXT NOT NULL,
    source_type TEXT NOT NULL,
    source_url TEXT,
    depth_level TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS discussions (
    id TEXT PRIMARY KEY,
    spark_id TEXT NOT NULL REFERENCES sparks(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    messages TEXT NOT NULL DEFAULT '[]',
    archived INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS spark_relations (
    id TEXT PRIMARY KEY,
    from_spark_id TEXT NOT NULL REFERENCES sparks(id) ON DELETE CASCADE,
    to_spark_id TEXT NOT NULL REFERENCES sparks(id) ON DELETE CASCADE,
    relation_type TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
];

const CREATE_FTS = `CREATE VIRTUAL TABLE IF NOT EXISTS sparks_fts USING fts5(title, tags)`;

const MIGRATIONS = [
  { table: 'sparks', column: 'deleted_at', type: 'TEXT' },
  { table: 'sparks', column: 'embedding_provider', type: 'TEXT' },
];

// Dual-backend query layer
// - Tauri: @tauri-apps/plugin-sql (real file SQLite)
// - Web: jeep-sqlite + IndexedDB (via CapacitorSQLite shim, kept for browser dev)

async function executeOnWeb(statement: string, values?: unknown[]): Promise<void> {
  const { CapacitorSQLite } = await import('@capacitor-community/sqlite');
  await CapacitorSQLite.execute({
    database: 'yanghuo',
    statements: statement,
    values: values as any[],
  }).catch(async () => {
    // Fallback to run() for parameterized statements
    await CapacitorSQLite.run({ database: 'yanghuo', statement, values: values as any[] });
  });
}

async function queryOnWeb<T>(statement: string, values?: unknown[]): Promise<T[]> {
  const { CapacitorSQLite } = await import('@capacitor-community/sqlite');
  const result = await CapacitorSQLite.query({
    database: 'yanghuo',
    statement,
    values: values as any[],
  });
  return (result.values || []) as T[];
}

export async function executeSQL(statement: string, values?: unknown[]): Promise<void> {
  const rt = await detectRuntime();
  if (rt === 'tauri') {
    await platformExecute(statement, values);
  } else {
    await executeOnWeb(statement, values);
  }
}

export async function querySQL<T = Record<string, unknown>>(statement: string, values?: unknown[]): Promise<T[]> {
  const rt = await detectRuntime();
  if (rt === 'tauri') {
    return await platformQuery<T>(statement, values);
  }
  return await queryOnWeb<T>(statement, values);
}

async function runMigrations(): Promise<void> {
  for (const m of MIGRATIONS) {
    try {
      const rows = await querySQL<{ name: string }>(
        `SELECT name FROM pragma_table_info('${m.table}') WHERE name = '${m.column}'`
      );
      if (rows.length === 0) {
        await executeSQL(`ALTER TABLE ${m.table} ADD COLUMN ${m.column} ${m.type}`);
        console.log(`Migrated: added ${m.column} to ${m.table}`);
      }
    } catch (e) {
      console.warn(`Migration check for ${m.table}.${m.column} failed:`, e);
    }
  }
}

export async function initDb() {
  if (initialized) return;
  try {
    const rt = await detectRuntime();
    console.log(`Initializing database on runtime: ${rt}`);

    if (rt === 'web') {
      // Web: initialize jeep-sqlite
      const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite');
      const { defineCustomElements } = await import('jeep-sqlite/loader');
      await defineCustomElements(window);
      if (!document.querySelector('jeep-sqlite')) {
        const el = document.createElement('jeep-sqlite');
        document.body.appendChild(el);
        await customElements.whenDefined('jeep-sqlite');
      }
      const sqlite = new SQLiteConnection(CapacitorSQLite);
      await sqlite.initWebStore();
      await CapacitorSQLite.createConnection({ database: 'yanghuo', version: 1 });
      await CapacitorSQLite.open({ database: 'yanghuo' });
    }
    // Tauri: Database.load lazy-opens on first query, nothing to do here

    // Create tables (works on both backends)
    for (const stmt of CREATE_TABLES) {
      await executeSQL(stmt);
    }

    // Run migrations for existing databases
    await runMigrations();

    // FTS5
    try {
      await executeSQL(CREATE_FTS);
    } catch (ftsError) {
      console.warn('FTS5 not available, skipping full-text search:', ftsError);
    }

    initialized = true;
    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Database initialization failed:', error);
    throw error;
  }
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function now(): string {
  return new Date().toISOString();
}

// FTS5 full-text search
export async function searchSparksFTS(query: string): Promise<import('../types').Spark[]> {
  const words = query.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const ftsQuery = words.map(w => `"${w.replace(/"/g, '""')}"*`).join(' ');
  try {
    const rows = await querySQL<any>(
      `SELECT s.* FROM sparks s
       INNER JOIN sparks_fts fts ON s.rowid = fts.rowid
       WHERE sparks_fts MATCH ?
       ORDER BY rank
       LIMIT 20`,
      [ftsQuery]
    );
    return rows.map(row => ({
      id: row.id,
      title: row.title,
      type: row.type,
      status: row.status,
      tags: JSON.parse(row.tags || '[]'),
      related: JSON.parse(row.related || '[]'),
      embedding: JSON.parse(row.embedding || '[]'),
      embeddingProvider: row.embedding_provider || undefined,
      deletedAt: row.deleted_at || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  } catch (e) {
    console.warn('FTS5 search failed:', e);
    return [];
  }
}

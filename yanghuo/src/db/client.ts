import { CapacitorSQLite } from '@capacitor-community/sqlite';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import * as schema from './schema';

let db: ReturnType<typeof drizzle> | null = null;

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
  `CREATE TABLE IF NOT EXISTS shares (
    id TEXT PRIMARY KEY,
    token TEXT UNIQUE NOT NULL,
    spark_id TEXT NOT NULL REFERENCES sparks(id),
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
];

const CREATE_FTS = `CREATE VIRTUAL TABLE IF NOT EXISTS sparks_fts USING fts5(title, tags)`;

async function executeSQL(statements: string[]): Promise<void> {
  for (const stmt of statements) {
    await CapacitorSQLite.execute({ database: 'yanghuo', statements: stmt });
  }
}

// Lightweight migrations for existing databases — add columns that were introduced after initial release.
// SQLite doesn't support IF NOT EXISTS for ADD COLUMN, so we check pragma_table_info.
const MIGRATIONS = [
  { table: 'sparks', column: 'deleted_at', type: 'TEXT' },
  { table: 'sparks', column: 'embedding_provider', type: 'TEXT' },
];

async function runMigrations(): Promise<void> {
  for (const m of MIGRATIONS) {
    try {
      const result = await CapacitorSQLite.query({
        database: 'yanghuo',
        statement: `SELECT name FROM pragma_table_info('${m.table}') WHERE name = '${m.column}'`,
        values: [],
      });
      const exists = result.values && result.values.length > 0;
      if (!exists) {
        await CapacitorSQLite.execute({
          database: 'yanghuo',
          statements: `ALTER TABLE ${m.table} ADD COLUMN ${m.column} ${m.type};`,
        });
        console.log(`Migrated: added ${m.column} to ${m.table}`);
      }
    } catch (e) {
      console.warn(`Migration check for ${m.table}.${m.column} failed:`, e);
    }
  }
}

export async function initDb() {
  if (db) return db;

  try {
    // Create connection and open database
    await CapacitorSQLite.createConnection({ database: 'yanghuo', version: 1 });
    await CapacitorSQLite.open({ database: 'yanghuo' });

    // Create tables
    await executeSQL(CREATE_TABLES);

    // Migrate existing databases (add missing columns)
    await runMigrations();

    // FTS5 (may fail on some platforms)
    try {
      await CapacitorSQLite.execute({ database: 'yanghuo', statements: CREATE_FTS });
    } catch (ftsError) {
      console.warn('FTS5 not available, skipping full-text search:', ftsError);
    }

    db = drizzle(CapacitorSQLite, schema);
    console.log('Database initialized successfully');
    return db;
  } catch (error) {
    console.error('Database initialization failed:', error);
    throw error;
  }
}

export function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDb() first.');
  return db;
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function now(): string {
  return new Date().toISOString();
}

// FTS5 full-text search
export async function searchSparksFTS(query: string): Promise<import('../types').Spark[]> {
  // Escape double quotes in each token to prevent FTS syntax injection
  const ftsQuery = query.split(/\s+/).filter(Boolean)
    .map(w => `"${w.replace(/"/g, '""')}"*`).join(' ');
  try {
    const result = await CapacitorSQLite.query({
      database: 'yanghuo',
      statement: `
        SELECT s.* FROM sparks s
        INNER JOIN sparks_fts fts ON s.rowid = fts.rowid
        WHERE sparks_fts MATCH ?
        ORDER BY rank
        LIMIT 20
      `,
      values: [ftsQuery],
    });
    if (result.values && result.values.length > 0) {
      return result.values.map((row: any) => ({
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
    }
  } catch (e) {
    console.warn('FTS5 search failed:', e);
    throw e;
  }
  return [];
}
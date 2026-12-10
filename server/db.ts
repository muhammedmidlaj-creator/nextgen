import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { Pool } from 'pg';
import { DATA_DIR, DATABASE_URL } from './config';

export type DbKind = 'postgres' | 'sqlite';
export type Row = Record<string, any>;

let kind: DbKind = 'sqlite';
let sqlite: Database.Database | null = null;
let pool: Pool | null = null;
let sqliteFile = '';

export function dbKind(): DbKind {
  return kind;
}

export function dbDescription(): { kind: DbKind; target: string } {
  return {
    kind,
    target: kind === 'postgres' ? 'PostgreSQL (DATABASE_URL)' : `SQLite file (${sqliteFile || 'data/mjcyber.db'})`,
  };
}

function pgSql(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

function isRead(sql: string): boolean {
  return /^\s*(select|with|pragma|show)\b/i.test(sql);
}

function normalise(params: unknown[]): unknown[] {
  return params.map((p) => (p === undefined ? null : p));
}

export async function initDb(): Promise<DbKind> {
  if (kind === 'postgres' && pool) return kind;
  if (kind === 'sqlite' && sqlite) return kind;

  if (DATABASE_URL) {
    const needsSsl =
      /sslmode=require|supabase\.(co|com)|neon\.tech|render\.com/i.test(DATABASE_URL) &&
      !/sslmode=disable/i.test(DATABASE_URL);
    pool = new Pool({
      connectionString: DATABASE_URL,
      max: 5,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
    await pool.query('SELECT 1');
    kind = 'postgres';
    return kind;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  sqliteFile = path.join(DATA_DIR, 'mjcyber.db');
  sqlite = new Database(sqliteFile);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');
  kind = 'sqlite';
  return kind;
}

export async function all<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (kind === 'postgres') {
    if (!pool) throw new Error('database not initialised');
    const result = await pool.query(pgSql(sql), normalise(params));
    return result.rows as T[];
  }
  if (!sqlite) throw new Error('database not initialised');
  return sqlite.prepare(sql).all(...normalise(params)) as T[];
}

export async function one<T = Row>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await all<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export async function run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
  if (kind === 'postgres') {
    if (!pool) throw new Error('database not initialised');
    const result = await pool.query(pgSql(sql), normalise(params));
    return { changes: result.rowCount ?? 0 };
  }
  if (!sqlite) throw new Error('database not initialised');
  if (isRead(sql)) {
    sqlite.prepare(sql).all(...normalise(params));
    return { changes: 0 };
  }
  const info = sqlite.prepare(sql).run(...normalise(params));
  return { changes: info.changes };
}

/** Scalar helper (COUNT(*), SUM(...)). Always returns a number. */
export async function scalar<T = number>(sql: string, params: unknown[] = []): Promise<T> {
  const row = await one<Record<string, any>>(sql, params);
  if (!row) return 0 as T;
  const first = Object.values(row)[0];
  const n = Number(first);
  return (Number.isFinite(n) ? n : 0) as T;
}

export async function closeDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (sqlite) {
    sqlite.close();
    sqlite = null;
  }
}

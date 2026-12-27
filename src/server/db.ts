import { mkdirSync } from "node:fs";
import path from "node:path";
import { migrations } from "./schema";
import { seedReference } from "./reference";

export interface Db {
  query<T = any>(sql: string, params?: unknown[]): Promise<T[]>;
  one<T = any>(sql: string, params?: unknown[]): Promise<T | undefined>;
}
export interface Database extends Db {
  tx<T>(fn: (q: Db) => Promise<T>): Promise<T>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
  kind: "embedded" | "server";
}

const wrap = (run: (sql: string, params?: unknown[]) => Promise<any[]>): Db => ({
  query: run,
  one: async (sql, params) => (await run(sql, params))[0],
});

async function openServer(url: string): Promise<Database> {
  const { default: pg } = await import("pg");
  pg.types.setTypeParser(20, Number);
  pg.types.setTypeParser(1700, Number);
  pg.types.setTypeParser(1082, (s: string) => s);
  const pool = new pg.Pool({ connectionString: url, max: 10, ssl: process.env.DATABASE_SSL === "require" ? { rejectUnauthorized: true } : undefined });
  return {
    kind: "server",
    ...wrap(async (s, p) => (await pool.query(s, p as any[])).rows),
    exec: async (s) => void (await pool.query(s)),
    close: () => pool.end(),
    async tx(fn) {
      const c = await pool.connect();
      try {
        await c.query("begin");
        const out = await fn(wrap(async (s, p) => (await c.query(s, p as any[])).rows));
        await c.query("commit");
        return out;
      } catch (e) {
        await c.query("rollback").catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
  };
}

async function openEmbedded(dir: string): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir !== "memory://") mkdirSync(dir, { recursive: true });
  const parsers = { 20: Number, 1700: Number, 1082: (s: string) => s };
  const lite = await PGlite.create(dir, { parsers });
  return {
    kind: "embedded",
    ...wrap(async (s, p) => (await lite.query(s, p as any[])).rows as any[]),
    exec: async (s) => void (await lite.exec(s)),
    close: () => lite.close(),
    tx: (fn) => lite.transaction((t) => fn(wrap(async (s, p) => (await t.query(s, p as any[])).rows as any[]))) as Promise<any>,
  };
}

export async function openDatabase(target?: string): Promise<Database> {
  const url = target ?? process.env.DATABASE_URL;
  const d = url && url.startsWith("postgres")
    ? await openServer(url)
    : await openEmbedded(url ?? path.join(/* turbopackIgnore: true */ process.env.DATA_DIR ?? path.join(process.cwd(), "data"), "pg"));
  await d.exec("create table if not exists schema_migrations (id text primary key, applied_at timestamptz not null default now())");
  const done = new Set((await d.query<{ id: string }>("select id from schema_migrations")).map((r) => r.id));
  for (const m of migrations) {
    if (done.has(m.id)) continue;
    await d.exec(`begin;\n${m.sql}\ninsert into schema_migrations(id) values ('${m.id}');\ncommit;`);
  }
  await seedReference(d);
  return d;
}

const g = globalThis as unknown as { __nuzullink?: Promise<Database> };

/** One shared handle per process. In demo mode an empty database is filled with labelled demo data. */
export function db(): Promise<Database> {
  g.__nuzullink ??= (async () => {
    const d = await openDatabase();
    if (process.env.DEMO_MODE === "1") {
      const { n } = (await d.one<{ n: number }>("select count(*) n from users"))!;
      if (n === 0) await (await import("./demo")).seedDemo(d);
    }
    return d;
  })().catch((e) => {
    g.__nuzullink = undefined;
    throw e;
  });
  return g.__nuzullink;
}
/** Test hook. */
export const setDatabase = (d: Database) => void (g.__nuzullink = Promise.resolve(d));

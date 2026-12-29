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
  // A serverless copy of the app opens its own small pool, and gives idle connections back quickly.
  const cloud = !!process.env.VERCEL;
  const pool = new pg.Pool({ connectionString: url, max: cloud ? 5 : 10, idleTimeoutMillis: cloud ? 10_000 : 30_000, connectionTimeoutMillis: 20_000, ssl: process.env.DATABASE_SSL === "require" ? { rejectUnauthorized: true } : undefined });
  // A hosted database closes idle connections when it sleeps. The pool replaces them; without this line Node would stop.
  pool.on("error", (e) => console.error("database connection closed", e.message));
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

/** Hosts name the variable differently: DATABASE_URL, POSTGRES_URL, or either one with a prefix. */
export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || Object.entries(process.env).find(([k, v]) => /_(DATABASE|POSTGRES)_URL$/.test(k) && v?.startsWith("postgres"))?.[1];

/** Applies what is missing, in order. On a server, copies of the app that start together take turns. */
async function migrate(d: Database) {
  const table = "create table if not exists schema_migrations (id text primary key, applied_at timestamptz not null default now())";
  const missing = async (q: Db) => { const done = new Set((await q.query<{ id: string }>("select id from schema_migrations")).map((r) => r.id)); return migrations.filter((m) => !done.has(m.id)); };
  if (d.kind === "embedded") {
    await d.exec(table);
    for (const m of await missing(d)) await d.exec(`begin;\n${m.sql}\ninsert into schema_migrations(id) values ('${m.id}');\ncommit;`);
    return;
  }
  const ready = await d.one("select to_regclass('schema_migrations') is not null ok");
  if (ready!.ok && !(await missing(d)).length) return;
  await d.tx(async (q) => {
    await q.query("select pg_advisory_xact_lock(724002)");
    await q.query(table);
    for (const m of await missing(q)) {
      await q.query(m.sql);
      await q.query("insert into schema_migrations(id) values ($1)", [m.id]);
    }
  });
}

export async function openDatabase(target?: string): Promise<Database> {
  const url = target ?? databaseUrl();
  // The disk of a serverless host is read-only and not shared, so the embedded database cannot stand in there.
  if (!url && process.env.VERCEL) throw new Error("No database is connected: add a PostgreSQL database to this project, or set DATABASE_URL.");
  const d = url && url.startsWith("postgres")
    ? await openServer(url)
    : await openEmbedded(url ?? path.join(/* turbopackIgnore: true */ process.env.DATA_DIR ?? path.join(process.cwd(), "data"), "pg"));
  await migrate(d);
  await seedReference(d);
  return d;
}

const g = globalThis as unknown as { __nuzullink?: Promise<Database> };

/** One shared handle per process. In demo mode an empty database is filled with labelled demo data. */
export function db(): Promise<Database> {
  g.__nuzullink ??= (async () => {
    const d = await openDatabase();
    await (await import("./auth")).ensureAdmin(d);
    if (process.env.DEMO_MODE === "1") await (await import("./demo")).ensureDemo(d);
    return d;
  })().catch((e) => {
    g.__nuzullink = undefined;
    throw e;
  });
  return g.__nuzullink;
}
/** Test hook. */
export const setDatabase = (d: Database) => void (g.__nuzullink = Promise.resolve(d));

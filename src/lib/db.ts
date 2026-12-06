import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import path from "node:path";

/**
 * PostgreSQL access layer.
 *
 * Production uses Supabase Postgres through the `pg` driver. Local development
 * and tests use PGlite (Postgres compiled to WASM) when DATABASE_URL is unset,
 * so there is a single SQL dialect everywhere: the schema, queries and
 * migration runner are identical in both environments.
 *
 * Callers keep writing `?` placeholders; they are rewritten to `$1…$n` here so
 * the query text stays readable and portable.
 */

export type SqlValue = string | number | null;
export type Row = Record<string, unknown>;
export type QueryResult = { rows: Row[]; rowCount: number };
export type QueryFn = (sql: string, params: SqlValue[]) => Promise<QueryResult>;

export type EngineKind = "postgres" | "pglite";

type Engine = {
  kind: EngineKind;
  schema: string;
  exec: (sql: string) => Promise<void>;
  query: QueryFn;
  transaction: <T>(fn: (run: QueryFn) => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
};

const SCHEMA = (process.env.NEXORA_DB_SCHEMA?.trim() || "nexora").replace(/[^A-Za-z0-9_]/g, "");

function schema(): string {
  return SCHEMA || "nexora";
}

/* ------------------------------------------------------------------ */
/* SQL rewriting                                                       */
/* ------------------------------------------------------------------ */

/**
 * Rewrites `?` placeholders into Postgres `$n` placeholders and upgrades
 * `LIKE` to `ILIKE`, matching the case-insensitive comparison the application
 * relies on. String literals, quoted identifiers and comments are skipped so
 * their contents are never rewritten.
 */
export function toPostgresSql(sql: string): string {
  let out = "";
  let index = 0;
  let param = 0;

  const plain = (segment: string): string => segment.replace(/\bLIKE\b/g, "ILIKE");
  let plainStart = 0;
  const flushPlain = (end: number): void => {
    if (end > plainStart) out += plain(sql.slice(plainStart, end));
  };

  while (index < sql.length) {
    const char = sql[index];

    if (char === "'" || char === '"') {
      flushPlain(index);
      const quote = char;
      let cursor = index + 1;
      while (cursor < sql.length) {
        if (sql[cursor] === quote) {
          if (sql[cursor + 1] === quote) {
            cursor += 2;
            continue;
          }
          cursor += 1;
          break;
        }
        cursor += 1;
      }
      out += sql.slice(index, cursor);
      index = cursor;
      plainStart = index;
      continue;
    }

    if (char === "-" && sql[index + 1] === "-") {
      flushPlain(index);
      const newline = sql.indexOf("\n", index);
      const end = newline === -1 ? sql.length : newline;
      out += sql.slice(index, end);
      index = end;
      plainStart = index;
      continue;
    }

    if (char === "?") {
      flushPlain(index);
      param += 1;
      out += `$${param}`;
      index += 1;
      plainStart = index;
      continue;
    }

    index += 1;
  }

  flushPlain(sql.length);
  return out;
}

const compiled = new Map<string, string>();

function compile(sql: string): string {
  const cached = compiled.get(sql);
  if (cached) return cached;
  const result = toPostgresSql(sql);
  if (compiled.size > 500) compiled.clear();
  compiled.set(sql, result);
  return result;
}

/* ------------------------------------------------------------------ */
/* Engines                                                             */
/* ------------------------------------------------------------------ */

function usesSsl(url: string): boolean {
  if (/sslmode=disable/.test(url)) return false;
  if (/sslmode=(require|verify-ca|verify-full)/.test(url)) return true;
  return !/^postgres(ql)?:\/\/[^/@]*@(localhost|127\.0\.0\.1|\[::1\])/.test(url);
}

async function createPostgresEngine(url: string): Promise<Engine> {
  const pgModule = (await import("pg")) as unknown as {
    default: typeof import("pg");
  };
  const pg = pgModule.default;

  // int8/numeric arrive as strings by default; the application treats counts
  // and costs as numbers.
  pg.types.setTypeParser(20, (value: string) => Number(value));
  pg.types.setTypeParser(1700, (value: string) => Number(value));
  pg.types.setTypeParser(1114, (value: string) => `${value.replace(" ", "T")}Z`);
  pg.types.setTypeParser(1184, (value: string) => new Date(value).toISOString());

  const pool = new pg.Pool({
    connectionString: url,
    max: Number(process.env.NEXORA_PG_POOL_MAX ?? 3),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
    // Applied in the startup packet, so every session already sees the schema
    // and no query can race the setting.
    options: `-c search_path=${schema()},public`,
    ssl: usesSsl(url) ? { rejectUnauthorized: false } : undefined,
  });
  pool.on("error", () => {
    /* idle client errors must not crash the process; the pool retries */
  });

  const query: QueryFn = async (sql, params) => {
    const result = await pool.query(compile(sql), params as unknown[]);
    return { rows: result.rows as Row[], rowCount: result.rowCount ?? 0 };
  };

  return {
    kind: "postgres",
    schema: schema(),
    exec: async (sql) => {
      await pool.query(sql);
    },
    query,
    transaction: async (fn) => {
      const client = await pool.connect();
      const run: QueryFn = async (sql, params) => {
        const result = await client.query(compile(sql), params as unknown[]);
        return { rows: result.rows as Row[], rowCount: result.rowCount ?? 0 };
      };
      try {
        await client.query("BEGIN");
        const value = await fn(run);
        await client.query("COMMIT");
        return value;
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          /* the transaction is already gone */
        }
        throw error;
      } finally {
        client.release();
      }
    },
    close: async () => {
      await pool.end();
    },
  };
}

async function createPgliteEngine(): Promise<Engine> {
  const { PGlite } = (await import("@electric-sql/pglite")) as typeof import("@electric-sql/pglite");
  const dir = path.resolve(
    process.cwd(),
    process.env.NEXORA_PGLITE_DIR?.trim() || "./data/pglite",
  );
  fs.mkdirSync(dir, { recursive: true });
  const client = await PGlite.create({ dataDir: dir });
  await client.exec(`CREATE SCHEMA IF NOT EXISTS ${schema()}`);
  await client.exec(`SET search_path TO ${schema()}, public`);

  const query: QueryFn = async (sql, params) => {
    const result = await client.query<Row>(compile(sql), params as unknown[]);
    return { rows: result.rows, rowCount: result.affectedRows ?? 0 };
  };

  return {
    kind: "pglite",
    schema: schema(),
    exec: async (sql) => {
      await client.exec(sql);
    },
    query,
    transaction: async (fn) =>
      client.transaction(async (inner) =>
        fn(async (sql, params) => {
          const result = await inner.query<Row>(compile(sql), params as unknown[]);
          return {
            rows: result.rows,
            rowCount: (result as unknown as { affectedRows?: number }).affectedRows ?? 0,
          };
        }),
      ),
    close: async () => {
      await client.close();
    },
  };
}

const globalForDb = globalThis as unknown as {
  __nexoraEngine?: Promise<Engine>;
  __nexoraTx?: AsyncLocalStorage<QueryFn>;
};

async function openEngine(): Promise<Engine> {
  const url = process.env.DATABASE_URL?.trim();
  const engine = url ? await createPostgresEngine(url) : await createPgliteEngine();
  await migrate(engine);
  return engine;
}

export function getEngine(): Promise<Engine> {
  if (!globalForDb.__nexoraEngine) {
    globalForDb.__nexoraEngine = openEngine().catch((error) => {
      globalForDb.__nexoraEngine = undefined;
      throw error;
    });
  }
  return globalForDb.__nexoraEngine;
}

function txStorage(): AsyncLocalStorage<QueryFn> {
  if (!globalForDb.__nexoraTx) globalForDb.__nexoraTx = new AsyncLocalStorage<QueryFn>();
  return globalForDb.__nexoraTx;
}

/* ------------------------------------------------------------------ */
/* Migrations                                                          */
/* ------------------------------------------------------------------ */

const ISO_NOW = `to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

function migrationFiles(): { version: string; file: string }[] {
  const dir = path.resolve(process.cwd(), "db", "migrations");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => /^\d{4}_.+\.sql$/.test(name))
    .sort()
    .map((name) => ({ version: name.slice(0, 4), file: path.join(dir, name) }));
}

export async function migrate(engine: Engine): Promise<void> {
  // Only issue CREATE SCHEMA when it is missing: a least-privilege role owns
  // the schema but is not allowed to create schemas in the shared database.
  const existing = await engine.query("SELECT 1 FROM pg_namespace WHERE nspname = ?", [
    engine.schema,
  ]);
  if (existing.rows.length === 0) {
    await engine.exec(`CREATE SCHEMA ${engine.schema}`);
  }
  await engine.exec("SET search_path TO " + engine.schema + ", public");
  await engine.exec(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       version    TEXT PRIMARY KEY,
       applied_at TEXT NOT NULL DEFAULT ${ISO_NOW}
     )`,
  );
  const rows = await engine.query("SELECT version FROM schema_migrations", []);
  const applied = new Set(rows.rows.map((row) => String(row.version)));
  for (const migration of migrationFiles()) {
    if (applied.has(migration.version)) continue;
    const sql = fs.readFileSync(migration.file, "utf8");
    await engine.exec("BEGIN");
    try {
      await engine.exec(sql);
      await engine.query("INSERT INTO schema_migrations (version) VALUES (?)", [
        migration.version,
      ]);
      await engine.exec("COMMIT");
    } catch (error) {
      await engine.exec("ROLLBACK");
      throw new Error(`Migration ${migration.version} failed: ${(error as Error).message}`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Query helpers                                                       */
/* ------------------------------------------------------------------ */

function copy<T>(row: unknown): T {
  return { ...(row as Record<string, unknown>) } as T;
}

async function executor(): Promise<QueryFn> {
  const current = txStorage().getStore();
  if (current) return current;
  const engine = await getEngine();
  return engine.query;
}

export async function all<T = Row>(sql: string, ...params: SqlValue[]): Promise<T[]> {
  const query = await executor();
  const result = await query(sql, params);
  return result.rows.map((row) => copy<T>(row));
}

export async function get<T = Row>(sql: string, ...params: SqlValue[]): Promise<T | null> {
  const query = await executor();
  const result = await query(sql, params);
  return result.rows.length > 0 ? copy<T>(result.rows[0]) : null;
}

export async function scalar<T = number>(sql: string, ...params: SqlValue[]): Promise<T | null> {
  const row = await get<Row>(sql, ...params);
  if (!row) return null;
  const values = Object.values(row);
  return (values[0] as unknown as T) ?? null;
}

export async function run(
  sql: string,
  ...params: SqlValue[]
): Promise<{ changes: number; lastInsertRowid: null }> {
  const query = await executor();
  const result = await query(sql, params);
  return { changes: result.rowCount, lastInsertRowid: null };
}

/**
 * Run a function inside a write transaction. Nested calls join the outer
 * transaction, and every query helper inside `fn` uses the transaction's
 * connection.
 */
export async function tx<T>(fn: () => Promise<T>): Promise<T> {
  if (txStorage().getStore()) return fn();
  const engine = await getEngine();
  return engine.transaction((runInTransaction) => txStorage().run(runInTransaction, fn));
}

/* ------------------------------------------------------------------ */
/* Metadata                                                            */
/* ------------------------------------------------------------------ */

export async function dbInfo(): Promise<{
  engine: EngineKind;
  schema: string;
  migrations: number;
}> {
  const engine = await getEngine();
  const result = await engine.query("SELECT COUNT(*) AS n FROM schema_migrations", []);
  return {
    engine: engine.kind,
    schema: engine.schema,
    migrations: Number(result.rows[0]?.n ?? 0),
  };
}

export async function closeDb(): Promise<void> {
  if (!globalForDb.__nexoraEngine) return;
  const engine = await globalForDb.__nexoraEngine.catch(() => null);
  globalForDb.__nexoraEngine = undefined;
  if (engine) await engine.close();
}

export function newId(prefix = ""): string {
  const time = Date.now().toString(36);
  const random = Array.from({ length: 10 }, () =>
    "0123456789abcdefghijklmnopqrstuvwxyz".charAt(Math.floor(Math.random() * 36)),
  ).join("");
  return `${prefix}${prefix ? "_" : ""}${time}${random}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

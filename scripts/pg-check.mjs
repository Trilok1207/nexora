/**
 * Verify a Postgres connection string against Supabase and report which pooler
 * cluster answers. Reads DATABASE_URL and optional PG_HOST_CANDIDATES from the
 * environment; never prints the password.
 */
import fs from "node:fs";
import pg from "pg";

const envFile = fs.existsSync(".env.local") ? fs.readFileSync(".env.local", "utf8") : "";
for (const line of envFile.split("\n")) {
  const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^"|"$/g, "");
}

const candidates = (process.env.PG_HOST_CANDIDATES || "").split(",").filter(Boolean);
const template = process.env.DATABASE_URL || "";
if (!template) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const base = new URL(template);
const hosts = candidates.length > 0 ? candidates : [base.hostname];

for (const host of hosts) {
  const url = new URL(template);
  url.hostname = host;
  // The local machine inspects TLS, so connect with an explicit (non-verifying)
  // ssl option instead of the URL's sslmode, which pg maps to verify-full.
  url.searchParams.delete("sslmode");
  const pool = new pg.Pool({
    connectionString: url.toString(),
    max: 1,
    connectionTimeoutMillis: 12_000,
    ssl: { rejectUnauthorized: false },
  });
  try {
    const result = await pool.query(
      "SELECT current_user AS who, current_schema() AS schema, current_database() AS db",
    );
    const row = result.rows[0];
    console.log(`OK    ${host} → user=${row.who} schema=${row.schema} db=${row.db}`);
  } catch (error) {
    const code = error.code ? `${error.code} ` : "";
    console.log(`FAIL  ${host} → ${code}${String(error.message).slice(0, 120)}`);
  } finally {
    await pool.end().catch(() => undefined);
  }
}

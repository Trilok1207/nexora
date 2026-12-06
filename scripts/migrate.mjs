import { closeDb, getEngine } from "./db.mjs";

const engine = await getEngine();
const applied = await engine.query(
  "SELECT version, applied_at FROM schema_migrations ORDER BY version",
  [],
);
console.log(
  `Database ready (${engine.kind}, schema ${engine.schema}). ${applied.rows.length} migration(s) applied.`,
);
for (const row of applied.rows) console.log(`  ${row.version}  ${row.applied_at}`);
await closeDb();

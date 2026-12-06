/**
 * Database access for the operational scripts.
 *
 * The application data layer lives in src/lib/db.ts and speaks PostgreSQL
 * through either Supabase (`DATABASE_URL`) or the bundled PGlite WASM build
 * when it is unset. The scripts reuse it directly so migrations, seeds and the
 * running app always share one engine and one SQL dialect.
 */
export {
  all,
  get,
  run,
  scalar,
  tx,
  getEngine,
  closeDb,
  newId,
  nowIso,
} from "../src/lib/db.ts";

import { getEngine } from "../src/lib/db.ts";

/** Open the engine (applying pending migrations) and return it. */
export async function openDb() {
  return getEngine();
}

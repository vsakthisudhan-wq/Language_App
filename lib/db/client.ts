import "server-only";
import { createDb, type Db } from "./connect";

/**
 * One database handle per server process. Uses Neon (DATABASE_URL) when set,
 * otherwise a local PGlite folder for development. Kept on globalThis so dev
 * hot-reloads don't open the PGlite folder twice.
 */
const globalForDb = globalThis as unknown as { __languageAppDb?: Db };

export function getDb(): Db {
  if (!globalForDb.__languageAppDb) {
    globalForDb.__languageAppDb = createDb();
  }
  return globalForDb.__languageAppDb;
}

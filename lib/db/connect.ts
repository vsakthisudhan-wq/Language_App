import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Both drivers expose the same Drizzle query API; the app only uses that API,
 * so it is typed as the PGlite flavour.
 */
export type Db = ReturnType<typeof drizzlePglite<typeof schema>>;

export const DEFAULT_PGLITE_DIR = "./.data/pglite";

export function createDb(databaseUrl = process.env.DATABASE_URL): Db {
  if (databaseUrl) {
    const pool = new Pool({ connectionString: databaseUrl, max: 5 });
    return drizzlePg(pool, { schema }) as unknown as Db;
  }
  const dir = process.env.PGLITE_DIR || DEFAULT_PGLITE_DIR;
  return drizzlePglite(new PGlite(dir), { schema });
}

/** In-memory database for tests. */
export function createMemoryDb(): { db: Db; client: PGlite } {
  const client = new PGlite();
  return { db: drizzlePglite(client, { schema }), client };
}

// Applies the SQL migrations in ./drizzle to the database.
// Neon when DATABASE_URL is set, otherwise the local PGlite folder.
// Usage: npm run db:migrate   (reads .env.local / .env via --env-file-if-exists)
import { mkdirSync } from "node:fs";

const url = process.env.DATABASE_URL;

if (url) {
  const { Pool } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const { migrate } = await import("drizzle-orm/node-postgres/migrator");
  const pool = new Pool({ connectionString: url, max: 1 });
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  await pool.end();
  console.log("Migrations applied to DATABASE_URL (host hidden).");
} else {
  const dir = process.env.PGLITE_DIR || "./.data/pglite";
  mkdirSync(dir, { recursive: true });
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const client = new PGlite(dir);
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  await client.close();
  console.log(`Migrations applied to local PGlite at ${dir}.`);
}

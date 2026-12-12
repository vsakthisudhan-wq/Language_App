import { migrate } from "drizzle-orm/pglite/migrator";
import { createMemoryDb } from "@/lib/db/connect";
import { children, parents } from "@/lib/db/schema";

/** A fresh in-memory Postgres (PGlite) with all migrations applied. */
export async function testDb() {
  const { db, client } = createMemoryDb();
  await migrate(db, { migrationsFolder: "./drizzle" });
  return { db, close: () => client.close() };
}

/** Inserts a parent + child directly (bypasses the one-family rule, for isolation tests). */
export async function insertFamily(db: Awaited<ReturnType<typeof testDb>>["db"], email: string) {
  const [p] = await db
    .insert(parents)
    .values({ email, passwordHash: "x", pinHash: "x" })
    .returning({ id: parents.id });
  const [c] = await db
    .insert(children)
    .values({ parentId: p.id, displayName: "Kid" })
    .returning({ id: children.id });
  return { parentId: p.id, childId: c.id };
}

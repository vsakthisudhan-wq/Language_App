import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, isNull, lte, or, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/connect";
import { authSessions, children, parents } from "@/lib/db/schema";
import { getDummyHash, hashSecret, verifySecret } from "./password";

/**
 * Account and session logic, independent of Next.js so it can be unit-tested
 * against an in-memory database. lib/auth/dal.ts connects it to cookies.
 */

export const SESSION_DAYS = 30;
export const LOGIN_MAX_FAILURES = 5;
export const PIN_MAX_FAILURES = 5;
export const LOCK_MINUTES = 15;

export type SessionMode = "parent" | "child";

export interface SessionInfo {
  sessionId: string;
  parentId: string;
  mode: SessionMode;
  childId: string;
  childName: string;
  timeZone: string;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function parentCount(db: Db): Promise<number> {
  const [row] = await db.select({ n: count() }).from(parents);
  return row?.n ?? 0;
}

/**
 * First-run setup: creates the parent and the child profile. Refused once a
 * parent exists, so nobody else can register on this family app.
 */
export async function createFamily(
  db: Db,
  input: { email: string; password: string; pin: string; childName: string; timeZone?: string },
): Promise<{ parentId: string; childId: string } | { error: "already-set-up" }> {
  const passwordHash = await hashSecret(input.password);
  const pinHash = await hashSecret(input.pin);
  return db.transaction(async (tx) => {
    // Serialise concurrent first-run requests so only one family can be created.
    await tx.execute(sql`select pg_advisory_xact_lock(4210001)`);
    const [existing] = await tx.select({ n: count() }).from(parents);
    if ((existing?.n ?? 0) > 0) return { error: "already-set-up" as const };
    const [parent] = await tx
      .insert(parents)
      .values({ email: normalizeEmail(input.email), passwordHash, pinHash })
      .returning({ id: parents.id });
    const [child] = await tx
      .insert(children)
      .values({
        parentId: parent.id,
        displayName: input.childName.trim(),
        timeZone: input.timeZone ?? "America/Toronto",
      })
      .returning({ id: children.id });
    return { parentId: parent.id, childId: child.id };
  });
}

export type LoginResult = { ok: true; parentId: string } | { ok: false; reason: "invalid" | "locked" };

export async function checkLogin(db: Db, email: string, password: string, now = new Date()): Promise<LoginResult> {
  const [parent] = await db.select().from(parents).where(eq(parents.email, normalizeEmail(email)));
  if (!parent) {
    await verifySecret(password, await getDummyHash());
    return { ok: false, reason: "invalid" };
  }
  // Claim this attempt atomically before checking the password, so parallel
  // guesses can't all see the same count and get past the limit.
  const [claim] = await db
    .update(parents)
    .set({ failedLogins: sql`${parents.failedLogins} + 1` })
    .where(and(eq(parents.id, parent.id), or(isNull(parents.lockedUntil), lte(parents.lockedUntil, now))))
    .returning({ attempt: parents.failedLogins });
  if (!claim) return { ok: false, reason: "locked" };
  if (claim.attempt > LOGIN_MAX_FAILURES) {
    await lockParent(db, parent.id, now);
    return { ok: false, reason: "locked" };
  }

  if (await verifySecret(password, parent.passwordHash)) {
    await db.update(parents).set({ failedLogins: 0, lockedUntil: null }).where(eq(parents.id, parent.id));
    return { ok: true, parentId: parent.id };
  }
  if (claim.attempt >= LOGIN_MAX_FAILURES) {
    await lockParent(db, parent.id, now);
    return { ok: false, reason: "locked" };
  }
  return { ok: false, reason: "invalid" };
}

async function lockParent(db: Db, parentId: string, now: Date): Promise<void> {
  await db
    .update(parents)
    .set({ failedLogins: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) })
    .where(eq(parents.id, parentId));
}

/** Creates a session and returns the raw token for the cookie (only its hash is stored). */
export async function createSession(db: Db, parentId: string, now = new Date()): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  await db.insert(authSessions).values({ id: hashToken(token), parentId, mode: "parent", expiresAt });
  return { token, expiresAt };
}

export async function getSessionInfo(db: Db, token: string, now = new Date()): Promise<SessionInfo | null> {
  const rows = await db
    .select({
      sessionId: authSessions.id,
      parentId: authSessions.parentId,
      mode: authSessions.mode,
      childId: children.id,
      childName: children.displayName,
      timeZone: children.timeZone,
    })
    .from(authSessions)
    .innerJoin(children, eq(children.parentId, authSessions.parentId))
    .where(and(eq(authSessions.id, hashToken(token)), gt(authSessions.expiresAt, now)))
    .orderBy(children.createdAt)
    .limit(1);
  return rows[0] ?? null;
}

export async function deleteSession(db: Db, sessionId: string): Promise<void> {
  await db.delete(authSessions).where(eq(authSessions.id, sessionId));
}

export async function setSessionMode(db: Db, sessionId: string, mode: SessionMode): Promise<void> {
  await db.update(authSessions).set({ mode }).where(eq(authSessions.id, sessionId));
}

export type PinResult = { ok: true } | { ok: false; reason: "invalid" | "locked" };

/** Leaves child mode if the parent PIN is right; locks PIN entry after repeated misses. */
export async function unlockWithPin(db: Db, sessionId: string, pin: string, now = new Date()): Promise<PinResult> {
  const [row] = await db
    .select({ session: authSessions, pinHash: parents.pinHash })
    .from(authSessions)
    .innerJoin(parents, eq(parents.id, authSessions.parentId))
    .where(eq(authSessions.id, sessionId));
  if (!row) return { ok: false, reason: "invalid" };

  // Claim the attempt atomically (see checkLogin).
  const [claim] = await db
    .update(authSessions)
    .set({ pinFailures: sql`${authSessions.pinFailures} + 1` })
    .where(
      and(
        eq(authSessions.id, sessionId),
        or(isNull(authSessions.pinLockedUntil), lte(authSessions.pinLockedUntil, now)),
      ),
    )
    .returning({ attempt: authSessions.pinFailures });
  if (!claim) return { ok: false, reason: "locked" };
  if (claim.attempt > PIN_MAX_FAILURES) {
    await lockPin(db, sessionId, now);
    return { ok: false, reason: "locked" };
  }

  if (await verifySecret(pin, row.pinHash)) {
    await db
      .update(authSessions)
      .set({ mode: "parent", pinFailures: 0, pinLockedUntil: null })
      .where(eq(authSessions.id, sessionId));
    return { ok: true };
  }
  if (claim.attempt >= PIN_MAX_FAILURES) {
    await lockPin(db, sessionId, now);
    return { ok: false, reason: "locked" };
  }
  return { ok: false, reason: "invalid" };
}

async function lockPin(db: Db, sessionId: string, now: Date): Promise<void> {
  await db
    .update(authSessions)
    .set({ pinFailures: 0, pinLockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) })
    .where(eq(authSessions.id, sessionId));
}

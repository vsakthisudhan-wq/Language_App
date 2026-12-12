import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  LOGIN_MAX_FAILURES,
  PIN_MAX_FAILURES,
  checkLogin,
  createFamily,
  createSession,
  deleteSession,
  getSessionInfo,
  hashToken,
  parentCount,
  setSessionMode,
  unlockWithPin,
} from "@/lib/auth/accounts";
import { hashSecret, verifySecret } from "@/lib/auth/password";
import { authSessions } from "@/lib/db/schema";
import { testDb } from "./helpers/db";

let t: Awaited<ReturnType<typeof testDb>>;
beforeEach(async () => {
  t = await testDb();
});
afterEach(async () => {
  await t.close();
});

const family = { email: "Parent@Example.com ", password: "correct horse battery", pin: "2468", childName: " Maya " };

describe("password hashing", () => {
  it("verifies the right secret only", async () => {
    const h = await hashSecret("secret-123");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifySecret("secret-123", h)).toBe(true);
    expect(await verifySecret("secret-124", h)).toBe(false);
    expect(await verifySecret("secret-123", "garbage")).toBe(false);
  });
  it("salts each hash", async () => {
    expect(await hashSecret("same")).not.toBe(await hashSecret("same"));
  });
});

describe("first-run setup", () => {
  it("creates one family and refuses a second", async () => {
    expect(await parentCount(t.db)).toBe(0);
    const r = await createFamily(t.db, family);
    expect("parentId" in r).toBe(true);
    expect(await parentCount(t.db)).toBe(1);
    expect(await createFamily(t.db, { ...family, email: "other@example.com" })).toEqual({ error: "already-set-up" });
    expect(await parentCount(t.db)).toBe(1);
  });
  it("refuses concurrent setups after the first", async () => {
    const results = await Promise.all([
      createFamily(t.db, family),
      createFamily(t.db, { ...family, email: "b@example.com" }),
    ]);
    expect(results.filter((r) => "parentId" in r)).toHaveLength(1);
    expect(await parentCount(t.db)).toBe(1);
  });
});

describe("login", () => {
  it("accepts the right password, case-insensitive email", async () => {
    await createFamily(t.db, family);
    expect(await checkLogin(t.db, "parent@example.com", family.password)).toMatchObject({ ok: true });
  });
  it("rejects a wrong password and an unknown email the same way", async () => {
    await createFamily(t.db, family);
    expect(await checkLogin(t.db, "parent@example.com", "nope")).toEqual({ ok: false, reason: "invalid" });
    expect(await checkLogin(t.db, "who@example.com", "nope")).toEqual({ ok: false, reason: "invalid" });
  });
  it("locks after repeated failures, even for the right password, then unlocks later", async () => {
    await createFamily(t.db, family);
    const now = new Date("2026-12-12T12:00:00Z");
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) {
      expect((await checkLogin(t.db, family.email, "bad", now)).ok).toBe(false);
    }
    expect(await checkLogin(t.db, family.email, "bad", now)).toEqual({ ok: false, reason: "locked" });
    expect(await checkLogin(t.db, family.email, family.password, now)).toEqual({ ok: false, reason: "locked" });
    const later = new Date(now.getTime() + 16 * 60_000);
    expect((await checkLogin(t.db, family.email, family.password, later)).ok).toBe(true);
  });
});

describe("login under parallel guessing", () => {
  it("holds the login limit against many parallel wrong passwords", async () => {
    await createFamily(t.db, family);
    const now = new Date("2026-12-12T12:00:00Z");
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => checkLogin(t.db, family.email, `wrong-${i}`, now)),
    );
    expect(results.filter((r) => !r.ok && r.reason === "invalid").length).toBeLessThan(LOGIN_MAX_FAILURES);
    expect(await checkLogin(t.db, family.email, family.password, now)).toEqual({ ok: false, reason: "locked" });
  });
});

describe("sessions", () => {
  it("stores only a hash of the token and resolves the child", async () => {
    const f = await createFamily(t.db, family);
    if (!("parentId" in f)) throw new Error("setup failed");
    const { token } = await createSession(t.db, f.parentId);
    const rows = await t.db.select().from(authSessions);
    expect(rows[0].id).toBe(hashToken(token));
    expect(rows[0].id).not.toBe(token);
    const info = await getSessionInfo(t.db, token);
    expect(info).toMatchObject({ parentId: f.parentId, childId: f.childId, childName: "Maya", mode: "parent" });
  });
  it("rejects unknown and expired tokens", async () => {
    const f = await createFamily(t.db, family);
    if (!("parentId" in f)) throw new Error("setup failed");
    expect(await getSessionInfo(t.db, "made-up-token")).toBeNull();
    const now = new Date("2026-12-12T12:00:00Z");
    const { token } = await createSession(t.db, f.parentId, now);
    expect(await getSessionInfo(t.db, token, new Date(now.getTime() + 31 * 86_400_000))).toBeNull();
  });
  it("logs out by deleting the session", async () => {
    const f = await createFamily(t.db, family);
    if (!("parentId" in f)) throw new Error("setup failed");
    const { token } = await createSession(t.db, f.parentId);
    await deleteSession(t.db, hashToken(token));
    expect(await getSessionInfo(t.db, token)).toBeNull();
  });
});

describe("child mode and PIN", () => {
  async function childModeSession() {
    const f = await createFamily(t.db, family);
    if (!("parentId" in f)) throw new Error("setup failed");
    const { token } = await createSession(t.db, f.parentId);
    const sid = hashToken(token);
    await setSessionMode(t.db, sid, "child");
    return { token, sid };
  }

  it("switches to child mode and back with the right PIN", async () => {
    const { token, sid } = await childModeSession();
    expect((await getSessionInfo(t.db, token))?.mode).toBe("child");
    expect(await unlockWithPin(t.db, sid, "0000")).toEqual({ ok: false, reason: "invalid" });
    expect((await getSessionInfo(t.db, token))?.mode).toBe("child");
    expect(await unlockWithPin(t.db, sid, "2468")).toEqual({ ok: true });
    expect((await getSessionInfo(t.db, token))?.mode).toBe("parent");
  });

  it("holds the PIN limit against many parallel guesses", async () => {
    const { sid } = await childModeSession();
    const now = new Date("2026-12-12T12:00:00Z");
    const guesses = Array.from({ length: 30 }, (_, i) => String(1000 + i));
    const results = await Promise.all(guesses.map((g) => unlockWithPin(t.db, sid, g, now)));
    expect(results.every((r) => !r.ok)).toBe(true);
    expect(results.filter((r) => !r.ok && r.reason === "invalid").length).toBeLessThan(PIN_MAX_FAILURES);
    expect(await unlockWithPin(t.db, sid, "2468", now)).toEqual({ ok: false, reason: "locked" });
  });

  it("locks PIN entry after repeated misses, even for the right PIN", async () => {
    const { token, sid } = await childModeSession();
    const now = new Date("2026-12-12T12:00:00Z");
    for (let i = 0; i < PIN_MAX_FAILURES - 1; i++) await unlockWithPin(t.db, sid, "1111", now);
    expect(await unlockWithPin(t.db, sid, "1111", now)).toEqual({ ok: false, reason: "locked" });
    expect(await unlockWithPin(t.db, sid, "2468", now)).toEqual({ ok: false, reason: "locked" });
    expect((await getSessionInfo(t.db, token))?.mode).toBe("child");
    const later = new Date(now.getTime() + 16 * 60_000);
    expect(await unlockWithPin(t.db, sid, "2468", later)).toEqual({ ok: true });
    const [row] = await t.db.select().from(authSessions).where(eq(authSessions.id, sid));
    expect(row.pinFailures).toBe(0);
  });
});

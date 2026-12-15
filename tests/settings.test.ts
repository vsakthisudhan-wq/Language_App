import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { count, eq } from "drizzle-orm";
import { vocabKey } from "@/content";
import {
  LOGIN_MAX_FAILURES,
  changePassword,
  changePin,
  checkLogin,
  confirmPassword,
  createFamily,
  createSession,
  getSessionInfo,
  otherSessionCount,
  signOutOtherSessions,
  unlockWithPin,
} from "@/lib/auth/accounts";
import {
  attempts,
  authSessions,
  children,
  favourites,
  itemProgress,
  parents,
  testAttempts,
  weeklyTests,
} from "@/lib/db/schema";
import {
  answersCsv,
  deleteFamily,
  exportFamilyData,
  resetLearningHistory,
  toCsv,
  updateChildProfile,
} from "@/lib/family-data";
import { recordFlashcard, submitAnswer, toggleFavourite } from "@/lib/learning/progress";
import { setTestQuestionCount, startTest, submitTest } from "@/lib/learning/weekly";
import { changePasswordSchema, changePinSchema, childProfileSchema, dangerSchema } from "@/lib/validation/schemas";
import { insertFamily, testDb } from "./helpers/db";

const TZ = "America/Toronto";
const PASSWORD = "correct horse battery";
const now = new Date("2026-12-16T15:00:00Z");
const words = ["fa-mere", "fa-pere", "fa-soeur", "fa-frere", "fa-oncle", "fa-tante"];

let t: Awaited<ReturnType<typeof testDb>>;
beforeEach(async () => {
  t = await testDb();
});
afterEach(async () => {
  await t.close();
});

async function family() {
  const r = await createFamily(t.db, { email: "p@example.com", password: PASSWORD, pin: "2468", childName: "Maya" });
  if ("error" in r) throw new Error("setup failed");
  return r;
}

/** Practice, a favourite and a handed-in weekly test for one child. */
async function fillHistory(childId: string) {
  const learner = { childId, timeZone: TZ };
  for (const id of words) await recordFlashcard(t.db, learner, vocabKey(id), true, now);
  await submitAnswer(t.db, learner, `en-fr|${vocabKey("fa-mere")}`, "=HYPERLINK(\"x\")", now);
  await toggleFavourite(t.db, childId, vocabKey("fa-pere"));
  await setTestQuestionCount(t.db, childId, 5);
  const r = (await startTest(t.db, learner, "2026-12-14", now)) as { attemptId: string };
  await submitTest(t.db, learner, r.attemptId, ["x"], now);
}

async function rows(table: typeof attempts | typeof itemProgress | typeof favourites | typeof weeklyTests | typeof testAttempts, childId: string) {
  const [r] = await t.db.select({ n: count() }).from(table).where(eq(table.childId, childId));
  return r.n;
}

describe("password re-check and lockout", () => {
  it("accepts the right password and refuses a wrong one", async () => {
    const { parentId } = await family();
    expect(await confirmPassword(t.db, parentId, PASSWORD, now)).toBe("ok");
    expect(await confirmPassword(t.db, parentId, "wrong", now)).toBe("invalid");
  });

  it("shares the login lockout: 5 misses in settings also lock login", async () => {
    const { parentId } = await family();
    for (let i = 1; i < LOGIN_MAX_FAILURES; i++) expect(await confirmPassword(t.db, parentId, "nope", now)).toBe("invalid");
    expect(await confirmPassword(t.db, parentId, "nope", now)).toBe("locked");
    expect(await confirmPassword(t.db, parentId, PASSWORD, now)).toBe("locked");
    expect(await checkLogin(t.db, "p@example.com", PASSWORD, now)).toEqual({ ok: false, reason: "locked" });
    const later = new Date(now.getTime() + 16 * 60_000);
    expect(await confirmPassword(t.db, parentId, PASSWORD, later)).toBe("ok");
  });

  it("login still works and resets the count after the refactor", async () => {
    await family();
    expect(await checkLogin(t.db, "p@example.com", "nope", now)).toEqual({ ok: false, reason: "invalid" });
    expect((await checkLogin(t.db, "p@example.com", PASSWORD, now)).ok).toBe(true);
    const [p] = await t.db.select().from(parents);
    expect(p.failedLogins).toBe(0);
  });
});

describe("PIN, password and devices", () => {
  it("changes the PIN only with the right password", async () => {
    const { parentId } = await family();
    const { token } = await createSession(t.db, parentId, now);
    const s = (await getSessionInfo(t.db, token, now))!;
    expect(await changePin(t.db, parentId, "wrong", "1357", now)).toBe("invalid");
    expect(await changePin(t.db, parentId, PASSWORD, "1357", now)).toBe("ok");
    await t.db.update(authSessions).set({ mode: "child" }).where(eq(authSessions.id, s.sessionId));
    expect(await unlockWithPin(t.db, s.sessionId, "2468", now)).toEqual({ ok: false, reason: "invalid" });
    expect(await unlockWithPin(t.db, s.sessionId, "1357", now)).toEqual({ ok: true });
  });

  it("changes the password and signs out every other session, keeping this one", async () => {
    const { parentId } = await family();
    const mine = await createSession(t.db, parentId, now);
    await createSession(t.db, parentId, now);
    await createSession(t.db, parentId, now);
    const me = (await getSessionInfo(t.db, mine.token, now))!;
    expect(await otherSessionCount(t.db, parentId, me.sessionId, now)).toBe(2);
    expect(await changePassword(t.db, parentId, me.sessionId, "wrong", "a new password 1", now)).toBe("invalid");
    expect(await otherSessionCount(t.db, parentId, me.sessionId, now)).toBe(2);
    expect(await changePassword(t.db, parentId, me.sessionId, PASSWORD, "a new password 1", now)).toBe("ok");
    expect(await otherSessionCount(t.db, parentId, me.sessionId, now)).toBe(0);
    expect(await getSessionInfo(t.db, mine.token, now)).not.toBeNull();
    expect((await checkLogin(t.db, "p@example.com", PASSWORD, now)).ok).toBe(false);
    expect((await checkLogin(t.db, "p@example.com", "a new password 1", now)).ok).toBe(true);
  });

  it("signs out other devices but not this one, and not another family's", async () => {
    const { parentId } = await family();
    const other = await insertFamily(t.db, "other@example.com");
    const theirs = await createSession(t.db, other.parentId, now);
    const mine = await createSession(t.db, parentId, now);
    await createSession(t.db, parentId, now);
    const me = (await getSessionInfo(t.db, mine.token, now))!;
    // An expired session (made 31 days ago) is removed but not counted as a signed-in device.
    await createSession(t.db, parentId, new Date(now.getTime() - 31 * 86_400_000));
    expect(await otherSessionCount(t.db, parentId, me.sessionId, now)).toBe(1);
    expect(await signOutOtherSessions(t.db, parentId, me.sessionId, now)).toBe(1);
    expect(await signOutOtherSessions(t.db, parentId, me.sessionId, now)).toBe(0);
    expect(await getSessionInfo(t.db, mine.token, now)).not.toBeNull();
    expect(await getSessionInfo(t.db, theirs.token, now)).not.toBeNull();
  });
});

describe("child profile", () => {
  it("saves a name and a listed time zone, and refuses other zones", async () => {
    const { childId } = await family();
    expect(await updateChildProfile(t.db, childId, { displayName: "  Mimi ", timeZone: "America/Vancouver" })).toBe(true);
    expect(await updateChildProfile(t.db, childId, { displayName: "X", timeZone: "Europe/Paris" })).toBe(false);
    const [c] = await t.db.select().from(children).where(eq(children.id, childId));
    expect(c).toMatchObject({ displayName: "Mimi", timeZone: "America/Vancouver" });
  });
});

describe("export", () => {
  it("includes the family's data, never secrets or another family's data", async () => {
    const { parentId, childId } = await family();
    const other = await insertFamily(t.db, "other@example.com");
    await fillHistory(childId);
    await fillHistory(other.childId);
    await createSession(t.db, parentId, now);

    const data = await exportFamilyData(t.db, parentId, now);
    expect(data.exportedAt).toBe(now.toISOString());
    expect(data.parent?.email).toBe("p@example.com");
    expect(data.children).toHaveLength(1);
    const kid = data.children[0];
    expect(kid.profile).toMatchObject({ id: childId, displayName: "Maya", testQuestionCount: 5 });
    expect(kid.answers).toHaveLength(words.length + 1);
    expect(kid.itemProgress.length).toBeGreaterThan(0);
    expect(kid.favourites).toHaveLength(1);
    expect(kid.weeklyTests).toHaveLength(1);
    expect(kid.testAttempts).toHaveLength(1);

    const text = JSON.stringify(data);
    for (const secret of ["passwordHash", "password_hash", "pinHash", "scrypt$", "failedLogins", "authSessions"]) {
      expect(text).not.toContain(secret);
    }
    expect(text).not.toContain(other.childId);
    expect(text).not.toContain("other@example.com");
  });

  it("writes CSV that spreadsheets can't run as formulas", async () => {
    const { childId } = await family();
    await fillHistory(childId);
    const csv = await answersCsv(t.db, childId);
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toBe('"date","time_utc","topic","exercise","question","expected","answer","correct","mistake"');
    expect(lines).toHaveLength(words.length + 2);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(toCsv(["a"], [["-1"], ["+x"], ["@y"], ["plain, \"quoted\""], [null]])).toBe(
      `"a"\r\n"'-1"\r\n"'+x"\r\n"'@y"\r\n"plain, ""quoted"""\r\n""\r\n`,
    );
  });
});

describe("reset and delete", () => {
  it("reset clears one child's history and keeps the account and settings", async () => {
    const { parentId, childId } = await family();
    const other = await insertFamily(t.db, "other@example.com");
    await fillHistory(childId);
    await fillHistory(other.childId);
    const { token } = await createSession(t.db, parentId, now);

    await resetLearningHistory(t.db, childId);
    for (const table of [attempts, itemProgress, favourites, weeklyTests, testAttempts]) {
      expect(await rows(table, childId)).toBe(0);
      expect(await rows(table, other.childId)).toBeGreaterThan(0);
    }
    const [c] = await t.db.select().from(children).where(eq(children.id, childId));
    expect(c).toMatchObject({ displayName: "Maya", testQuestionCount: 5 });
    expect(await getSessionInfo(t.db, token, now)).not.toBeNull();
  });

  it("delete removes the parent, child, sessions and every row, and reopens setup", async () => {
    const { parentId, childId } = await family();
    const other = await insertFamily(t.db, "other@example.com");
    await fillHistory(childId);
    await fillHistory(other.childId);
    const { token } = await createSession(t.db, parentId, now);

    await deleteFamily(t.db, parentId);
    expect(await getSessionInfo(t.db, token, now)).toBeNull();
    expect(await t.db.select().from(parents).where(eq(parents.id, parentId))).toHaveLength(0);
    expect(await t.db.select().from(children).where(eq(children.id, childId))).toHaveLength(0);
    for (const table of [attempts, itemProgress, favourites, weeklyTests, testAttempts]) {
      expect(await rows(table, childId)).toBe(0);
      expect(await rows(table, other.childId)).toBeGreaterThan(0);
    }
    const [{ n }] = await t.db.select({ n: count() }).from(authSessions).where(eq(authSessions.parentId, parentId));
    expect(n).toBe(0);
  });
});

describe("settings form validation", () => {
  it("checks names, PINs, passwords and the typed confirmation word", () => {
    expect(childProfileSchema.safeParse({ childName: "  ", timeZone: TZ }).success).toBe(false);
    expect(changePinSchema.safeParse({ password: "p", pin: "12", confirmPin: "12" }).success).toBe(false);
    expect(changePinSchema.safeParse({ password: "p", pin: "1234", confirmPin: "1235" }).success).toBe(false);
    expect(changePinSchema.safeParse({ password: "p", pin: "1234", confirmPin: "1234" }).success).toBe(true);
    expect(changePasswordSchema.safeParse({ current: "c", password: "short", confirm: "short" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ current: "same password", password: "same password", confirm: "same password" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ current: "c", password: "long enough 1", confirm: "long enough 1" }).success).toBe(true);
    expect(dangerSchema("DELETE").safeParse({ password: "p", confirmWord: " delete " }).success).toBe(true);
    expect(dangerSchema("DELETE").safeParse({ password: "p", confirmWord: "RESET" }).success).toBe(false);
    expect(dangerSchema("RESET").safeParse({ password: "", confirmWord: "RESET" }).success).toBe(false);
  });
});

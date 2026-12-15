import { asc, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/connect";
import { attempts, children, favourites, itemProgress, parents, testAttempts, weeklyTests } from "@/lib/db/schema";

/**
 * Parent-only family data: profile settings, export, reset and deletion.
 * Callers pass IDs from the session (lib/auth/dal.ts), never from the request.
 */

/** Time zones offered in settings (Canada, west to east). */
export const TIME_ZONES = [
  { id: "America/Vancouver", label: "Pacific (Vancouver)" },
  { id: "America/Edmonton", label: "Mountain (Edmonton, Calgary)" },
  { id: "America/Regina", label: "Saskatchewan (Regina)" },
  { id: "America/Winnipeg", label: "Central (Winnipeg)" },
  { id: "America/Toronto", label: "Eastern (Toronto, Ottawa)" },
  { id: "America/Halifax", label: "Atlantic (Halifax)" },
  { id: "America/St_Johns", label: "Newfoundland (St. John's)" },
] as const;

export function isAllowedTimeZone(tz: string): boolean {
  return TIME_ZONES.some((z) => z.id === tz);
}

export async function updateChildProfile(
  db: Db,
  childId: string,
  input: { displayName: string; timeZone: string },
): Promise<boolean> {
  if (!isAllowedTimeZone(input.timeZone)) return false;
  await db
    .update(children)
    .set({ displayName: input.displayName.trim(), timeZone: input.timeZone })
    .where(eq(children.id, childId));
  return true;
}

/**
 * Everything stored about the family, for the parent's download. Password and PIN
 * hashes, lockout counters and sign-in sessions are left out (they are not "data
 * about us" and would only help someone guess the password).
 */
export async function exportFamilyData(db: Db, parentId: string, now = new Date()) {
  const [parent] = await db
    .select({ email: parents.email, createdAt: parents.createdAt })
    .from(parents)
    .where(eq(parents.id, parentId));
  const kids = await db.select().from(children).where(eq(children.parentId, parentId)).orderBy(asc(children.createdAt));
  const childData = [];
  for (const c of kids) {
    const [answers, progress, favs, tests, tries] = await Promise.all([
      db.select().from(attempts).where(eq(attempts.childId, c.id)).orderBy(asc(attempts.createdAt), asc(attempts.id)),
      db.select().from(itemProgress).where(eq(itemProgress.childId, c.id)).orderBy(asc(itemProgress.itemKey)),
      db.select().from(favourites).where(eq(favourites.childId, c.id)).orderBy(asc(favourites.createdAt)),
      db.select().from(weeklyTests).where(eq(weeklyTests.childId, c.id)).orderBy(asc(weeklyTests.createdAt)),
      db.select().from(testAttempts).where(eq(testAttempts.childId, c.id)).orderBy(asc(testAttempts.startedAt)),
    ]);
    childData.push({
      profile: {
        id: c.id,
        displayName: c.displayName,
        timeZone: c.timeZone,
        testQuestionCount: c.testQuestionCount,
        speechRecognition: c.speechRecognition,
        createdAt: c.createdAt,
      },
      answers,
      itemProgress: progress,
      favourites: favs,
      weeklyTests: tests,
      testAttempts: tries,
    });
  }
  return {
    app: "Allons-y !",
    format: 1,
    exportedAt: now.toISOString(),
    parent: parent ?? null,
    children: childData,
  };
}

/** One CSV cell: quoted, and text that a spreadsheet would run as a formula is made plain text. */
function csvCell(value: unknown): string {
  let s = value instanceof Date ? value.toISOString() : value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** Every answer the child gave, one row each, for opening in a spreadsheet. */
export async function answersCsv(db: Db, childId: string): Promise<string> {
  const rows = await db
    .select()
    .from(attempts)
    .where(eq(attempts.childId, childId))
    .orderBy(asc(attempts.createdAt), asc(attempts.id));
  return toCsv(
    ["date", "time_utc", "topic", "exercise", "question", "expected", "answer", "correct", "mistake"],
    rows.map((r) => [
      r.localDate,
      r.createdAt,
      r.topicId,
      r.exerciseType,
      r.prompt,
      r.expected,
      r.givenAnswer,
      r.correct ? "yes" : "no",
      r.errorKind ?? "",
    ]),
  );
}

/** Clears the child's learning history; the account, child profile and settings stay. */
export async function resetLearningHistory(db: Db, childId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(testAttempts).where(eq(testAttempts.childId, childId));
    await tx.delete(weeklyTests).where(eq(weeklyTests.childId, childId));
    await tx.delete(attempts).where(eq(attempts.childId, childId));
    await tx.delete(itemProgress).where(eq(itemProgress.childId, childId));
    await tx.delete(favourites).where(eq(favourites.childId, childId));
  });
}

/** Deletes the parent account; every child, session and answer goes with it (cascade). */
export async function deleteFamily(db: Db, parentId: string): Promise<void> {
  await db.delete(parents).where(eq(parents.id, parentId));
}

import { and, desc, eq, gte, like, lte, ne, notLike, sql } from "drizzle-orm";
import { getItem, SECTIONS, TOPICS, topicItems } from "@/content";
import type { Db } from "@/lib/db/connect";
import { attempts, children, favourites, itemProgress } from "@/lib/db/schema";
import type { CheckResult } from "./answers";
import { lastNDates, localDate } from "./dates";
import { exerciseFromId, gradeAnswer } from "./exercises";
import { MASTERED_BOX, nextBox } from "./leitner";

/**
 * Saving answers and reading progress. Every function takes the childId from
 * the caller, which must get it from the session (lib/auth/dal.ts).
 */

/** Attempts that are written answers or flashcards (not speaking self-ratings). */
export const WRITTEN = ne(attempts.exerciseType, "speak");

export interface Learner {
  childId: string;
  timeZone: string;
}

async function saveAttempt(
  db: Db,
  learner: Learner,
  row: {
    itemKey: string;
    topicId: string;
    exerciseType: string;
    prompt: string;
    expected: string;
    givenAnswer: string;
    correct: boolean;
    errorKind: string | null;
  },
  now: Date,
  { updateProgress = true }: { updateProgress?: boolean } = {},
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(attempts).values({
      childId: learner.childId,
      ...row,
      localDate: localDate(now, learner.timeZone),
      createdAt: now,
    });
    if (!updateProgress) return;
    const [existing] = await tx
      .select()
      .from(itemProgress)
      .where(and(eq(itemProgress.childId, learner.childId), eq(itemProgress.itemKey, row.itemKey)));
    // A right answer before the item is due again doesn't move it up a box
    // (otherwise repeating a topic in one evening would "master" everything).
    const earlyRepeat = row.correct && existing && existing.dueAt > now;
    const { box, dueAt } = earlyRepeat
      ? { box: existing.box, dueAt: existing.dueAt }
      : nextBox(existing?.box ?? null, row.correct, now);
    await tx
      .insert(itemProgress)
      .values({
        childId: learner.childId,
        itemKey: row.itemKey,
        topicId: row.topicId,
        box,
        timesSeen: 1,
        timesCorrect: row.correct ? 1 : 0,
        lastSeenAt: now,
        dueAt,
      })
      .onConflictDoUpdate({
        target: [itemProgress.childId, itemProgress.itemKey],
        set: {
          box,
          dueAt,
          lastSeenAt: now,
          timesSeen: sql`${itemProgress.timesSeen} + 1`,
          timesCorrect: sql`${itemProgress.timesCorrect} + ${row.correct ? 1 : 0}`,
        },
      });
  });
}

export type AnswerOutcome = CheckResult & { exerciseId: string; explain?: string };

/** Checks a typed answer on the server and saves it. Returns null for an unknown exercise. */
export async function submitAnswer(
  db: Db,
  learner: Learner,
  exerciseId: string,
  given: string,
  now = new Date(),
): Promise<AnswerOutcome | null> {
  const key = exerciseFromId(exerciseId);
  if (!key) return null;
  const answer = given.slice(0, 300);
  const result = gradeAnswer(key, answer);
  if (result.errorKind === "empty") return { ...result, exerciseId };
  const ex = key.exercise;
  await saveAttempt(
    db,
    learner,
    {
      itemKey: ex.itemKey,
      topicId: ex.topicId,
      exerciseType: ex.type,
      prompt: ex.type === "listen" ? `Listen: ${ex.audio}` : ex.prompt,
      expected: key.accepted[0],
      givenAnswer: answer,
      correct: result.correct,
      errorKind: result.errorKind,
    },
    now,
  );
  return { ...result, exerciseId, explain: key.explain };
}

/** Flashcard self-check: "I knew it" / "Still learning". */
export async function recordFlashcard(db: Db, learner: Learner, itemKey: string, knewIt: boolean, now = new Date()): Promise<boolean> {
  const item = getItem(itemKey);
  if (!item) return false;
  await saveAttempt(
    db,
    learner,
    {
      itemKey,
      topicId: item.topicId,
      exerciseType: "flashcard",
      prompt: item.item.fr,
      expected: item.item.en,
      givenAnswer: knewIt ? "knew it" : "still learning",
      correct: knewIt,
      errorKind: knewIt ? null : "self-marked",
    },
    now,
  );
  return true;
}

/**
 * Speaking practice: saves the child's own rating ("sounded right" / "practise
 * again") and, if speech recognition was used, only how many words it heard.
 * No recording and no transcript is saved. Speaking doesn't move Leitner boxes
 * (those track written answers).
 */
export async function recordSpeaking(
  db: Db,
  learner: Learner,
  itemKey: string,
  result: { soundedRight: boolean; matched?: number; total?: number },
  now = new Date(),
): Promise<boolean> {
  const item = getItem(itemKey);
  if (!item || (item.kind !== "vocab" && item.kind !== "sentence")) return false;
  // Word counts only count if the parent turned word checking on.
  const checked =
    result.matched !== undefined &&
    result.total !== undefined &&
    result.total > 0 &&
    result.matched <= result.total &&
    (await getSpeechRecognition(db, learner.childId));
  await saveAttempt(
    db,
    learner,
    {
      itemKey,
      topicId: item.topicId,
      exerciseType: "speak",
      prompt: item.item.fr,
      expected: item.item.fr,
      givenAnswer: `${result.soundedRight ? "sounded right" : "needs more practice"}${checked ? ` (heard ${result.matched} of ${result.total} words)` : ""}`,
      correct: result.soundedRight,
      errorKind: result.soundedRight ? null : "self-marked",
    },
    now,
    { updateProgress: false },
  );
  return true;
}

/**
 * Weak spots: items most often missed in written practice over the last 14
 * days (not speaking self-ratings, not reading questions, which need their text).
 */
export async function getWeakItemKeys(db: Db, learner: Learner, now = new Date(), limit = 10): Promise<string[]> {
  const since = lastNDates(localDate(now, learner.timeZone), 14)[0];
  const rows = await db
    .select({ itemKey: attempts.itemKey, misses: sql<number>`count(*)::int` })
    .from(attempts)
    .where(
      and(
        eq(attempts.childId, learner.childId),
        eq(attempts.correct, false),
        gte(attempts.localDate, since),
        ne(attempts.exerciseType, "speak"),
        notLike(attempts.itemKey, "reading:%"),
      ),
    )
    .groupBy(attempts.itemKey)
    .orderBy(desc(sql`count(*)`), attempts.itemKey)
    .limit(limit);
  return rows.map((r) => r.itemKey).filter((k) => getItem(k));
}

/** Speaking activity for the parent dashboard. */
export async function speakingStats(db: Db, learner: Learner, now = new Date()) {
  const since = lastNDates(localDate(now, learner.timeZone), 7)[0];
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      week: sql<number>`coalesce(sum(case when ${attempts.localDate} >= ${since} then 1 else 0 end), 0)::int`,
      right: sql<number>`coalesce(sum(case when ${attempts.correct} then 1 else 0 end), 0)::int`,
    })
    .from(attempts)
    .where(and(eq(attempts.childId, learner.childId), eq(attempts.exerciseType, "speak")));
  return { total: row?.total ?? 0, lastWeek: row?.week ?? 0, soundedRight: row?.right ?? 0 };
}

export async function getSpeechRecognition(db: Db, childId: string): Promise<boolean> {
  const [row] = await db.select({ on: children.speechRecognition }).from(children).where(eq(children.id, childId));
  return row?.on ?? false;
}

export async function setSpeechRecognition(db: Db, childId: string, on: boolean): Promise<void> {
  await db.update(children).set({ speechRecognition: on }).where(eq(children.id, childId));
}

export async function toggleFavourite(db: Db, childId: string, itemKey: string): Promise<boolean> {
  if (!getItem(itemKey)) return false;
  const deleted = await db
    .delete(favourites)
    .where(and(eq(favourites.childId, childId), eq(favourites.itemKey, itemKey)))
    .returning({ k: favourites.itemKey });
  if (deleted.length > 0) return false;
  await db.insert(favourites).values({ childId, itemKey }).onConflictDoNothing();
  return true;
}

export async function getFavourites(db: Db, childId: string): Promise<Set<string>> {
  const rows = await db.select({ k: favourites.itemKey }).from(favourites).where(eq(favourites.childId, childId));
  return new Set(rows.map((r) => r.k));
}

export async function getProgressRows(db: Db, childId: string) {
  return db.select().from(itemProgress).where(eq(itemProgress.childId, childId));
}

export async function countDue(db: Db, childId: string, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(itemProgress)
    // Reading questions are reviewed on their passage page, not in "Review".
    .where(and(eq(itemProgress.childId, childId), lte(itemProgress.dueAt, now), notLike(itemProgress.itemKey, "reading:%")));
  return row?.n ?? 0;
}

export interface TopicStats {
  topicId: string;
  name: string;
  emoji: string;
  totalItems: number;
  itemsSeen: number;
  mastered: number;
  attempts: number;
  correct: number;
}

export interface Overview {
  totalAttempts: number;
  totalCorrect: number;
  activeDays: number;
  itemsSeen: number;
  mastered: number;
  due: number;
  last7: { date: string; attempts: number; correct: number }[];
  topics: TopicStats[];
  needsRevision: { itemKey: string; fr: string; en: string; misses: number }[];
  recent: {
    createdAt: Date;
    exerciseType: string;
    prompt: string;
    expected: string;
    givenAnswer: string;
    correct: boolean;
    errorKind: string | null;
  }[];
}

export async function getOverview(db: Db, learner: Learner, now = new Date()): Promise<Overview> {
  const { childId } = learner;
  const today = localDate(now, learner.timeZone);
  const days = lastNDates(today, 7);
  const twoWeeks = lastNDates(today, 14)[0];

  const [totals] = await db
    .select({
      total: sql<number>`count(*)::int`,
      correct: sql<number>`coalesce(sum(case when ${attempts.correct} then 1 else 0 end), 0)::int`,
      days: sql<number>`count(distinct ${attempts.localDate})::int`,
    })
    .from(attempts)
    // Written answers and flashcards only: speaking self-ratings are shown separately.
    .where(and(eq(attempts.childId, childId), WRITTEN));

  const daily = await db
    .select({
      date: attempts.localDate,
      n: sql<number>`count(*)::int`,
      correct: sql<number>`coalesce(sum(case when ${attempts.correct} then 1 else 0 end), 0)::int`,
    })
    .from(attempts)
    .where(and(eq(attempts.childId, childId), gte(attempts.localDate, days[0]), WRITTEN))
    .groupBy(attempts.localDate);
  const dailyMap = new Map(daily.map((d) => [d.date, d]));

  const byTopicAttempts = await db
    .select({
      topicId: attempts.topicId,
      n: sql<number>`count(*)::int`,
      correct: sql<number>`coalesce(sum(case when ${attempts.correct} then 1 else 0 end), 0)::int`,
    })
    .from(attempts)
    .where(and(eq(attempts.childId, childId), WRITTEN))
    .groupBy(attempts.topicId);
  const topicAttemptMap = new Map(byTopicAttempts.map((t) => [t.topicId, t]));

  const progress = await getProgressRows(db, childId);

  const misses = await db
    .select({ itemKey: attempts.itemKey, misses: sql<number>`count(*)::int` })
    .from(attempts)
    .where(and(eq(attempts.childId, childId), eq(attempts.correct, false), gte(attempts.localDate, twoWeeks), WRITTEN))
    .groupBy(attempts.itemKey)
    .orderBy(desc(sql`count(*)`), attempts.itemKey)
    .limit(8);

  const recent = await db
    .select({
      createdAt: attempts.createdAt,
      exerciseType: attempts.exerciseType,
      prompt: attempts.prompt,
      expected: attempts.expected,
      givenAnswer: attempts.givenAnswer,
      correct: attempts.correct,
      errorKind: attempts.errorKind,
    })
    .from(attempts)
    .where(eq(attempts.childId, childId))
    .orderBy(desc(attempts.createdAt))
    .limit(15);

  const topics: TopicStats[] = [...TOPICS, ...SECTIONS].map((t) => {
    const rows = progress.filter((p) => p.topicId === t.id);
    const a = topicAttemptMap.get(t.id);
    return {
      topicId: t.id,
      name: t.name,
      emoji: t.emoji,
      totalItems: topicItems(t.id).length,
      itemsSeen: rows.length,
      mastered: rows.filter((p) => p.box >= MASTERED_BOX).length,
      attempts: a?.n ?? 0,
      correct: a?.correct ?? 0,
    };
  });

  return {
    totalAttempts: totals?.total ?? 0,
    totalCorrect: totals?.correct ?? 0,
    activeDays: totals?.days ?? 0,
    itemsSeen: progress.length,
    mastered: progress.filter((p) => p.box >= MASTERED_BOX).length,
    due: progress.filter((p) => p.dueAt <= now && !p.itemKey.startsWith("reading:")).length,
    last7: days.map((date) => ({ date, attempts: dailyMap.get(date)?.n ?? 0, correct: dailyMap.get(date)?.correct ?? 0 })),
    topics,
    needsRevision: misses.flatMap((m) => {
      const item = getItem(m.itemKey);
      return item ? [{ itemKey: m.itemKey, fr: item.item.fr, en: item.item.en, misses: m.misses }] : [];
    }),
    recent,
  };
}

/** For each item whose key starts with `prefix` (e.g. "grammar:"): was the latest answer right? */
export async function getLastAnswers(db: Db, childId: string, prefix: "grammar:" | "reading:"): Promise<Map<string, boolean>> {
  const rows = await db
    .selectDistinctOn([attempts.itemKey], { itemKey: attempts.itemKey, correct: attempts.correct })
    .from(attempts)
    .where(and(eq(attempts.childId, childId), like(attempts.itemKey, `${prefix}%`)))
    .orderBy(attempts.itemKey, desc(attempts.createdAt), desc(attempts.id));
  return new Map(rows.map((r) => [r.itemKey, r.correct]));
}

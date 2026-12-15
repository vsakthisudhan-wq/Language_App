import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, sql } from "drizzle-orm";
import { getItem, getReading, type ContentItem } from "@/content";
import type { Db } from "@/lib/db/connect";
import { attempts, children, itemProgress, testAttempts, weeklyTests } from "@/lib/db/schema";
import { normalizeAnswer } from "./answers";
import { addDays, localDate, weekStartOf } from "./dates";
import { buildExercise, gradeAnswer, seededShuffle, typeFor, type Exercise, type ExerciseType } from "./exercises";
import type { Learner } from "./progress";
import type { TestAnswer, TestCategory, TestQuestion } from "./weekly-types";

export type { TestAnswer, TestCategory, TestQuestion };

/**
 * Weekly tests. A test is made only from items the child practised in that
 * week (Monday-Sunday, child's local dates), saved once with its answer keys,
 * and graded on the server from that saved copy.
 */

export const MIN_TEST_ITEMS = 5;
export const TEST_COUNT_MIN = 5;
export const TEST_COUNT_MAX = 40;

export const CATEGORIES: { id: TestCategory; name: string; emoji: string }[] = [
  { id: "vocabulary", name: "Vocabulary", emoji: "📚" },
  { id: "listening", name: "Listening", emoji: "👂" },
  { id: "sentences", name: "Sentences", emoji: "💬" },
  { id: "verbs", name: "Verbs", emoji: "🔤" },
  { id: "grammar", name: "Grammar", emoji: "🧩" },
  { id: "reading", name: "Reading", emoji: "📖" },
];

export function categoryOf(item: ContentItem, type: ExerciseType): TestCategory {
  if (item.kind === "vocab") return type === "listen" ? "listening" : "vocabulary";
  if (item.kind === "sentence") return "sentences";
  if (item.kind === "verb") return "verbs";
  return item.topicId === "reading" ? "reading" : "grammar";
}

/** Items practised between two local dates (inclusive), with how often each was missed. */
export async function practisedItems(
  db: Db,
  childId: string,
  from: string,
  to: string,
): Promise<{ itemKey: string; misses: number }[]> {
  return db
    .select({
      itemKey: attempts.itemKey,
      misses: sql<number>`coalesce(sum(case when ${attempts.correct} then 0 else 1 end), 0)::int`,
    })
    .from(attempts)
    // Tests are written, so speaking self-ratings don't count as practice here.
    .where(and(eq(attempts.childId, childId), gte(attempts.localDate, from), lte(attempts.localDate, to), ne(attempts.exerciseType, "speak")))
    .groupBy(attempts.itemKey)
    .orderBy(attempts.itemKey);
}

/**
 * Picks up to `count` questions: items missed this week come first in each
 * category, and categories take turns so a test mixes skills. Deterministic for a seed.
 */
export function buildTestQuestions(
  items: { itemKey: string; misses: number }[],
  count: number,
  seed: string,
): TestQuestion[] {
  const byCategory = new Map<TestCategory, { item: ContentItem; type: ExerciseType; misses: number }[]>();
  for (const { itemKey, misses } of items) {
    const item = getItem(itemKey);
    if (!item) continue; // content removed since it was practised
    const type = typeFor(item, seed);
    const category = categoryOf(item, type);
    byCategory.set(category, [...(byCategory.get(category) ?? []), { item, type, misses }]);
  }
  // Seeded category order, so a short test doesn't always leave out the same skill.
  const queues = seededShuffle(CATEGORIES, `${seed}:categories`).flatMap(({ id }) => {
    const list = byCategory.get(id) ?? [];
    const missed = seededShuffle(list.filter((x) => x.misses > 0), `${seed}:${id}:missed`);
    const rest = seededShuffle(list.filter((x) => x.misses === 0), `${seed}:${id}`);
    return list.length ? [[...missed, ...rest]] : [];
  });

  const picked: { item: ContentItem; type: ExerciseType }[] = [];
  while (picked.length < count && queues.some((q) => q.length > 0)) {
    for (const q of queues) {
      const next = q.shift();
      if (next && picked.length < count) picked.push(next);
    }
  }

  return picked.flatMap(({ item, type }) => {
    const key = buildExercise(type, item.key);
    if (!key) return [];
    const question: TestQuestion = { ...key, category: categoryOf(item, type) };
    if (item.kind === "quiz" && item.topicId === "reading") {
      const passage = getReading(item.item.sourceId);
      if (passage) question.passage = { title: passage.titleFr, text: passage.lines.map((l) => l.fr).join(" ") };
    }
    return [question];
  });
}

/**
 * What the child's browser gets for a question during a test: only what is shown.
 * No answers or explanations, and no item IDs either (some IDs spell the French word).
 * Listening questions must send their French text for the browser's voice.
 */
export type PublicQuestion = Pick<Exercise, "type" | "instruction" | "prompt" | "hint" | "audio" | "tiles" | "choices" | "lang"> & {
  category: TestCategory;
  passage?: { title: string; text: string };
};

export function publicQuestions(questions: TestQuestion[]): PublicQuestion[] {
  return questions.map(({ exercise: e, category, passage }) => {
    const q: PublicQuestion = { type: e.type, instruction: e.instruction, prompt: e.prompt, category };
    if (e.hint !== undefined && e.type !== "listen") q.hint = e.hint; // the listening hint gives the meaning
    if (e.audio !== undefined) q.audio = e.audio;
    if (e.tiles) q.tiles = e.tiles;
    if (e.choices) q.choices = e.choices;
    if (e.lang) q.lang = e.lang;
    if (passage) q.passage = passage;
    return q;
  });
}

/** Credit: 1 right, 0.5 for an accent-only or article mistake, 0 otherwise or unanswered. */
export function gradeTest(questions: TestQuestion[], given: string[]): { answers: TestAnswer[]; scoreHalves: number } {
  const answers = questions.map((q, i): TestAnswer => {
    const answer = (given[i] ?? "").slice(0, 300);
    if (!normalizeAnswer(answer)) return { given: "", credit: 0, errorKind: "unanswered", expected: q.accepted[0] };
    const r = gradeAnswer(q, answer);
    const credit = r.correct ? 1 : r.errorKind === "accent" || r.errorKind === "article" ? 0.5 : 0;
    return { given: answer, credit, errorKind: r.errorKind, expected: r.expected };
  });
  return { answers, scoreHalves: answers.reduce((n, a) => n + a.credit * 2, 0) };
}

/** The two weeks a test can be taken for: this week (so far) and last week. */
export function testableWeeks(now: Date, timeZone: string) {
  const today = localDate(now, timeZone);
  const current = weekStartOf(today);
  return [
    { weekStart: current, until: today, current: true },
    { weekStart: addDays(current, -7), until: addDays(current, -1), current: false },
  ];
}

export interface WeekStatus {
  weekStart: string;
  weekEnd: string;
  until: string;
  current: boolean;
  practised: number;
  /** An attempt that was started but not handed in (any version of that week's test). */
  openAttemptId: string | null;
  /** The test covering practice up to `until` was already handed in (starting again = a retry). */
  handedIn: boolean;
}

export async function weekStatuses(db: Db, learner: Learner, now = new Date()): Promise<WeekStatus[]> {
  return Promise.all(
    testableWeeks(now, learner.timeZone).map(async (w) => {
      const items = await practisedItems(db, learner.childId, w.weekStart, w.until);
      const [open] = await db
        .select({ id: testAttempts.id })
        .from(testAttempts)
        .innerJoin(weeklyTests, eq(weeklyTests.id, testAttempts.testId))
        .where(
          and(
            eq(testAttempts.childId, learner.childId),
            eq(weeklyTests.weekStart, w.weekStart),
            isNull(testAttempts.submittedAt),
          ),
        )
        .orderBy(desc(testAttempts.startedAt))
        .limit(1);
      const [done] = await db
        .select({ id: testAttempts.id })
        .from(testAttempts)
        .innerJoin(weeklyTests, eq(weeklyTests.id, testAttempts.testId))
        .where(
          and(
            eq(testAttempts.childId, learner.childId),
            eq(weeklyTests.weekStart, w.weekStart),
            eq(weeklyTests.coveredUntil, w.until),
            isNotNull(testAttempts.submittedAt),
          ),
        )
        .limit(1);
      return {
        ...w,
        weekEnd: addDays(w.weekStart, 6),
        practised: items.filter((i) => getItem(i.itemKey)).length,
        openAttemptId: open?.id ?? null,
        handedIn: Boolean(done),
      };
    }),
  );
}

async function openOrNewAttempt(db: Db, childId: string, testId: string, maxScore: number): Promise<string> {
  // Two rounds: if another request opened a try and handed it in between our insert and
  // our read, the second round simply opens a new one.
  for (let round = 0; round < 2; round++) {
    const id = await findOrInsertOpenAttempt(db, childId, testId, maxScore);
    if (id) return id;
  }
  throw new Error("Could not open a test attempt");
}

async function findOrInsertOpenAttempt(db: Db, childId: string, testId: string, maxScore: number): Promise<string | null> {
  const [open] = await db
    .select({ id: testAttempts.id })
    .from(testAttempts)
    .where(and(eq(testAttempts.testId, testId), eq(testAttempts.childId, childId), isNull(testAttempts.submittedAt)))
    .limit(1);
  if (open) return open.id;
  const [row] = await db
    .insert(testAttempts)
    .values({ testId, childId, maxScore })
    .onConflictDoNothing()
    .returning({ id: testAttempts.id });
  if (row) return row.id;
  // Another request opened one at the same moment: use it.
  const [other] = await db
    .select({ id: testAttempts.id })
    .from(testAttempts)
    .where(and(eq(testAttempts.testId, testId), eq(testAttempts.childId, childId), isNull(testAttempts.submittedAt)))
    .limit(1);
  return other?.id ?? null;
}

export type StartResult = { attemptId: string } | { error: "bad-week" | "not-enough" };

/**
 * Starts (or continues) the test for a week. The test covers practice up to
 * today (this week) or Sunday (last week); a later start this week, after more
 * practice, makes a new saved version instead of changing the old one.
 */
export async function startTest(db: Db, learner: Learner, weekStart: string, now = new Date()): Promise<StartResult> {
  const week = testableWeeks(now, learner.timeZone).find((w) => w.weekStart === weekStart);
  if (!week) return { error: "bad-week" };

  // An unfinished try (even of an earlier version of this week's test) is continued first.
  const [open] = await db
    .select({ id: testAttempts.id })
    .from(testAttempts)
    .innerJoin(weeklyTests, eq(weeklyTests.id, testAttempts.testId))
    .where(and(eq(testAttempts.childId, learner.childId), eq(weeklyTests.weekStart, week.weekStart), isNull(testAttempts.submittedAt)))
    .orderBy(desc(testAttempts.startedAt))
    .limit(1);
  if (open) return { attemptId: open.id };

  const where = and(
    eq(weeklyTests.childId, learner.childId),
    eq(weeklyTests.weekStart, week.weekStart),
    eq(weeklyTests.coveredUntil, week.until),
  );
  let [test] = await db.select({ id: weeklyTests.id, questions: weeklyTests.questions }).from(weeklyTests).where(where);
  if (!test) {
    const items = await practisedItems(db, learner.childId, week.weekStart, week.until);
    const [child] = await db
      .select({ count: children.testQuestionCount })
      .from(children)
      .where(eq(children.id, learner.childId));
    const questions = buildTestQuestions(items, child?.count ?? 20, `${learner.childId}:${week.weekStart}:${week.until}`);
    if (questions.length < MIN_TEST_ITEMS) return { error: "not-enough" };
    await db
      .insert(weeklyTests)
      .values({ childId: learner.childId, weekStart: week.weekStart, coveredUntil: week.until, questions })
      .onConflictDoNothing();
    [test] = await db.select({ id: weeklyTests.id, questions: weeklyTests.questions }).from(weeklyTests).where(where);
  }
  return { attemptId: await openOrNewAttempt(db, learner.childId, test.id, test.questions.length) };
}

/** A new try at a saved test (same questions). Null if the test isn't this child's. */
export async function retryTest(db: Db, learner: Learner, testId: string): Promise<string | null> {
  const [test] = await db
    .select({ id: weeklyTests.id, questions: weeklyTests.questions })
    .from(weeklyTests)
    .where(and(eq(weeklyTests.id, testId), eq(weeklyTests.childId, learner.childId)));
  if (!test) return null;
  return openOrNewAttempt(db, learner.childId, test.id, test.questions.length);
}

export async function getAttempt(db: Db, childId: string, attemptId: string) {
  const [row] = await db
    .select({ attempt: testAttempts, test: weeklyTests })
    .from(testAttempts)
    .innerJoin(weeklyTests, eq(weeklyTests.id, testAttempts.testId))
    .where(and(eq(testAttempts.id, attemptId), eq(testAttempts.childId, childId)));
  return row ?? null;
}

export type SubmitResult = "ok" | "already" | "not-found";

/**
 * Grades and saves an attempt once. A second submission (double click, another
 * tab) changes nothing. Missed items go back to box 1 so they show up in Review.
 */
export async function submitTest(
  db: Db,
  learner: Learner,
  attemptId: string,
  given: string[],
  now = new Date(),
): Promise<SubmitResult> {
  const row = await getAttempt(db, learner.childId, attemptId);
  if (!row) return "not-found";
  if (row.attempt.submittedAt) return "already";
  const { answers, scoreHalves } = gradeTest(row.test.questions, given);

  return db.transaction(async (tx) => {
    const saved = await tx
      .update(testAttempts)
      .set({ submittedAt: now, scoreHalves, answers })
      .where(and(eq(testAttempts.id, attemptId), eq(testAttempts.childId, learner.childId), isNull(testAttempts.submittedAt)))
      .returning({ id: testAttempts.id });
    if (saved.length === 0) return "already";

    const missed = row.test.questions
      .filter((q, i) => answers[i].credit < 1 && q.category !== "reading")
      .map((q) => q.exercise.itemKey);
    if (missed.length > 0) {
      await tx
        .update(itemProgress)
        .set({ box: 1, dueAt: now })
        .where(and(eq(itemProgress.childId, learner.childId), inArray(itemProgress.itemKey, missed)));
    }
    return "ok";
  });
}

export interface CategoryScore {
  category: TestCategory;
  questions: number;
  credit: number;
}

export function categoryScores(questions: TestQuestion[], answers: TestAnswer[]): CategoryScore[] {
  return CATEGORIES.flatMap(({ id }) => {
    const idx = questions.flatMap((q, i) => (q.category === id ? [i] : []));
    if (idx.length === 0) return [];
    return [{ category: id, questions: idx.length, credit: idx.reduce((n, i) => n + (answers[i]?.credit ?? 0), 0) }];
  });
}

export interface HistoryRow {
  attemptId: string;
  testId: string;
  weekStart: string;
  coveredUntil: string;
  submittedAt: Date;
  scoreHalves: number;
  maxScore: number;
}

/** Every handed-in attempt, oldest first. Nothing is ever overwritten by a retry. */
export async function testHistory(db: Db, childId: string): Promise<HistoryRow[]> {
  const rows = await db
    .select({
      attemptId: testAttempts.id,
      testId: testAttempts.testId,
      weekStart: weeklyTests.weekStart,
      coveredUntil: weeklyTests.coveredUntil,
      submittedAt: testAttempts.submittedAt,
      scoreHalves: testAttempts.scoreHalves,
      maxScore: testAttempts.maxScore,
    })
    .from(testAttempts)
    .innerJoin(weeklyTests, eq(weeklyTests.id, testAttempts.testId))
    .where(and(eq(testAttempts.childId, childId), isNotNull(testAttempts.submittedAt), ne(testAttempts.maxScore, 0)))
    .orderBy(asc(testAttempts.submittedAt));
  return rows.map((r) => ({ ...r, submittedAt: r.submittedAt!, scoreHalves: r.scoreHalves ?? 0 }));
}

/**
 * Per week, oldest first: the first try (the honest score: retries come after
 * seeing the corrections), the best and the latest.
 */
export function weeklyScores(
  history: HistoryRow[],
): { weekStart: string; first: number; best: number; latest: number; tries: number }[] {
  const byWeek = new Map<string, HistoryRow[]>();
  for (const h of history) byWeek.set(h.weekStart, [...(byWeek.get(h.weekStart) ?? []), h]);
  const pct = (h: HistoryRow) => Math.round((h.scoreHalves / 2 / h.maxScore) * 100);
  return [...byWeek.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, list]) => ({
      weekStart,
      first: pct(list[0]),
      best: Math.max(...list.map(pct)),
      latest: pct(list[list.length - 1]),
      tries: list.length,
    }));
}

/** Category totals over all handed-in attempts. */
export async function overallCategoryScores(db: Db, childId: string): Promise<CategoryScore[]> {
  const rows = await db
    .select({ questions: weeklyTests.questions, answers: testAttempts.answers })
    .from(testAttempts)
    .innerJoin(weeklyTests, eq(weeklyTests.id, testAttempts.testId))
    .where(and(eq(testAttempts.childId, childId), isNotNull(testAttempts.submittedAt)));
  const totals = new Map<TestCategory, CategoryScore>();
  for (const r of rows) {
    for (const c of categoryScores(r.questions, r.answers ?? [])) {
      const t = totals.get(c.category) ?? { category: c.category, questions: 0, credit: 0 };
      totals.set(c.category, { ...t, questions: t.questions + c.questions, credit: t.credit + c.credit });
    }
  }
  return CATEGORIES.flatMap(({ id }) => (totals.has(id) ? [totals.get(id)!] : []));
}

export async function setTestQuestionCount(db: Db, childId: string, count: number): Promise<void> {
  const n = Math.min(TEST_COUNT_MAX, Math.max(TEST_COUNT_MIN, Math.round(count)));
  await db.update(children).set({ testQuestionCount: n }).where(eq(children.id, childId));
}

export async function getTestQuestionCount(db: Db, childId: string): Promise<number> {
  const [row] = await db.select({ n: children.testQuestionCount }).from(children).where(eq(children.id, childId));
  return row?.n ?? 20;
}

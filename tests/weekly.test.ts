import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getItem, grammarKey, readingKey, verbKey, vocabKey, sentenceKey } from "@/content";
import { itemProgress, testAttempts, weeklyTests } from "@/lib/db/schema";
import { addDays, weekStartOf } from "@/lib/learning/dates";
import { recordFlashcard, submitAnswer } from "@/lib/learning/progress";
import {
  buildTestQuestions,
  categoryScores,
  getAttempt,
  gradeTest,
  overallCategoryScores,
  publicQuestions,
  retryTest,
  setTestQuestionCount,
  startTest,
  submitTest,
  testHistory,
  weeklyScores,
  weekStatuses,
} from "@/lib/learning/weekly";
import { insertFamily, testDb } from "./helpers/db";

const TZ = "America/Toronto";

describe("week dates", () => {
  it("starts weeks on Monday, across months and years", () => {
    expect(weekStartOf("2026-12-14")).toBe("2026-12-14"); // Monday
    expect(weekStartOf("2026-12-20")).toBe("2026-12-14"); // Sunday
    expect(weekStartOf("2026-12-13")).toBe("2026-12-07");
    expect(weekStartOf("2027-01-01")).toBe("2026-12-28");
    expect(addDays("2026-12-28", 6)).toBe("2027-01-03");
    expect(addDays("2026-03-02", -2)).toBe("2026-02-28");
  });
});

describe("building a test", () => {
  const items = [
    vocabKey("fa-mere"), vocabKey("fa-pere"), vocabKey("sc-ecole"), sentenceKey("co-s1"),
    verbKey("parler", 3), verbKey("etre", 0), grammarKey("articles", "1"), readingKey("lea", "2"),
  ].map((itemKey) => ({ itemKey, misses: 0 }));

  it("uses only the given (practised) items, once each, up to the count", () => {
    const qs = buildTestQuestions(items, 20, "seed");
    expect(qs).toHaveLength(items.length);
    expect(new Set(qs.map((q) => q.exercise.itemKey))).toEqual(new Set(items.map((i) => i.itemKey)));
    expect(buildTestQuestions(items, 5, "seed")).toHaveLength(5);
  });

  it("is repeatable for a seed and mixes categories", () => {
    const a = buildTestQuestions(items, 5, "seed");
    expect(buildTestQuestions(items, 5, "seed")).toEqual(a);
    expect(new Set(a.map((q) => q.category)).size).toBe(5);
  });

  it("asks missed items first within a category", () => {
    const vocab = [vocabKey("fa-mere"), vocabKey("fa-pere"), vocabKey("fa-soeur"), vocabKey("fa-frere")];
    for (let s = 0; s < 5; s++) {
      const qs = buildTestQuestions(vocab.map((k) => ({ itemKey: k, misses: k === vocabKey("fa-soeur") ? 2 : 0 })), 4, `s${s}`);
      const cat = qs.find((q) => q.exercise.itemKey === vocabKey("fa-soeur"))!.category;
      expect(qs.find((q) => q.category === cat)!.exercise.itemKey).toBe(vocabKey("fa-soeur"));
    }
  });

  it("includes the passage with reading questions and skips removed content", () => {
    const qs = buildTestQuestions([{ itemKey: readingKey("lea", "2"), misses: 0 }, { itemKey: "vocab:gone", misses: 1 }], 20, "s");
    expect(qs).toHaveLength(1);
    expect(qs[0].passage?.text).toContain("j'habite à Ottawa");
  });

  it("never sends answers, explanations or item IDs to the browser", () => {
    const qs = buildTestQuestions(items, 20, "seed");
    const pub = publicQuestions(qs);
    const allowed = ["type", "instruction", "prompt", "hint", "audio", "tiles", "choices", "lang", "category", "passage"];
    for (const p of pub) for (const k of Object.keys(p)) expect(allowed, k).toContain(k);
    const text = JSON.stringify(pub);
    for (const bad of ["accepted", "explain", "feminine", "itemKey", "vocab:", "verb:", "grammar:", "reading:", "sentence:"]) {
      expect(text, bad).not.toContain(bad);
    }
    // Typed answers never appear, except where the browser must speak them (listening).
    qs.forEach((q, i) => {
      if (q.exercise.type === "listen") expect(pub[i].hint).toBeUndefined();
      else if (q.exercise.type !== "order" && !q.exercise.choices) expect(JSON.stringify(pub[i]), q.exercise.id).not.toContain(q.accepted[0]);
    });
  });

  it("lets every skill appear in short tests across seeds", () => {
    const many = [vocabKey("fa-mere"), vocabKey("fa-pere"), sentenceKey("co-s1"), verbKey("parler", 3), grammarKey("articles", "1"), readingKey("lea", "2")];
    const seen = new Set<string>();
    for (let s = 0; s < 30; s++) for (const q of buildTestQuestions(many.map((itemKey) => ({ itemKey, misses: 0 })), 3, `k${s}`)) seen.add(q.category);
    expect(seen.has("reading")).toBe(true);
  });
});

describe("grading a test", () => {
  const qs = buildTestQuestions(
    [vocabKey("fa-mere"), grammarKey("articles", "1"), verbKey("parler", 3), vocabKey("sc-ecole")].map((itemKey) => ({ itemKey, misses: 0 })),
    10,
    "g",
  );
  const byKey = (k: string) => qs.findIndex((q) => q.exercise.itemKey === k);

  it("gives half a point for article slips, none for verb typos or wrong choices", () => {
    const one = (itemKey: string, type: "en-fr" | "letters" | "listen" | "conj" | "quiz") => {
      const q = buildTestQuestions([{ itemKey, misses: 0 }], 1, "x")[0];
      return { ...q, exercise: { ...q.exercise, type } };
    };
    const article = gradeTest([one(vocabKey("fa-pere"), "en-fr")], ["la père"]).answers[0];
    expect(article).toMatchObject({ credit: 0.5, errorKind: "article" });
    const verb = buildTestQuestions([{ itemKey: verbKey("parler", 3), misses: 0 }], 1, "x");
    expect(gradeTest(verb, ["parlon"]).answers[0]).toMatchObject({ credit: 0, errorKind: "wrong" });
    expect(gradeTest(verb, ["parlóns"]).answers[0]).toMatchObject({ credit: 0.5, errorKind: "accent" });
    const choice = buildTestQuestions([{ itemKey: grammarKey("adjectives", "1"), misses: 0 }], 1, "x");
    expect(gradeTest(choice, ["vert"]).answers[0].credit).toBe(0);
  });

  it("gives 1, half or 0 points and 0 for no answer", () => {
    const given = qs.map(() => "");
    // Article slips and accent slips get half a point, whatever the exercise type.
    given[byKey(vocabKey("fa-mere"))] = "la mere";
    given[byKey(grammarKey("articles", "1"))] = "Le";
    given[byKey(verbKey("parler", 3))] = "parlons";
    const { answers, scoreHalves } = gradeTest(qs, given);
    expect(answers[byKey(vocabKey("fa-mere"))]).toMatchObject({ credit: 0.5, errorKind: "accent" });
    expect(answers[byKey(grammarKey("articles", "1"))]).toMatchObject({ credit: 0, errorKind: "wrong", expected: "La" });
    expect(answers[byKey(verbKey("parler", 3))]).toMatchObject({ credit: 1 });
    expect(answers[byKey(vocabKey("sc-ecole"))]).toMatchObject({ credit: 0, errorKind: "unanswered", given: "" });
    expect(scoreHalves).toBe(3);
    const cats = categoryScores(qs, answers);
    expect(cats.reduce((n, c) => n + c.questions, 0)).toBe(4);
    expect(cats.reduce((n, c) => n + c.credit, 0)).toBe(1.5);
  });

  it("treats missing answers at the end like unanswered questions", () => {
    const { answers, scoreHalves } = gradeTest(qs, []);
    expect(answers.every((a) => a.errorKind === "unanswered")).toBe(true);
    expect(scoreHalves).toBe(0);
  });
});

describe("weekly tests in the database", () => {
  let t: Awaited<ReturnType<typeof testDb>>;
  beforeEach(async () => {
    t = await testDb();
  });
  afterEach(async () => {
    await t.close();
  });

  // Wed Dec 16, 2026, 10:00 in Toronto. Week = Mon Dec 14 - Sun Dec 20.
  const now = new Date("2026-12-16T15:00:00Z");
  const words = ["fa-mere", "fa-pere", "fa-soeur", "fa-frere", "fa-oncle", "fa-tante"];

  async function practise(childId: string, when: Date, ids = words) {
    for (const id of ids) await recordFlashcard(t.db, { childId, timeZone: TZ }, vocabKey(id), true, when);
  }

  it("needs enough practice that week, using the child's local dates", async () => {
    const { childId } = await insertFamily(t.db, "a@example.com");
    const learner = { childId, timeZone: TZ };
    // Mon Dec 14, 02:00 UTC = Sun Dec 13, 21:00 in Toronto: last week, not this week.
    await practise(childId, new Date("2026-12-14T02:00:00Z"));
    expect(await startTest(t.db, learner, "2026-12-14", now)).toEqual({ error: "not-enough" });
    const [thisWeek, lastWeek] = await weekStatuses(t.db, learner, now);
    expect(thisWeek).toMatchObject({ weekStart: "2026-12-14", weekEnd: "2026-12-20", until: "2026-12-16", practised: 0 });
    expect(lastWeek).toMatchObject({ weekStart: "2026-12-07", until: "2026-12-13", practised: 6 });
    const r = await startTest(t.db, learner, "2026-12-07", now);
    expect("attemptId" in r).toBe(true);
    expect(await startTest(t.db, learner, "2026-11-30", now)).toEqual({ error: "bad-week" });
  });

  it("saves the questions once, continues an open attempt, and grades once", async () => {
    const { childId } = await insertFamily(t.db, "b@example.com");
    const learner = { childId, timeZone: TZ };
    await practise(childId, now);
    await setTestQuestionCount(t.db, childId, 5);
    const r1 = await startTest(t.db, learner, "2026-12-14", now);
    const r2 = await startTest(t.db, learner, "2026-12-14", now);
    expect(r2).toEqual(r1);
    const attemptId = (r1 as { attemptId: string }).attemptId;
    const [test] = await t.db.select().from(weeklyTests);
    expect(test).toMatchObject({ weekStart: "2026-12-14", coveredUntil: "2026-12-16" });
    expect(test.questions).toHaveLength(5);
    expect(test.questions.every((q) => words.map(vocabKey).includes(q.exercise.itemKey))).toBe(true);

    const right = test.questions.map((q) => q.accepted[0]);
    expect(await submitTest(t.db, learner, attemptId, right, now)).toBe("ok");
    expect(await submitTest(t.db, learner, attemptId, [], now)).toBe("already");
    const [saved] = await t.db.select().from(testAttempts);
    expect(saved).toMatchObject({ scoreHalves: 10, maxScore: 5 });
    expect(saved.answers?.every((a) => a.credit === 1)).toBe(true);
  });

  it("handles two hand-ins at the same time as one", async () => {
    const { childId } = await insertFamily(t.db, "c@example.com");
    const learner = { childId, timeZone: TZ };
    await practise(childId, now);
    const { attemptId } = (await startTest(t.db, learner, "2026-12-14", now)) as { attemptId: string };
    const results = await Promise.all([submitTest(t.db, learner, attemptId, ["x"], now), submitTest(t.db, learner, attemptId, [], now)]);
    expect(results.sort()).toEqual(["already", "ok"]);
  });

  it("keeps every try when retrying, and puts missed items back in Review", async () => {
    const { childId } = await insertFamily(t.db, "d@example.com");
    const learner = { childId, timeZone: TZ };
    const t0 = new Date("2026-12-14T15:00:00Z");
    for (const id of words) await submitAnswer(t.db, learner, `en-fr|${vocabKey(id)}`, getItem(vocabKey(id))!.item.fr, t0);
    await setTestQuestionCount(t.db, childId, 5);
    const { attemptId } = (await startTest(t.db, learner, "2026-12-14", now)) as { attemptId: string };
    const row = await getAttempt(t.db, childId, attemptId);
    expect(await submitTest(t.db, learner, attemptId, [], now)).toBe("ok");

    const progress = await t.db.select().from(itemProgress);
    const tested = new Set(row!.test.questions.map((q) => q.exercise.itemKey));
    for (const p of progress) {
      if (tested.has(p.itemKey)) expect(p).toMatchObject({ box: 1, dueAt: now });
    }

    const retryId = await retryTest(t.db, learner, row!.test.id);
    expect(retryId).not.toBe(attemptId);
    const right = row!.test.questions.map((q) => q.accepted[0]);
    expect(await submitTest(t.db, learner, retryId!, right, new Date(now.getTime() + 60_000))).toBe("ok");

    const history = await testHistory(t.db, childId);
    expect(history.map((h) => h.scoreHalves)).toEqual([0, 10]);
    expect(weeklyScores(history)).toEqual([{ weekStart: "2026-12-14", first: 0, best: 100, latest: 100, tries: 2 }]);
    const cats = await overallCategoryScores(t.db, childId);
    expect(cats.reduce((n, c) => n + c.questions, 0)).toBe(10);
  });

  it("makes a new saved version later in the week without changing the old one", async () => {
    const { childId } = await insertFamily(t.db, "e@example.com");
    const learner = { childId, timeZone: TZ };
    await practise(childId, now);
    const first = (await startTest(t.db, learner, "2026-12-14", now)) as { attemptId: string };
    expect(await submitTest(t.db, learner, first.attemptId, [], now)).toBe("ok");
    const nextDay = new Date(now.getTime() + 86_400_000);
    await practise(childId, nextDay, ["sc-ecole", "sc-livre"]);
    const second = (await startTest(t.db, learner, "2026-12-14", nextDay)) as { attemptId: string };
    expect(second.attemptId).not.toBe(first.attemptId);
    const tests = await t.db.select().from(weeklyTests).orderBy(weeklyTests.coveredUntil);
    expect(tests.map((x) => [x.coveredUntil, x.questions.length])).toEqual([
      ["2026-12-16", 6],
      ["2026-12-17", 8],
    ]);
  });

  it("continues an unfinished test the next day instead of starting a new one", async () => {
    const { childId } = await insertFamily(t.db, "i@example.com");
    const learner = { childId, timeZone: TZ };
    await practise(childId, now);
    const first = (await startTest(t.db, learner, "2026-12-14", now)) as { attemptId: string };
    const nextDay = new Date(now.getTime() + 86_400_000);
    await practise(childId, nextDay, ["sc-ecole"]);
    const [w] = await weekStatuses(t.db, learner, nextDay);
    expect(w.openAttemptId).toBe(first.attemptId);
    expect(await startTest(t.db, learner, "2026-12-14", nextDay)).toEqual(first);
    expect(await t.db.select().from(weeklyTests)).toHaveLength(1);
  });

  it("opens only one try when Start is pressed twice at once", async () => {
    const { childId } = await insertFamily(t.db, "j@example.com");
    const learner = { childId, timeZone: TZ };
    await practise(childId, now);
    const [a, b] = await Promise.all([startTest(t.db, learner, "2026-12-14", now), startTest(t.db, learner, "2026-12-14", now)]);
    expect(a).toEqual(b);
    expect(await t.db.select().from(testAttempts)).toHaveLength(1);
    expect(await t.db.select().from(weeklyTests)).toHaveLength(1);
  });

  it("says when this week's test was already handed in today", async () => {
    const { childId } = await insertFamily(t.db, "k@example.com");
    const learner = { childId, timeZone: TZ };
    await practise(childId, now);
    const { attemptId } = (await startTest(t.db, learner, "2026-12-14", now)) as { attemptId: string };
    await submitTest(t.db, learner, attemptId, [], now);
    const [w] = await weekStatuses(t.db, learner, now);
    expect(w).toMatchObject({ handedIn: true, openAttemptId: null });
    const [tomorrow] = await weekStatuses(t.db, learner, new Date(now.getTime() + 86_400_000));
    expect(tomorrow.handedIn).toBe(false);
  });

  it("does not put missed reading questions in Review", async () => {
    const { childId } = await insertFamily(t.db, "l@example.com");
    const learner = { childId, timeZone: TZ };
    const keys = ["quiz|reading:lea-1", "quiz|reading:lea-2", "quiz|reading:lea-3", "quiz|reading:lea-4", "quiz|grammar:articles-1"];
    for (const k of keys) await submitAnswer(t.db, learner, k, "x", new Date("2026-12-14T15:00:00Z"));
    const before = await t.db.select().from(itemProgress);
    const { attemptId } = (await startTest(t.db, learner, "2026-12-14", now)) as { attemptId: string };
    await submitTest(t.db, learner, attemptId, [], now);
    const after = await t.db.select().from(itemProgress);
    for (const p of after) {
      const old = before.find((b) => b.itemKey === p.itemKey)!;
      if (p.itemKey.startsWith("reading:")) expect(p.dueAt).toEqual(old.dueAt);
      else expect(p.dueAt).toEqual(now);
    }
  });

  it("puts Sunday 23:59 and Monday 00:01 (Toronto) in different weeks, also across the November time change", async () => {
    const { childId } = await insertFamily(t.db, "m@example.com");
    const learner = { childId, timeZone: TZ };
    // Sun Nov 1, 2026 is when Toronto goes back to EST. Sun Nov 8 23:59 EST = Nov 9 04:59 UTC.
    await practise(childId, new Date("2026-11-09T04:59:00Z"), ["fa-mere"]);
    await practise(childId, new Date("2026-11-09T05:01:00Z"), ["fa-pere"]);
    const nov10 = new Date("2026-11-10T15:00:00Z");
    const [thisWeek, lastWeek] = await weekStatuses(t.db, learner, nov10);
    expect(thisWeek).toMatchObject({ weekStart: "2026-11-09", practised: 1 });
    expect(lastWeek).toMatchObject({ weekStart: "2026-11-02", practised: 1 });
  });

  it("keeps each child's tests private", async () => {
    const a = await insertFamily(t.db, "f@example.com");
    const b = await insertFamily(t.db, "g@example.com");
    await practise(a.childId, now);
    const { attemptId } = (await startTest(t.db, { childId: a.childId, timeZone: TZ }, "2026-12-14", now)) as { attemptId: string };
    const row = await getAttempt(t.db, a.childId, attemptId);
    const other = { childId: b.childId, timeZone: TZ };
    expect(await getAttempt(t.db, b.childId, attemptId)).toBeNull();
    expect(await submitTest(t.db, other, attemptId, [], now)).toBe("not-found");
    expect(await retryTest(t.db, other, row!.test.id)).toBeNull();
    expect(await testHistory(t.db, b.childId)).toEqual([]);
  });

  it("clamps the question count setting", async () => {
    const { childId } = await insertFamily(t.db, "h@example.com");
    await setTestQuestionCount(t.db, childId, 500);
    await practise(childId, now);
    const { attemptId } = (await startTest(t.db, { childId, timeZone: TZ }, "2026-12-14", now)) as { attemptId: string };
    expect((await getAttempt(t.db, childId, attemptId))!.attempt.maxScore).toBe(6);
  });
});

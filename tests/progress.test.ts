import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { attempts, itemProgress } from "@/lib/db/schema";
import {
  countDue,
  getFavourites,
  getLastAnswers,
  getOverview,
  getSpeechRecognition,
  getWeakItemKeys,
  recordFlashcard,
  recordSpeaking,
  setSpeechRecognition,
  speakingStats,
  submitAnswer,
  toggleFavourite,
} from "@/lib/learning/progress";
import { practisedItems } from "@/lib/learning/weekly";
import { insertFamily, testDb } from "./helpers/db";

let t: Awaited<ReturnType<typeof testDb>>;
beforeEach(async () => {
  t = await testDb();
});
afterEach(async () => {
  await t.close();
});

const TZ = "America/Toronto";

describe("submitAnswer", () => {
  it("grades on the server and saves the attempt and progress", async () => {
    const { childId } = await insertFamily(t.db, "a@example.com");
    const learner = { childId, timeZone: TZ };
    const now = new Date("2026-12-13T03:30:00Z"); // Dec 12 in Toronto

    const r = await submitAnswer(t.db, learner, "en-fr|vocab:fa-mere", "la mère", now);
    expect(r).toMatchObject({ correct: true, errorKind: null });

    const rows = await t.db.select().from(attempts);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ itemKey: "vocab:fa-mere", topicId: "family", correct: true, localDate: "2026-12-12", givenAnswer: "la mère" });

    const [p] = await t.db.select().from(itemProgress);
    expect(p).toMatchObject({ box: 1, timesSeen: 1, timesCorrect: 1 });

    await submitAnswer(t.db, learner, "en-fr|vocab:fa-mere", "la mere", now);
    const [p2] = await t.db.select().from(itemProgress);
    expect(p2).toMatchObject({ box: 1, timesSeen: 2, timesCorrect: 1 });
  });

  it("moves an item up the boxes with correct answers", async () => {
    const { childId } = await insertFamily(t.db, "a@example.com");
    const learner = { childId, timeZone: TZ };
    const day = 86_400_000;
    const start = new Date("2026-12-01T15:00:00Z").getTime();
    // Each answer comes when the item is due again.
    for (const offset of [0, 0, 1, 4]) {
      await submitAnswer(t.db, learner, "blank|sentence:co-s1", "bleu", new Date(start + offset * day));
    }
    const [p] = await t.db.select().from(itemProgress);
    expect(p.box).toBe(4);
  });

  it("does not move an item up when it is answered again before it is due", async () => {
    const { childId } = await insertFamily(t.db, "a@example.com");
    const learner = { childId, timeZone: TZ };
    const now = new Date("2026-12-12T15:00:00Z");
    for (let i = 0; i < 6; i++) await submitAnswer(t.db, learner, "blank|sentence:co-s1", "bleu", now);
    const [p] = await t.db.select().from(itemProgress);
    expect(p).toMatchObject({ box: 2, timesSeen: 6, timesCorrect: 6 });
    // A wrong answer still sends it back to box 1.
    await submitAnswer(t.db, learner, "blank|sentence:co-s1", "rouge", now);
    const [p2] = await t.db.select().from(itemProgress);
    expect(p2.box).toBe(1);
  });

  it("checks word-order answers against the whole sentence", async () => {
    const { childId } = await insertFamily(t.db, "a@example.com");
    const learner = { childId, timeZone: TZ };
    expect((await submitAnswer(t.db, learner, "order|sentence:sc-s4", "Où est la bibliothèque ?"))?.correct).toBe(true);
    expect((await submitAnswer(t.db, learner, "order|sentence:sc-s4", "est Où la bibliothèque ?"))?.correct).toBe(false);
  });

  it("does not save empty answers or unknown exercises", async () => {
    const { childId } = await insertFamily(t.db, "a@example.com");
    const learner = { childId, timeZone: TZ };
    expect(await submitAnswer(t.db, learner, "en-fr|vocab:nope", "x")).toBeNull();
    expect((await submitAnswer(t.db, learner, "en-fr|vocab:fa-mere", "  "))?.errorKind).toBe("empty");
    expect(await t.db.select().from(attempts)).toHaveLength(0);
  });

  it("keeps a very long answer short", async () => {
    const { childId } = await insertFamily(t.db, "a@example.com");
    await submitAnswer(t.db, { childId, timeZone: TZ }, "en-fr|vocab:fa-mere", "x".repeat(5000));
    const [row] = await t.db.select().from(attempts);
    expect(row.givenAnswer.length).toBe(300);
  });
});

describe("flashcards and favourites", () => {
  it("records flashcard self-checks", async () => {
    const { childId } = await insertFamily(t.db, "a@example.com");
    const learner = { childId, timeZone: TZ };
    expect(await recordFlashcard(t.db, learner, "vocab:co-rouge", true)).toBe(true);
    expect(await recordFlashcard(t.db, learner, "vocab:nope", true)).toBe(false);
    const rows = await t.db.select().from(attempts);
    expect(rows).toHaveLength(1);
    expect(rows[0].exerciseType).toBe("flashcard");
  });

  it("toggles favourites on and off", async () => {
    const { childId } = await insertFamily(t.db, "a@example.com");
    expect(await toggleFavourite(t.db, childId, "vocab:co-rouge")).toBe(true);
    expect((await getFavourites(t.db, childId)).has("vocab:co-rouge")).toBe(true);
    expect(await toggleFavourite(t.db, childId, "vocab:co-rouge")).toBe(false);
    expect((await getFavourites(t.db, childId)).size).toBe(0);
    expect(await toggleFavourite(t.db, childId, "vocab:nope")).toBe(false);
  });
});

describe("getOverview", () => {
  it("summarises one child's progress only", async () => {
    const a = await insertFamily(t.db, "a@example.com");
    const b = await insertFamily(t.db, "b@example.com");
    const la = { childId: a.childId, timeZone: TZ };
    const lb = { childId: b.childId, timeZone: TZ };
    const day1 = new Date("2026-12-10T15:00:00Z");
    const day2 = new Date("2026-12-12T15:00:00Z");

    await submitAnswer(t.db, la, "en-fr|vocab:fa-mere", "la mère", day1);
    await submitAnswer(t.db, la, "en-fr|vocab:fa-pere", "le frère", day2);
    await submitAnswer(t.db, la, "en-fr|vocab:fa-pere", "le pere", day2);
    await submitAnswer(t.db, la, "blank|sentence:co-s1", "bleu", day2);
    await submitAnswer(t.db, lb, "en-fr|vocab:fo-pain", "le pain", day2);

    const o = await getOverview(t.db, la, day2);
    expect(o.totalAttempts).toBe(4);
    expect(o.totalCorrect).toBe(2);
    expect(o.activeDays).toBe(2);
    expect(o.itemsSeen).toBe(3);
    // Dec 6 .. Dec 12
    expect(o.last7.map((d) => d.attempts)).toEqual([0, 0, 0, 0, 1, 0, 3]);
    expect(o.last7.at(-1)).toEqual({ date: "2026-12-12", attempts: 3, correct: 1 });
    expect(o.last7.find((d) => d.date === "2026-12-10")?.attempts).toBe(1);
    expect(o.needsRevision[0]).toMatchObject({ itemKey: "vocab:fa-pere", misses: 2 });
    const familyTopic = o.topics.find((x) => x.topicId === "family")!;
    expect(familyTopic).toMatchObject({ itemsSeen: 2, attempts: 3, correct: 1 });
    expect(o.topics.find((x) => x.topicId === "food")?.attempts).toBe(0);
    expect(o.recent).toHaveLength(4);

    const ob = await getOverview(t.db, lb, day2);
    expect(ob.totalAttempts).toBe(1);
  });

  it("counts due items", async () => {
    const { childId } = await insertFamily(t.db, "a@example.com");
    const now = new Date("2026-12-12T15:00:00Z");
    await submitAnswer(t.db, { childId, timeZone: TZ }, "en-fr|vocab:fa-mere", "wrong", now);
    expect(await countDue(t.db, childId, now)).toBe(1);
    await submitAnswer(t.db, { childId, timeZone: TZ }, "en-fr|vocab:fa-mere", "la mère", now);
    await submitAnswer(t.db, { childId, timeZone: TZ }, "en-fr|vocab:fa-mere", "la mère", now);
    expect(await countDue(t.db, childId, now)).toBe(0);
  });
});

describe("phase 3: quizzes and verbs", () => {
  it("marks a near-miss multiple-choice answer as wrong and returns the explanation", async () => {
    const { childId } = await insertFamily(t.db, "q@example.com");
    const learner = { childId, timeZone: TZ };
    const wrong = await submitAnswer(t.db, learner, "quiz|grammar:articles-1", "Le");
    expect(wrong).toMatchObject({ correct: false, errorKind: "wrong", expected: "La" });
    expect(wrong?.explain).toContain("feminine");
    const right = await submitAnswer(t.db, learner, "quiz|grammar:articles-1", "la");
    expect(right).toMatchObject({ correct: true });
    const rows = await t.db.select().from(attempts);
    expect(rows.map((r) => r.topicId)).toEqual(["grammar", "grammar"]);
    expect(rows[0].prompt).toBe("_____ pomme est rouge.");
  });

  it("saves a missing-letters answer with the masked word as the prompt", async () => {
    const { childId } = await insertFamily(t.db, "m@example.com");
    const id = "letters|vocab:sc-ecole";
    const r = await submitAnswer(t.db, { childId, timeZone: TZ }, id, "l'ecole");
    expect(r).toMatchObject({ correct: false, errorKind: "accent", expected: "l'école" });
    const [row] = await t.db.select().from(attempts);
    expect(row.exerciseType).toBe("letters");
    expect(row.prompt).toContain("_");
    expect(row.prompt.startsWith("l'")).toBe(true);
  });

  it("counts a wrong verb ending as wrong, not as a typo", async () => {
    const { childId } = await insertFamily(t.db, "v@example.com");
    const r = await submitAnswer(t.db, { childId, timeZone: TZ }, "conj|verb:parler-1", "parle");
    expect(r).toMatchObject({ correct: false, errorKind: "wrong", expected: "parles" });
  });

  it("does not save an empty multiple-choice answer", async () => {
    const { childId } = await insertFamily(t.db, "e@example.com");
    const r = await submitAnswer(t.db, { childId, timeZone: TZ }, "quiz|reading:lea-1", "  ");
    expect(r?.errorKind).toBe("empty");
    expect(await t.db.select().from(attempts)).toHaveLength(0);
  });

  it("remembers the latest answer per question for the lesson and reading lists", async () => {
    const { childId } = await insertFamily(t.db, "l@example.com");
    const other = await insertFamily(t.db, "o@example.com");
    const learner = { childId, timeZone: TZ };
    const t0 = new Date("2026-12-12T15:00:00Z");
    await submitAnswer(t.db, learner, "quiz|reading:lea-1", "11", t0);
    await submitAnswer(t.db, learner, "quiz|reading:lea-1", "8", new Date(t0.getTime() + 60_000));
    await submitAnswer(t.db, learner, "quiz|reading:lea-2", "Ottawa", t0);
    await submitAnswer(t.db, learner, "quiz|grammar:articles-1", "La", t0);
    await submitAnswer(t.db, { childId: other.childId, timeZone: TZ }, "quiz|reading:lea-3", "Léa's sister", t0);

    const reading = await getLastAnswers(t.db, childId, "reading:");
    expect([...reading.entries()].sort()).toEqual([
      ["reading:lea-1", false],
      ["reading:lea-2", true],
    ]);
    const grammar = await getLastAnswers(t.db, childId, "grammar:");
    expect([...grammar.entries()]).toEqual([["grammar:articles-1", true]]);
  });

  it("leaves reading questions out of the review count", async () => {
    const { childId } = await insertFamily(t.db, "r@example.com");
    const learner = { childId, timeZone: TZ };
    const t0 = new Date("2026-12-12T15:00:00Z");
    await submitAnswer(t.db, learner, "quiz|reading:lea-1", "8", t0);
    await submitAnswer(t.db, learner, "conj|verb:avoir-0", "as", t0);
    expect(await countDue(t.db, childId, t0)).toBe(1);
    const o = await getOverview(t.db, learner, t0);
    expect(o.due).toBe(1);
    const verbs = o.topics.find((x) => x.topicId === "verbs");
    expect(verbs).toMatchObject({ itemsSeen: 1, attempts: 1, correct: 0, totalItems: 90 });
    expect(o.topics.find((x) => x.topicId === "reading")).toMatchObject({ itemsSeen: 1 });
  });
});

describe("phase 5: speaking and weak spots", () => {
  it("saves a speaking self-rating without the audio or transcript, and doesn't move boxes", async () => {
    const { childId } = await insertFamily(t.db, "s@example.com");
    const learner = { childId, timeZone: TZ };
    await setSpeechRecognition(t.db, childId, true);
    expect(await recordSpeaking(t.db, learner, "vocab:fa-mere", { soundedRight: true, matched: 1, total: 2 })).toBe(true);
    expect(await recordSpeaking(t.db, learner, "sentence:co-s1", { soundedRight: false })).toBe(true);
    const rows = await t.db.select().from(attempts).orderBy(attempts.createdAt);
    expect(rows.map((r) => [r.exerciseType, r.givenAnswer, r.correct])).toEqual([
      ["speak", "sounded right (heard 1 of 2 words)", true],
      ["speak", "needs more practice", false],
    ]);
    expect(await t.db.select().from(itemProgress)).toHaveLength(0);
  });

  it("only accepts words and sentences, and ignores impossible word counts", async () => {
    const { childId } = await insertFamily(t.db, "s2@example.com");
    const learner = { childId, timeZone: TZ };
    expect(await recordSpeaking(t.db, learner, "verb:parler-0", { soundedRight: true })).toBe(false);
    expect(await recordSpeaking(t.db, learner, "grammar:articles-1", { soundedRight: true })).toBe(false);
    expect(await recordSpeaking(t.db, learner, "vocab:nope", { soundedRight: true })).toBe(false);
    await recordSpeaking(t.db, learner, "vocab:fa-mere", { soundedRight: true, matched: 5, total: 2 });
    const [row] = await t.db.select().from(attempts);
    expect(row.givenAnswer).toBe("sounded right");
  });

  it("ignores word counts when the parent hasn't turned word checking on", async () => {
    const { childId } = await insertFamily(t.db, "s3@example.com");
    await recordSpeaking(t.db, { childId, timeZone: TZ }, "vocab:fa-mere", { soundedRight: true, matched: 2, total: 2 });
    const [row] = await t.db.select().from(attempts);
    expect(row.givenAnswer).toBe("sounded right");
  });

  it("keeps speaking self-ratings out of written accuracy, revision lists and weekly tests", async () => {
    const { childId } = await insertFamily(t.db, "s4@example.com");
    const learner = { childId, timeZone: TZ };
    const now = new Date("2026-12-14T15:00:00Z");
    await submitAnswer(t.db, learner, "en-fr|vocab:fa-pere", "le père", now);
    await recordSpeaking(t.db, learner, "vocab:fa-mere", { soundedRight: false }, now);
    const o = await getOverview(t.db, learner, now);
    expect(o).toMatchObject({ totalAttempts: 1, totalCorrect: 1, activeDays: 1 });
    expect(o.needsRevision).toEqual([]);
    expect(o.last7.at(-1)).toMatchObject({ attempts: 1, correct: 1 });
    expect(o.topics.find((x) => x.topicId === "family")).toMatchObject({ attempts: 1, correct: 1 });
    expect(o.recent.map((r) => r.exerciseType).sort()).toEqual(["en-fr", "speak"]);
    expect((await practisedItems(t.db, childId, "2026-12-14", "2026-12-14")).map((p) => p.itemKey)).toEqual(["vocab:fa-pere"]);
  });

  it("finds weak spots from written misses in the last 14 days only", async () => {
    const { childId } = await insertFamily(t.db, "w@example.com");
    const learner = { childId, timeZone: TZ };
    const now = new Date("2026-12-14T15:00:00Z");
    const old = new Date("2026-11-20T15:00:00Z");
    await submitAnswer(t.db, learner, "en-fr|vocab:fa-mere", "x", now);
    await submitAnswer(t.db, learner, "en-fr|vocab:fa-mere", "y", now);
    await submitAnswer(t.db, learner, "en-fr|vocab:fa-pere", "x", now);
    await submitAnswer(t.db, learner, "en-fr|vocab:fa-soeur", "x", old);
    await submitAnswer(t.db, learner, "quiz|reading:lea-1", "8", now);
    await recordSpeaking(t.db, learner, "vocab:fa-oncle", { soundedRight: false }, now);
    await submitAnswer(t.db, learner, "en-fr|vocab:fa-tante", "la tante", now);
    expect(await getWeakItemKeys(t.db, learner, now)).toEqual(["vocab:fa-mere", "vocab:fa-pere"]);
  });

  it("counts speaking activity and keeps word checking off until the parent turns it on", async () => {
    const { childId } = await insertFamily(t.db, "a2@example.com");
    const learner = { childId, timeZone: TZ };
    expect(await getSpeechRecognition(t.db, childId)).toBe(false);
    await setSpeechRecognition(t.db, childId, true);
    expect(await getSpeechRecognition(t.db, childId)).toBe(true);
    const now = new Date("2026-12-14T15:00:00Z");
    await recordSpeaking(t.db, learner, "vocab:fa-mere", { soundedRight: true }, now);
    await recordSpeaking(t.db, learner, "vocab:fa-pere", { soundedRight: false }, new Date("2026-11-01T15:00:00Z"));
    expect(await speakingStats(t.db, learner, now)).toEqual({ total: 2, lastWeek: 1, soundedRight: 1 });
  });
});

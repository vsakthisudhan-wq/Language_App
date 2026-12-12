import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { attempts, itemProgress } from "@/lib/db/schema";
import { getFavourites, getOverview, recordFlashcard, submitAnswer, toggleFavourite, countDue } from "@/lib/learning/progress";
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

import { describe, expect, it } from "vitest";
import { topicItems } from "@/content";
import {
  BLANK,
  blankOut,
  buildExercise,
  buildPracticeSet,
  exerciseFromId,
  seededShuffle,
  sentenceTiles,
} from "@/lib/learning/exercises";

describe("sentence helpers", () => {
  it("keeps spaced French punctuation with the word before it", () => {
    expect(sentenceTiles("Où est la bibliothèque ?")).toEqual(["Où", "est", "la", "bibliothèque ?"]);
  });
  it("blanks a whole word only", () => {
    expect(blankOut("Le ciel est bleu.", "bleu")).toBe(`Le ciel est ${BLANK}.`);
    expect(() => blankOut("Le ciel est bleu.", "bl")).toThrow();
  });
  it("shuffles deterministically and never returns the original order", () => {
    const words = ["a", "b", "c"];
    expect(seededShuffle(words, "x")).toEqual(seededShuffle(words, "x"));
    for (const seed of ["1", "2", "3", "4", "5", "6"]) {
      expect(seededShuffle(words, seed)).not.toEqual(words);
      expect([...seededShuffle(words, seed)].sort()).toEqual(words);
    }
  });
});

describe("exercises", () => {
  it("builds every exercise type for a matching item", () => {
    expect(buildExercise("en-fr", "vocab:fa-mere")?.accepted).toEqual(["la mère", "la maman"]);
    expect(buildExercise("listen", "vocab:fa-mere")?.exercise.audio).toBe("la mère");
    expect(buildExercise("blank", "sentence:co-s1")?.exercise.prompt).toBe(`Le ciel est ${BLANK}.`);
    expect(buildExercise("order", "sentence:co-s1")?.exercise.tiles?.sort()).toEqual(["Le", "bleu.", "ciel", "est"]);
  });
  it("does not leak the answer in en-fr and blank prompts", () => {
    const ex = buildExercise("en-fr", "vocab:fa-mere")!.exercise;
    expect(JSON.stringify(ex)).not.toContain("mère");
    const bl = buildExercise("blank", "sentence:fa-s2")!.exercise;
    expect(bl.prompt).not.toContain("mère");
    // Notes can name an accepted answer, so en-fr shows no hint.
    expect(JSON.stringify(buildExercise("en-fr", "vocab:gr-derien")!.exercise)).not.toContain("bienvenue");
  });
  it("never uses word order for sentences with fewer than 3 tiles", () => {
    const now = new Date("2026-12-12T12:00:00Z");
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      const set = buildPracticeSet("food", [], now, seed, 100);
      expect(set.find((e) => e.itemKey === "sentence:fo-s1")?.type).toBe("blank");
    }
  });
  it("refuses mismatched or unknown IDs", () => {
    expect(buildExercise("blank", "vocab:fa-mere")).toBeNull();
    expect(buildExercise("en-fr", "sentence:fa-s1")).toBeNull();
    expect(exerciseFromId("en-fr|vocab:missing")).toBeNull();
    expect(exerciseFromId("hack|vocab:fa-mere")).toBeNull();
    expect(exerciseFromId("en-fr|vocab:fa-mere|x")).toBeNull();
    expect(exerciseFromId("en-fr|vocab:fa-mere")?.exercise.itemKey).toBe("vocab:fa-mere");
  });
});

describe("buildPracticeSet", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  const past = new Date("2026-12-10T00:00:00Z");
  const future = new Date("2026-12-20T00:00:00Z");

  it("gives new items from the topic when nothing was practised", () => {
    const set = buildPracticeSet("family", [], now, "seed");
    expect(set).toHaveLength(10);
    expect(set.every((e) => e.topicId === "family")).toBe(true);
    expect(new Set(set.map((e) => e.itemKey)).size).toBe(10);
  });

  it("mixes new words and new sentences in a first round", () => {
    for (const seed of ["a", "b", "c"]) {
      const kinds = new Set(buildPracticeSet("family", [], now, seed).map((e) => e.itemKey.split(":")[0]));
      expect(kinds).toEqual(new Set(["vocab", "sentence"]));
    }
  });

  it("puts due reviews first", () => {
    const set = buildPracticeSet("family", [{ itemKey: "vocab:fa-tante", box: 2, dueAt: past }], now, "seed");
    expect(set[0].itemKey).toBe("vocab:fa-tante");
  });

  it("review mode only uses due items from any topic", () => {
    const progress = [
      { itemKey: "vocab:fa-tante", box: 2, dueAt: past },
      { itemKey: "vocab:co-rouge", box: 1, dueAt: past },
      { itemKey: "vocab:fo-pain", box: 3, dueAt: future },
    ];
    const set = buildPracticeSet("review", progress, now, "seed");
    expect(set.map((e) => e.itemKey).sort()).toEqual(["vocab:co-rouge", "vocab:fa-tante"]);
  });

  it("returns at most the topic's size", () => {
    const n = topicItems("weather").length;
    expect(buildPracticeSet("weather", [], now, "s", 100)).toHaveLength(n);
  });

  it("returns nothing for an unknown topic", () => {
    expect(buildPracticeSet("nope", [], now, "s")).toEqual([]);
  });
});

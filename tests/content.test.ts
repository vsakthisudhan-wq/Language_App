import { describe, expect, it } from "vitest";
import { SENTENCES, TOPICS, VOCAB, getItem, searchVocab, topicItems } from "@/content";
import { normalizeAnswer } from "@/lib/learning/answers";
import { blankOut, BLANK } from "@/lib/learning/exercises";

describe("starter content", () => {
  it("has unique IDs", () => {
    const ids = [...VOCAB.map((v) => v.id), ...SENTENCES.map((s) => s.id)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length);
  });

  it("puts every item in a known topic, and every topic has words and sentences", () => {
    const topicIds = new Set(TOPICS.map((t) => t.id));
    for (const item of [...VOCAB, ...SENTENCES]) expect(topicIds.has(item.topicId), item.id).toBe(true);
    for (const t of TOPICS) {
      expect(VOCAB.filter((v) => v.topicId === t.id).length, t.id).toBeGreaterThanOrEqual(10);
      expect(SENTENCES.filter((s) => s.topicId === t.id).length, t.id).toBeGreaterThanOrEqual(5);
      expect(topicItems(t.id).length).toBeGreaterThan(0);
    }
  });

  it("has no empty text fields", () => {
    for (const v of VOCAB) {
      for (const f of [v.fr, v.en, v.pron, v.example.fr, v.example.en]) expect(f.trim(), v.id).not.toBe("");
    }
    for (const s of SENTENCES) {
      for (const f of [s.fr, s.en, s.grammarNote, s.blank]) expect(f.trim(), s.id).not.toBe("");
      expect(s.keyWords.length, s.id).toBeGreaterThan(0);
    }
  });

  it("has a blank word that appears exactly once in its sentence", () => {
    for (const s of SENTENCES) {
      const blanked = blankOut(s.fr, s.blank);
      expect(blanked.split(BLANK).length - 1, s.id).toBe(1);
      const words = s.fr.split(" ").map((w) => w.replace(/[.,!?;:«»]/g, ""));
      expect(words.filter((w) => w === s.blank).length, s.id).toBe(1);
    }
  });

  it("does not list the main answer again as an alternative", () => {
    for (const v of VOCAB) {
      for (const a of v.accepted ?? []) expect(normalizeAnswer(a), v.id).not.toBe(normalizeAnswer(v.fr));
    }
  });

  it("stores French in composed Unicode form (NFC)", () => {
    for (const v of VOCAB) expect(v.fr, v.id).toBe(v.fr.normalize("NFC"));
    for (const s of SENTENCES) expect(s.fr, s.id).toBe(s.fr.normalize("NFC"));
  });

  it("looks items up by key", () => {
    expect(getItem("vocab:fa-mere")?.item.fr).toBe("la mère");
    expect(getItem("sentence:fa-s1")?.kind).toBe("sentence");
    expect(getItem("vocab:nope")).toBeUndefined();
  });

  it("searches French and English without accents", () => {
    expect(searchVocab("mere").map((v) => v.id)).toContain("fa-mere");
    expect(searchVocab("Mother").map((v) => v.id)).toContain("fa-mere");
    expect(searchVocab("   ")).toEqual([]);
  });
});

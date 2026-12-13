import { describe, expect, it } from "vitest";
import {
  conjugated,
  conjugatedSpoken,
  getItem,
  GRAMMAR,
  grammarKey,
  READINGS,
  readingKey,
  SECTIONS,
  topicItems,
  verbKey,
  verbSubject,
  VERBS,
  VERB_GROUPS,
} from "@/content";
import { normalizeAnswer } from "@/lib/learning/answers";

describe("verbs content", () => {
  it("has unique ASCII IDs, six non-empty forms, and a known group", () => {
    expect(new Set(VERBS.map((v) => v.id)).size).toBe(VERBS.length);
    const groups = new Set(VERB_GROUPS.map((g) => g.id));
    for (const v of VERBS) {
      expect(v.id, v.id).toMatch(/^[a-z]+$/);
      expect(v.present, v.id).toHaveLength(6);
      for (const f of [...v.present, v.infinitive, v.en, v.pron, v.example.fr, v.example.en]) {
        expect(f.trim(), v.id).not.toBe("");
        expect(f, v.id).toBe(f.normalize("NFC"));
      }
      expect(groups.has(v.group), v.id).toBe(true);
    }
    for (const g of VERB_GROUPS) expect(VERBS.some((v) => v.group === g.id), g.id).toBe(true);
  });

  it("follows the regular endings for -er, -ir and -re verbs (except manger's nous form)", () => {
    const endings = {
      er: ["e", "es", "e", "ons", "ez", "ent"],
      ir: ["is", "is", "it", "issons", "issez", "issent"],
      re: ["s", "s", "", "ons", "ez", "ent"],
    } as const;
    for (const v of VERBS) {
      if (v.group === "irregular") continue;
      const stem = v.infinitive.slice(0, -2);
      const expected = endings[v.group].map((e) => stem + e);
      if (v.id === "manger") expected[3] = "mangeons";
      expect(v.present, v.id).toEqual(expected);
    }
  });

  it("uses j' before a vowel or silent h", () => {
    expect(verbSubject(0, "aime")).toBe("j'");
    expect(verbSubject(0, "habite")).toBe("j'");
    expect(verbSubject(0, "parle")).toBe("je");
    expect(conjugated(0, "ai")).toBe("j'ai");
    expect(conjugated(0, "suis")).toBe("je suis");
    expect(conjugated(2, "parle")).toBe("il / elle parle");
    expect(conjugatedSpoken(2, "parle")).toBe("il parle");
    expect(conjugatedSpoken(5, "sont")).toBe("ils sont");
  });

  it("registers one item per verb and person", () => {
    expect(topicItems("verbs")).toHaveLength(VERBS.length * 6);
    const item = getItem(verbKey("aimer", 0));
    expect(item?.kind).toBe("verb");
    expect(item?.item.fr).toBe("j'aime");
    expect(getItem(verbKey("aimer", 6))).toBeUndefined();
  });
});

describe("grammar and reading content", () => {
  const all = [
    ...GRAMMAR.map((g) => ({ id: g.id, questions: g.questions, key: (q: string) => grammarKey(g.id, q) })),
    ...READINGS.map((r) => ({ id: r.id, questions: r.questions, key: (q: string) => readingKey(r.id, q) })),
  ];

  it("has unique lesson, passage and question IDs that resolve to items", () => {
    expect(new Set(GRAMMAR.map((g) => g.id)).size).toBe(GRAMMAR.length);
    expect(new Set(READINGS.map((r) => r.id)).size).toBe(READINGS.length);
    for (const s of all) {
      expect(s.id).toMatch(/^[a-z0-9-]+$/);
      expect(new Set(s.questions.map((q) => q.id)).size, s.id).toBe(s.questions.length);
      expect(s.questions.length, s.id).toBeGreaterThanOrEqual(4);
      for (const q of s.questions) expect(getItem(s.key(q.id))?.kind, `${s.id}-${q.id}`).toBe("quiz");
    }
  });

  it("has the right answer among the choices exactly once, and no duplicate choices", () => {
    for (const s of all) {
      for (const q of s.questions) {
        const label = `${s.id}-${q.id}`;
        expect(q.explain.trim(), label).not.toBe("");
        if (!q.choices) continue;
        const norm = q.choices.map(normalizeAnswer);
        expect(new Set(norm).size, label).toBe(norm.length);
        expect(norm.filter((c) => c === normalizeAnswer(q.answer)), label).toHaveLength(1);
        expect(q.accepted, label).toBeUndefined();
      }
    }
  });

  it("has a translation for every reading line and some vocabulary hints", () => {
    for (const r of READINGS) {
      expect(r.lines.length, r.id).toBeGreaterThanOrEqual(4);
      for (const l of r.lines) {
        expect(l.fr.trim(), r.id).not.toBe("");
        expect(l.en.trim(), r.id).not.toBe("");
        expect(l.fr, r.id).toBe(l.fr.normalize("NFC"));
      }
      expect(r.vocab.length, r.id).toBeGreaterThan(0);
      if (r.kind === "dialogue") for (const l of r.lines) expect(l.speaker, r.id).toBeTruthy();
    }
  });

  it("counts grammar and reading as their own sections", () => {
    expect(SECTIONS.map((s) => s.id)).toEqual(["verbs", "grammar", "reading"]);
    expect(topicItems("grammar").length).toBe(GRAMMAR.reduce((n, g) => n + g.questions.length, 0));
    expect(topicItems("reading").length).toBe(READINGS.reduce((n, r) => n + r.questions.length, 0));
  });
});

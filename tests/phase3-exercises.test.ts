import { describe, expect, it } from "vitest";
import { getItem, grammarKey, readingKey, verbKey, VOCAB, vocabKey } from "@/content";
import { checkAnswer } from "@/lib/learning/answers";
import { buildExercise, buildPracticeSet, exerciseFromId, exercisesForKeys, gradeAnswer, missingLetters, quizExercises } from "@/lib/learning/exercises";

describe("missing letters", () => {
  it("never hides the article, hides at least one letter, and is repeatable", () => {
    for (const v of VOCAB) {
      const masked = missingLetters(v.fr, `seed-${v.id}`);
      expect(masked, v.id).toContain("_");
      expect(masked.length, v.id).toBe(v.fr.length);
      const article = v.fr.match(/^(le |la |les |l'|un |une |des )/)?.[0] ?? "";
      expect(masked.startsWith(article), v.id).toBe(true);
      expect(masked.slice(article.length), v.id).not.toMatch(/^_*$/);
      expect(missingLetters(v.fr, `seed-${v.id}`)).toBe(masked);
      // Only letters are hidden: spaces, apostrophes and hyphens stay.
      [...v.fr].forEach((c, i) => {
        if (!/\p{L}/u.test(c)) expect(masked[i], v.id).toBe(c);
      });
    }
  });

  it("builds a letters exercise whose answer is the whole word", () => {
    const key = buildExercise("letters", vocabKey("sc-ecole"))!;
    expect(key.exercise.prompt.startsWith("l'")).toBe(true);
    expect(key.exercise.hint).toBe("the school");
    expect(key.accepted).toEqual(["l'école"]);
    expect(exerciseFromId(key.exercise.id)?.exercise.prompt).toBe(key.exercise.prompt);
  });
});

describe("verb exercises", () => {
  it("asks for one form and accepts it with or without the pronoun", () => {
    const key = buildExercise("conj", verbKey("parler", 3))!;
    expect(key.exercise.prompt).toBe("nous _____");
    expect(key.exercise.hint).toBe("parler – to speak");
    expect(checkAnswer("parlons", key.accepted).correct).toBe(true);
    expect(checkAnswer("Nous parlons.", key.accepted).correct).toBe(true);
    // A wrong ending is a conjugation mistake, not a typo.
    expect(gradeAnswer(key, "parlon")).toMatchObject({ correct: false, errorKind: "wrong", expected: "parlons" });
    expect(gradeAnswer(key, "parlez")).toMatchObject({ correct: false, errorKind: "wrong" });
    expect(gradeAnswer(key, "parlons").correct).toBe(true);
    expect(gradeAnswer(key, "parlóns").errorKind).toBe("accent");
  });

  it("does not give away j' in the prompt but accepts j'aime", () => {
    const key = buildExercise("conj", verbKey("aimer", 0))!;
    expect(key.exercise.prompt).toBe("je / j' _____");
    expect(checkAnswer("j'aime", key.accepted).correct).toBe(true);
    expect(checkAnswer("j’aime", key.accepted).correct).toBe(true);
    expect(checkAnswer("aime", key.accepted).correct).toBe(true);
    expect(checkAnswer("je aime", key.accepted).correct).toBe(false);
  });

  it("accepts il, elle and on for the third person, and checks accents", () => {
    const key = buildExercise("conj", verbKey("etre", 4))!;
    expect(checkAnswer("êtes", key.accepted).correct).toBe(true);
    expect(checkAnswer("etes", key.accepted).errorKind).toBe("accent");
    const il = buildExercise("conj", verbKey("finir", 2))!;
    for (const a of ["finit", "il finit", "elle finit", "on finit", "il / elle finit"]) expect(checkAnswer(a, il.accepted).correct, a).toBe(true);
    const ils = buildExercise("conj", verbKey("avoir", 5))!;
    for (const a of ["ont", "ils ont", "elles ont", "ils / elles ont"]) expect(checkAnswer(a, ils.accepted).correct, a).toBe(true);
    expect(checkAnswer("nous ont", ils.accepted).correct).toBe(false);
  });

  it("only builds the exercise types that fit the item", () => {
    expect(buildExercise("en-fr", verbKey("parler", 0))).toBeNull();
    expect(buildExercise("conj", vocabKey("fa-mere"))).toBeNull();
    expect(buildExercise("quiz", verbKey("parler", 0))).toBeNull();
    expect(exerciseFromId("conj|verb:parler-9")).toBeNull();
    for (const id of ["quiz|vocab:fa-mere", "letters|sentence:co-s1", "conj|grammar:articles-1", "quiz|verb:parler-1", "letters|verb:parler-1", "blank|grammar:articles-1", "en-fr|reading:lea-1"]) {
      expect(exerciseFromId(id), id).toBeNull();
    }
    expect(exerciseFromId("bogus|verb:parler-1")).toBeNull();
  });

  it("practises verbs with conjugation exercises only", () => {
    const set = buildPracticeSet("verbs", [], new Date(), "seed");
    expect(set).toHaveLength(10);
    for (const e of set) expect(e.type).toBe("conj");
  });
});

describe("quiz exercises", () => {
  it("sends the choices but never the answer or the explanation to the client", () => {
    const [ex] = quizExercises([grammarKey("articles", "1")]);
    expect(ex.choices).toEqual(["Le", "La", "Les"]);
    expect(JSON.stringify(ex)).not.toContain("feminine");
    const key = exerciseFromId(ex.id)!;
    expect(key.accepted).toEqual(["La"]);
    expect(key.exactChoice).toBe(true);
    expect(gradeAnswer(key, "Le")).toMatchObject({ correct: false, errorKind: "wrong" });
    expect(gradeAnswer(key, "la").correct).toBe(true);
    expect(gradeAnswer(key, " ").errorKind).toBe("empty");
    expect(key.explain).toContain("feminine");
  });

  it("builds typed quiz questions with their accepted answers", () => {
    const key = buildExercise("quiz", readingKey("lea", "5"))!;
    expect(key.exercise.choices).toBeUndefined();
    expect(key.exactChoice).toBe(false);
    expect(checkAnswer("mon frère", key.accepted).correct).toBe(true);
    expect(checkAnswer("frere", key.accepted).errorKind).toBe("accent");
  });

  it("keeps the lesson order and skips unknown keys", () => {
    const list = quizExercises([grammarKey("negation", "2"), "grammar:nope-1", grammarKey("negation", "1")]);
    expect(list.map((e) => e.itemKey)).toEqual([grammarKey("negation", "2"), grammarKey("negation", "1")]);
  });

  it("puts due grammar questions in Review but never reading questions", () => {
    const past = new Date("2026-01-01");
    const progress = [
      { itemKey: grammarKey("articles", "1"), box: 1, dueAt: past },
      { itemKey: readingKey("lea", "1"), box: 1, dueAt: past },
      { itemKey: verbKey("avoir", 1), box: 1, dueAt: past },
    ];
    const set = buildPracticeSet("review", progress, new Date("2026-12-12"), "s");
    expect(set.map((e) => e.itemKey).sort()).toEqual([grammarKey("articles", "1"), verbKey("avoir", 1)].sort());
    expect(getItem(readingKey("lea", "1"))?.topicId).toBe("reading");
  });

  it("mixes the three writing types for words", () => {
    const all = new Set<string>();
    for (let i = 0; i < 10; i++) for (const e of buildPracticeSet("food", [], new Date(), `s${i}`)) all.add(e.type);
    for (const t of ["en-fr", "listen", "letters"]) expect(all.has(t), t).toBe(true);
  });
});

describe("weak-spot practice", () => {
  it("builds one exercise per known item, in the given order", () => {
    const list = exercisesForKeys([verbKey("avoir", 1), "vocab:gone", grammarKey("articles", "2"), vocabKey("fa-mere")], "s");
    expect(list.map((e) => e.itemKey)).toEqual([verbKey("avoir", 1), grammarKey("articles", "2"), vocabKey("fa-mere")]);
    expect(list[0].type).toBe("conj");
    expect(list[1].type).toBe("quiz");
  });
});

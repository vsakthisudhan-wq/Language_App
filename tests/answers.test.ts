import { describe, expect, it } from "vitest";
import { checkAnswer, editDistance, normalizeAnswer } from "@/lib/learning/answers";

describe("normalizeAnswer", () => {
  it("ignores case, extra spaces and end punctuation", () => {
    expect(normalizeAnswer("  Bonjour,   Madame ! ")).toBe("bonjour madame");
  });
  it("treats curly apostrophes as plain ones", () => {
    expect(normalizeAnswer("s’il te plaît")).toBe("s'il te plaît");
    expect(normalizeAnswer("l ' école")).toBe("l'école");
  });
  it("keeps accents and composes them (NFC)", () => {
    expect(normalizeAnswer("école")).toBe("école");
  });
  it("accepts oe for œ", () => {
    expect(normalizeAnswer("Sœur")).toBe("soeur");
  });
});

describe("checkAnswer", () => {
  it("accepts the main answer", () => {
    expect(checkAnswer("la mère", ["la mère"])).toEqual({ correct: true, errorKind: null, expected: "la mère" });
  });
  it("accepts an alternative answer and reports it", () => {
    const r = checkAnswer("Bienvenue !", ["de rien", "bienvenue"]);
    expect(r.correct).toBe(true);
    expect(r.expected).toBe("bienvenue");
  });
  it("marks a missing accent as an accent error, not correct", () => {
    expect(checkAnswer("la mere", ["la mère"])).toMatchObject({ correct: false, errorKind: "accent" });
    expect(checkAnswer("ou", ["Où"])).toMatchObject({ correct: false, errorKind: "accent" });
  });
  it("accepts soeur typed without the œ ligature", () => {
    expect(checkAnswer("la soeur", ["la sœur"]).correct).toBe(true);
  });
  it("marks a missing article", () => {
    expect(checkAnswer("crayon", ["le crayon"])).toMatchObject({ correct: false, errorKind: "article" });
    expect(checkAnswer("école", ["l'école"])).toMatchObject({ correct: false, errorKind: "article" });
  });
  it("marks a one-letter typo as spelling", () => {
    expect(checkAnswer("le fromag", ["le fromage"])).toMatchObject({ correct: false, errorKind: "spelling" });
  });
  it("does not call short words a near miss", () => {
    expect(checkAnswer("lu", ["le"])).toMatchObject({ correct: false, errorKind: "wrong" });
  });
  it("marks unrelated answers wrong and gives the main answer", () => {
    expect(checkAnswer("pomme", ["le pain"])).toEqual({ correct: false, errorKind: "wrong", expected: "le pain" });
  });
  it("marks an empty answer as empty", () => {
    expect(checkAnswer("   ", ["merci"])).toMatchObject({ correct: false, errorKind: "empty" });
  });
  it("marks a wrong article (gender) as an article error, not spelling", () => {
    expect(checkAnswer("le pomme", ["la pomme"])).toMatchObject({ correct: false, errorKind: "article" });
    expect(checkAnswer("le parents", ["les parents"])).toMatchObject({ correct: false, errorKind: "article" });
  });
  it("marks a missing article plus a missing accent as an article error", () => {
    expect(checkAnswer("ecole", ["l'école"])).toMatchObject({ correct: false, errorKind: "article" });
  });
  it("throws without accepted answers", () => {
    expect(() => checkAnswer("x", [])).toThrow();
  });
});

describe("editDistance", () => {
  it("counts edits", () => {
    expect(editDistance("chat", "chat")).toBe(0);
    expect(editDistance("chat", "chats")).toBe(1);
    expect(editDistance("chat", "chien")).toBe(3);
  });
});

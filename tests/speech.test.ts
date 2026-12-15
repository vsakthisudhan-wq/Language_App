import { describe, expect, it } from "vitest";
import { bestAlternative, compareSpoken, speechWords } from "@/lib/learning/speech";

describe("comparing recognised speech", () => {
  it("splits words, ignoring case, punctuation, accents and apostrophes", () => {
    expect(speechWords("L'école est grande !")).toEqual(["l", "ecole", "est", "grande"]);
    expect(speechWords("Comment ça va ?")).toEqual(["comment", "ca", "va"]);
    expect(speechWords("ma sœur")).toEqual(["ma", "soeur"]);
    expect(speechWords("grand-mère")).toEqual(["grand", "mere"]);
  });

  it("marks each expected word heard or not, in any order", () => {
    const r = compareSpoken("Je vais à l'école.", "je vais a lécole");
    expect(r.words.map((w) => [w.word, w.heard])).toEqual([
      ["Je", true],
      ["vais", true],
      ["à", true],
      ["l'école.", false],
    ]);
    expect(r).toMatchObject({ matched: 3, total: 4 });
    expect(compareSpoken("Je vais à l'école.", "je vais à l'école").matched).toBe(4);
    expect(compareSpoken("Le chat noir", "noir chat le").matched).toBe(3);
  });

  it("counts a repeated word only as often as it was heard", () => {
    expect(compareSpoken("le chat et le chien", "le chat et chien")).toMatchObject({ matched: 4, total: 5 });
    expect(compareSpoken("bonjour", "")).toMatchObject({ matched: 0, total: 1 });
  });

  it("matches number words with the digits recognisers often write", () => {
    expect(compareSpoken("Nous sommes quatre dans ma famille.", "nous sommes 4 dans ma famille")).toMatchObject({ matched: 6, total: 6 });
    expect(compareSpoken("J'ai onze ans.", "j'ai 11 ans").matched).toBe(3);
    expect(compareSpoken("un chat", "un chat").matched).toBe(2);
  });

  it("picks the alternative with the most matching words", () => {
    expect(bestAlternative("Il fait froid", ["il fé froid", "il fait froid", "elle fait"])).toBe("il fait froid");
    expect(bestAlternative("bonjour", [])).toBe("");
  });
});

/**
 * Comparing what speech recognition heard with the expected French.
 * Recognition is not a pronunciation test: this only says which words were
 * recognised, in any order, ignoring case, punctuation and accents.
 */

// Recognisers often write numbers as digits ("nous sommes 4"): compare number words as digits.
const NUMBERS: Record<string, string> = {
  zero: "0", un: "1", une: "1", deux: "2", trois: "3", quatre: "4", cinq: "5", six: "6", sept: "7",
  huit: "8", neuf: "9", dix: "10", onze: "11", douze: "12", treize: "13", quatorze: "14", quinze: "15",
  seize: "16", vingt: "20", trente: "30", quarante: "40", cinquante: "50", soixante: "60", cent: "100",
};

/** Splits French text into comparable words ("L'école !" -> ["l", "ecole"]; "quatre" -> "4"). */
export function speechWords(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/[‘’ʼ'`-]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => NUMBERS[w] ?? w);
}

export interface SpokenWord {
  word: string;
  heard: boolean;
}

/** Marks each expected word as heard or not (each heard word counts once). */
export function compareSpoken(expected: string, heard: string): { words: SpokenWord[]; matched: number; total: number } {
  const pool = new Map<string, number>();
  for (const w of speechWords(heard)) pool.set(w, (pool.get(w) ?? 0) + 1);
  // Show the expected text's own words (with accents) but compare the plain forms.
  const shown = expected.split(/\s+/).filter((w) => speechWords(w).length > 0);
  const words = shown.map((word) => {
    const parts = speechWords(word);
    const ok = parts.every((p) => (pool.get(p) ?? 0) > 0);
    if (ok) for (const p of parts) pool.set(p, (pool.get(p) ?? 0) - 1);
    return { word, heard: ok };
  });
  return { words, matched: words.filter((w) => w.heard).length, total: words.length };
}

/** Picks the recognition alternative that matches the most expected words. */
export function bestAlternative(expected: string, alternatives: string[]): string {
  let best = alternatives[0] ?? "";
  let score = -1;
  for (const alt of alternatives) {
    const m = compareSpoken(expected, alt).matched;
    if (m > score) {
      best = alt;
      score = m;
    }
  }
  return best;
}

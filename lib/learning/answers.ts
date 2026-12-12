/**
 * Deterministic answer checking for typed French answers.
 *
 * - Case, extra spaces, end punctuation and apostrophe style (’ vs ') are ignored.
 * - Accents are NOT ignored: a missing or wrong accent is marked "accent"
 *   (not correct) so the child learns the right spelling.
 * - A small typo (one letter) is marked "spelling".
 * - A noun answered without its article (chat instead of le chat) is marked "article".
 */

export type ErrorKind = "accent" | "spelling" | "article" | "wrong" | "empty";

export interface CheckResult {
  correct: boolean;
  errorKind: ErrorKind | null;
  /** The accepted answer closest to what was typed (shown in feedback). */
  expected: string;
}

export function normalizeAnswer(text: string): string {
  return text
    .normalize("NFC")
    // Curly and other apostrophes count as a plain apostrophe.
    .replace(/[\u2018\u2019\u02BC\u00B4`]/g, "'")
    .replace(/\u00A0/g, " ")
    .toLowerCase()
    // Typing "oe" for œ is accepted (most keyboards have no œ key).
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[.!?¿¡,;:«»"]/g, " ")
    .replace(/\s*'\s*/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").normalize("NFC");
}

const ARTICLE = /^(le |la |les |l'|un |une |des )/;

function withoutArticle(text: string): string {
  return text.replace(ARTICLE, "");
}

/** Levenshtein distance, small strings only. */
export function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/**
 * @param given what the child typed
 * @param accepted accepted answers; the first is the main answer
 */
export function checkAnswer(given: string, accepted: readonly string[]): CheckResult {
  if (accepted.length === 0) throw new Error("checkAnswer needs at least one accepted answer");
  const main = accepted[0];
  const g = normalizeAnswer(given);
  if (!g) return { correct: false, errorKind: "empty", expected: main };

  const options = accepted.map((a) => ({ raw: a, norm: normalizeAnswer(a) }));

  const exact = options.find((o) => o.norm === g);
  if (exact) return { correct: true, errorKind: null, expected: exact.raw };

  const accent = options.find((o) => stripAccents(o.norm) === stripAccents(g));
  if (accent) return { correct: false, errorKind: "accent", expected: accent.raw };

  // Missing or wrong article (le/la mix-up), with the rest of the answer right.
  const article = options.find(
    (o) => ARTICLE.test(o.norm) && stripAccents(withoutArticle(o.norm)) === stripAccents(withoutArticle(g)),
  );
  if (article) return { correct: false, errorKind: "article", expected: article.raw };

  const near = options.find((o) => {
    const len = stripAccents(o.norm).length;
    return len >= 4 && editDistance(stripAccents(o.norm), stripAccents(g)) === 1;
  });
  if (near) return { correct: false, errorKind: "spelling", expected: near.raw };

  return { correct: false, errorKind: "wrong", expected: main };
}

export const ERROR_MESSAGES: Record<ErrorKind, string> = {
  accent: "Almost! Check the accents.",
  spelling: "So close! One letter is different.",
  article: "Good word! Remember the article (le, la, l', les).",
  wrong: "Not quite. Here is the answer:",
  empty: "Type your answer first.",
};

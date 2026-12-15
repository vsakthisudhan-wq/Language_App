import { allItems, getItem, PRONOUNS, topicItems, verbSubject, type ContentItem } from "@/content";
import { checkAnswer, normalizeAnswer, type CheckResult } from "./answers";
import { hashString } from "./dates";

/**
 * Exercises are built on the server from the content files. The client gets
 * the prompt only; answers are checked on the server (lib/learning/practice.ts).
 */
export type ExerciseType = "en-fr" | "listen" | "blank" | "order" | "letters" | "conj" | "quiz";
const EXERCISE_TYPES: readonly string[] = ["en-fr", "listen", "blank", "order", "letters", "conj", "quiz"];

export interface Exercise {
  /** "<type>|<itemKey>", e.g. "en-fr|vocab:fa-mere". */
  id: string;
  type: ExerciseType;
  itemKey: string;
  topicId: string;
  /** Instruction shown above the task. */
  instruction: string;
  /** Main text shown to the child (English word, sentence with a blank...). */
  prompt: string;
  /** Extra line under the prompt (translation, hint). */
  hint?: string;
  /** French text spoken by the audio button. */
  audio?: string;
  /** Word tiles for "order" exercises, already shuffled. */
  tiles?: string[];
  /** Answer buttons for multiple-choice "quiz" exercises. */
  choices?: string[];
  /** Language of the prompt (default: French for blank/letters/conj, English otherwise). */
  lang?: "fr" | "en";
}

export interface ExerciseKey {
  exercise: Exercise;
  /** Accepted answers, main one first. */
  accepted: string[];
  /** Multiple choice: only an exact match of the right choice counts. */
  exactChoice?: boolean;
  /** Explanation shown after answering (grammar and reading). */
  explain?: string;
}

export const BLANK = "_____";

/** Splits a sentence into words, keeping French spaced punctuation (« ? », « ! ») with the word before it. */
export function sentenceTiles(sentence: string): string[] {
  const tiles: string[] = [];
  for (const part of sentence.split(/\s+/).filter(Boolean)) {
    if (/^[?!:;]+$/.test(part) && tiles.length > 0) tiles[tiles.length - 1] += ` ${part}`;
    else tiles.push(part);
  }
  return tiles;
}

const stripPunct = (w: string) => w.replace(/[.,!?;:«»]/g, "").trim();

/** Replaces the blank word (a whole word, compared without punctuation) with BLANK. */
export function blankOut(sentence: string, word: string): string {
  const tiles = sentence.split(" ");
  const i = tiles.findIndex((t) => stripPunct(t) === word);
  if (i < 0) throw new Error(`Blank word "${word}" not found in "${sentence}"`);
  tiles[i] = tiles[i].replace(word, BLANK);
  return tiles.join(" ");
}

const ARTICLE_PREFIX = /^(le |la |les |l'|un |une |des )/;

/**
 * Hides about a third of the letters (never the article), e.g. "l'école" -> "l'é_o_e".
 * Deterministic for a seed, and always hides at least one letter.
 */
export function missingLetters(word: string, seed: string): string {
  const prefix = word.match(ARTICLE_PREFIX)?.[0] ?? "";
  const chars = [...word.slice(prefix.length)];
  const letters = chars.flatMap((c, i) => (/\p{L}/u.test(c) ? [i] : []));
  const count = Math.max(1, Math.round(letters.length / 3));
  const hidden = new Set(seededShuffle(letters, seed).slice(0, count));
  return prefix + chars.map((c, i) => (hidden.has(i) ? "_" : c)).join("");
}

/** Deterministic shuffle (seeded), never returning the original order when it can be avoided. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  let h = hashString(seed) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.length > 1 && out.every((v, i) => v === items[i])) out.push(out.shift() as T);
  return out;
}

export function buildExercise(type: ExerciseType, itemKey: string): ExerciseKey | null {
  const item = getItem(itemKey);
  if (!item) return null;
  const id = `${type}|${itemKey}`;
  const base = { id, type, itemKey, topicId: item.topicId };

  if (item.kind === "vocab") {
    const v = item.item;
    if (type === "en-fr") {
      return {
        // No hint here: some notes name an accepted answer (e.g. « bienvenue »).
        exercise: { ...base, instruction: "Write it in French", prompt: v.en },
        accepted: [v.fr, ...(v.accepted ?? [])],
      };
    }
    if (type === "listen") {
      return {
        exercise: { ...base, instruction: "Listen, then type what you hear", prompt: "🔊", audio: v.fr, hint: `It means: ${v.en}` },
        accepted: [v.fr],
      };
    }
    if (type === "letters") {
      return {
        exercise: {
          ...base,
          instruction: "Fill in the missing letters – write the whole word",
          prompt: missingLetters(v.fr, id),
          hint: v.en,
        },
        accepted: [v.fr],
      };
    }
    return null;
  }

  if (item.kind === "verb") {
    if (type !== "conj") return null;
    const { verb, person, form } = item.item;
    const subject = verbSubject(person, form);
    // "il / elle" and "ils / elles" too, for a child who copies the prompt.
    const subjects = person === 2 ? ["il", "elle", "on", "il / elle"] : person === 5 ? ["ils", "elles", "ils / elles"] : [subject];
    return {
      exercise: {
        ...base,
        instruction: "Write the verb in the present tense",
        // "je / j'" so the prompt doesn't give away whether the verb starts with a vowel.
        prompt: `${person === 0 ? "je / j'" : PRONOUNS[person]} _____`,
        hint: `${verb.infinitive} – ${verb.en}`,
      },
      accepted: [form, ...subjects.map((s) => (s.endsWith("'") ? `${s}${form}` : `${s} ${form}`))],
    };
  }

  if (item.kind === "quiz") {
    if (type !== "quiz") return null;
    const q = item.item.question;
    return {
      exercise: {
        ...base,
        instruction: q.choices ? "Choose the right answer" : "Type your answer",
        prompt: q.question,
        lang: q.lang,
        ...(q.choices ? { choices: q.choices } : {}),
      },
      accepted: q.choices ? [q.answer] : [q.answer, ...(q.accepted ?? [])],
      exactChoice: Boolean(q.choices),
      explain: q.explain,
    };
  }

  const s = item.item;
  if (type === "blank") {
    return {
      exercise: { ...base, instruction: "Fill in the missing word", prompt: blankOut(s.fr, s.blank), hint: s.en },
      accepted: [s.blank, ...(s.blankAccepted ?? [])],
    };
  }
  if (type === "order") {
    return {
      exercise: {
        ...base,
        instruction: "Put the words in the right order",
        prompt: s.en,
        tiles: seededShuffle(sentenceTiles(s.fr), id),
      },
      accepted: [s.fr],
    };
  }
  return null;
}

/**
 * Grades an answer for an exercise rebuilt on the server.
 * - Multiple choice: exact match only (no "close enough" for le / la or a / à).
 * - Verb forms: a wrong ending (parle for tu parles) is a real mistake, not a typo,
 *   so the "one letter is different" hint is not used.
 */
export function gradeAnswer(key: ExerciseKey, answer: string): CheckResult {
  if (key.exactChoice) {
    const given = normalizeAnswer(answer);
    if (!given) return { correct: false, errorKind: "empty", expected: key.accepted[0] };
    return given === normalizeAnswer(key.accepted[0])
      ? { correct: true, errorKind: null, expected: key.accepted[0] }
      : { correct: false, errorKind: "wrong", expected: key.accepted[0] };
  }
  const result = checkAnswer(answer, key.accepted);
  if (key.exercise.type === "conj" && result.errorKind === "spelling") return { ...result, errorKind: "wrong", expected: key.accepted[0] };
  return result;
}

/** Parses an exercise ID from the client and rebuilds it (with answers) on the server. */
export function exerciseFromId(id: string): ExerciseKey | null {
  const [type, itemKey, extra] = id.split("|");
  if (extra !== undefined || !itemKey) return null;
  if (!EXERCISE_TYPES.includes(type)) return null;
  return buildExercise(type as ExerciseType, itemKey);
}

export function typeFor(item: ContentItem, seed: string): ExerciseType {
  const h = hashString(seed + item.key);
  const flip = h % 2 === 0;
  if (item.kind === "vocab") return (["en-fr", "listen", "letters"] as const)[h % 3];
  if (item.kind === "verb") return "conj";
  if (item.kind === "quiz") return "quiz";
  // Word order with only 2 tiles would be too easy.
  if (sentenceTiles(item.item.fr).length < 3) return "blank";
  return flip ? "blank" : "order";
}

export interface ProgressLite {
  itemKey: string;
  box: number;
  dueAt: Date;
}

/**
 * Picks up to `size` items: due reviews first, then new items, then the
 * weakest of the rest. topicId "review" means all topics, due items only.
 */
export function buildPracticeSet(
  topicId: string,
  progress: ProgressLite[],
  now: Date,
  seed: string,
  size = 10,
): Exercise[] {
  const byKey = new Map(progress.map((p) => [p.itemKey, p]));
  // Reading questions need their passage, so they are only asked on the reading page.
  const pool =
    topicId === "review"
      ? allItems().filter((i) => byKey.has(i.key) && i.topicId !== "reading")
      : topicItems(topicId);

  const due = pool.filter((i) => {
    const p = byKey.get(i.key);
    return p && p.dueAt <= now;
  });
  const fresh = pool.filter((i) => !byKey.has(i.key));
  const rest = pool
    .filter((i) => {
      const p = byKey.get(i.key);
      return p && p.dueAt > now;
    })
    .sort((a, b) => (byKey.get(a.key)!.box - byKey.get(b.key)!.box) || a.key.localeCompare(b.key));

  const ordered =
    topicId === "review"
      ? seededShuffle(due, seed)
      : // New words and sentences are mixed, so every round has all exercise types.
        [...seededShuffle(due, seed), ...seededShuffle(fresh, `${seed}:new`), ...rest];

  return ordered
    .slice(0, size)
    .map((item) => buildExercise(typeFor(item, seed), item.key)?.exercise)
    .filter((e): e is Exercise => Boolean(e));
}

/** The questions of one grammar lesson or reading passage, in order. */
export function quizExercises(itemKeys: string[]): Exercise[] {
  return itemKeys
    .map((key) => buildExercise("quiz", key)?.exercise)
    .filter((e): e is Exercise => Boolean(e));
}

/** Practice from a given list of items (weak spots), in that order. */
export function exercisesForKeys(itemKeys: string[], seed: string): Exercise[] {
  return itemKeys.flatMap((key) => {
    const item = getItem(key);
    const ex = item ? buildExercise(typeFor(item, seed), key)?.exercise : undefined;
    return ex ? [ex] : [];
  });
}

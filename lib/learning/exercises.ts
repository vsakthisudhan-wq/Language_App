import { allItems, getItem, topicItems, type ContentItem } from "@/content";
import { hashString } from "./dates";

/**
 * Exercises are built on the server from the content files. The client gets
 * the prompt only; answers are checked on the server (lib/learning/practice.ts).
 */
export type ExerciseType = "en-fr" | "listen" | "blank" | "order";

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
}

export interface ExerciseKey {
  exercise: Exercise;
  /** Accepted answers, main one first. */
  accepted: string[];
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
    return null;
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

/** Parses an exercise ID from the client and rebuilds it (with answers) on the server. */
export function exerciseFromId(id: string): ExerciseKey | null {
  const [type, itemKey, extra] = id.split("|");
  if (extra !== undefined || !itemKey) return null;
  if (!["en-fr", "listen", "blank", "order"].includes(type)) return null;
  return buildExercise(type as ExerciseType, itemKey);
}

function typeFor(item: ContentItem, seed: string): ExerciseType {
  const flip = hashString(seed + item.key) % 2 === 0;
  if (item.kind === "vocab") return flip ? "en-fr" : "listen";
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
  const pool = topicId === "review" ? allItems().filter((i) => byKey.has(i.key)) : topicItems(topicId);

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

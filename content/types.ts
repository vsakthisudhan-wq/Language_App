export interface Topic {
  id: string;
  /** Name in English, for the child. */
  name: string;
  /** Name in French. */
  nameFr: string;
  emoji: string;
}

export interface VocabItem {
  id: string;
  topicId: string;
  /** French, with its article for nouns (le chat, l'école). */
  fr: string;
  en: string;
  /** English-sound pronunciation hint; CAPITALS show the stressed part. */
  pron: string;
  example: { fr: string; en: string };
  /** 1 = easiest. */
  difficulty: 1 | 2 | 3;
  /** Other French answers accepted in typed exercises (Canadian variants, other gender). */
  accepted?: string[];
  /** A short tip shown with the word. */
  note?: string;
}

export interface Sentence {
  id: string;
  topicId: string;
  fr: string;
  en: string;
  keyWords: string[];
  grammarNote: string;
  /** The word hidden in fill-in-the-blank; must appear in `fr` exactly once as a whole word. */
  blank: string;
  /** Other accepted words for the blank. */
  blankAccepted?: string[];
}

export type VerbGroup = "er" | "ir" | "re" | "irregular";

export interface Verb {
  /** ASCII id (etre, parler). */
  id: string;
  infinitive: string;
  en: string;
  group: VerbGroup;
  pron: string;
  /** Present tense for je, tu, il/elle, nous, vous, ils/elles (without the pronoun). */
  present: [string, string, string, string, string, string];
  example: { fr: string; en: string };
  note?: string;
}

/** A quiz question: multiple choice when `choices` is set, typed otherwise. */
export interface QuizQuestion {
  id: string;
  question: string;
  /** Language of the question text, for screen readers and audio. */
  lang: "fr" | "en";
  choices?: string[];
  /** The right answer; for multiple choice it must be one of `choices`. */
  answer: string;
  /** Other accepted typed answers. */
  accepted?: string[];
  /** Shown after answering, right or wrong. */
  explain: string;
}

export interface GrammarLesson {
  id: string;
  title: string;
  titleFr: string;
  emoji: string;
  intro: string;
  points: string[];
  table?: { headers: string[]; rows: string[][] };
  examples: { fr: string; en: string }[];
  questions: QuizQuestion[];
}

export interface ReadingPassage {
  id: string;
  title: string;
  titleFr: string;
  emoji: string;
  /** 1 = easiest. */
  level: 1 | 2;
  kind: "text" | "dialogue" | "story";
  /** One line per sentence (or per speaker turn in a dialogue). */
  lines: { speaker?: string; fr: string; en: string }[];
  vocab: { fr: string; en: string }[];
  questions: QuizQuestion[];
}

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

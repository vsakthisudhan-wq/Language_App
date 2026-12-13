import { SENTENCES, TOPICS, VOCAB } from "./data";
import { GRAMMAR } from "./grammar";
import { READINGS } from "./reading";
import type { GrammarLesson, QuizQuestion, ReadingPassage, Sentence, Topic, Verb, VocabItem } from "./types";
import { PRONOUNS, PRONOUNS_EN, VERB_GROUPS, VERBS } from "./verbs";

export type { GrammarLesson, QuizQuestion, ReadingPassage, Sentence, Topic, Verb, VocabItem };
export { GRAMMAR, PRONOUNS, PRONOUNS_EN, READINGS, SENTENCES, TOPICS, VERB_GROUPS, VERBS, VOCAB };

/** Sections beyond the word topics; their IDs are also used as topicId in progress. */
export const SECTIONS: Topic[] = [
  { id: "verbs", name: "Verbs", nameFr: "Les verbes", emoji: "🔤" },
  { id: "grammar", name: "Grammar", nameFr: "La grammaire", emoji: "🧩" },
  { id: "reading", name: "Reading", nameFr: "La lecture", emoji: "📖" },
];

/** One verb with one person (e.g. parler + nous): the unit practised and scheduled. */
export interface VerbFormItem {
  id: string;
  verb: Verb;
  /** 0-5: je, tu, il/elle, nous, vous, ils/elles. */
  person: number;
  form: string;
  /** "nous parlons", "j'aime", "il / elle parle". */
  fr: string;
  en: string;
}

/** One grammar or reading question. */
export interface QuizItem {
  id: string;
  /** Grammar lesson or reading passage ID. */
  sourceId: string;
  question: QuizQuestion;
  fr: string;
  en: string;
}

export type ContentItem =
  | { kind: "vocab"; key: string; topicId: string; item: VocabItem }
  | { kind: "sentence"; key: string; topicId: string; item: Sentence }
  | { kind: "verb"; key: string; topicId: string; item: VerbFormItem }
  | { kind: "quiz"; key: string; topicId: string; item: QuizItem };

export const vocabKey = (id: string) => `vocab:${id}`;
export const sentenceKey = (id: string) => `sentence:${id}`;
export const verbKey = (verbId: string, person: number) => `verb:${verbId}-${person}`;
export const grammarKey = (lessonId: string, questionId: string) => `grammar:${lessonId}-${questionId}`;
export const readingKey = (passageId: string, questionId: string) => `reading:${passageId}-${questionId}`;

/**
 * "je" or "j'" (before a vowel or silent h), then tu, il, nous, vous, ils.
 * Every h verb here has a silent h; an aspirated-h verb (haïr) would need an exception.
 */
export function verbSubject(person: number, form: string): string {
  if (person === 0) return /^[aeiouyéèêâîôh]/i.test(form) ? "j'" : "je";
  return ["je", "tu", "il", "nous", "vous", "ils"][person];
}

/** Subject + verb as shown in tables: "j'aime", "il / elle aime". */
export function conjugated(person: number, form: string): string {
  if (person === 0) {
    const s = verbSubject(0, form);
    return s === "j'" ? `j'${form}` : `je ${form}`;
  }
  return `${PRONOUNS[person]} ${form}`;
}

/** What the audio says for a table row (one pronoun only). */
export function conjugatedSpoken(person: number, form: string): string {
  const s = verbSubject(person, form);
  return s.endsWith("'") ? `${s}${form}` : `${s} ${form}`;
}

const ITEMS = new Map<string, ContentItem>();
for (const v of VOCAB) ITEMS.set(vocabKey(v.id), { kind: "vocab", key: vocabKey(v.id), topicId: v.topicId, item: v });
for (const s of SENTENCES) ITEMS.set(sentenceKey(s.id), { kind: "sentence", key: sentenceKey(s.id), topicId: s.topicId, item: s });
for (const verb of VERBS) {
  verb.present.forEach((form, person) => {
    const key = verbKey(verb.id, person);
    ITEMS.set(key, {
      kind: "verb",
      key,
      topicId: "verbs",
      item: {
        id: `${verb.id}-${person}`,
        verb,
        person,
        form,
        fr: conjugated(person, form),
        en: `${verb.infinitive} (${verb.en}) – ${PRONOUNS_EN[person]}`,
      },
    });
  });
}
function addQuiz(prefix: "grammar" | "reading", sourceId: string, questions: QuizQuestion[]) {
  for (const q of questions) {
    const key = prefix === "grammar" ? grammarKey(sourceId, q.id) : readingKey(sourceId, q.id);
    ITEMS.set(key, {
      kind: "quiz",
      key,
      topicId: prefix,
      // en holds the answer: shown on the parent dashboard only, never in child mode.
      item: { id: `${sourceId}-${q.id}`, sourceId, question: q, fr: q.question, en: `Answer: ${q.answer}` },
    });
  }
}
for (const g of GRAMMAR) addQuiz("grammar", g.id, g.questions);
for (const r of READINGS) addQuiz("reading", r.id, r.questions);

export function getItem(key: string): ContentItem | undefined {
  return ITEMS.get(key);
}

export function getTopic(id: string): Topic | undefined {
  return TOPICS.find((t) => t.id === id);
}

export function getSection(id: string): Topic | undefined {
  return SECTIONS.find((t) => t.id === id);
}

export function getVerb(id: string): Verb | undefined {
  return VERBS.find((v) => v.id === id);
}

export function getLesson(id: string): GrammarLesson | undefined {
  return GRAMMAR.find((g) => g.id === id);
}

export function getReading(id: string): ReadingPassage | undefined {
  return READINGS.find((r) => r.id === id);
}

export function topicItems(topicId: string): ContentItem[] {
  return [...ITEMS.values()].filter((i) => i.topicId === topicId);
}

export function allItems(): ContentItem[] {
  return [...ITEMS.values()];
}

/** French text of an item (word or sentence), e.g. for audio. */
export function itemFrench(item: ContentItem): string {
  return item.item.fr;
}

export function itemEnglish(item: ContentItem): string {
  return item.item.en;
}

/** Case-insensitive, accent-insensitive search over French and English. */
export function searchVocab(query: string): VocabItem[] {
  const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const q = fold(query.trim());
  if (!q) return [];
  return VOCAB.filter((v) => fold(v.fr).includes(q) || fold(v.en).includes(q));
}

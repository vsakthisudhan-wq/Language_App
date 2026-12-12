import { SENTENCES, TOPICS, VOCAB } from "./data";
import type { Sentence, Topic, VocabItem } from "./types";

export type { Sentence, Topic, VocabItem };
export { SENTENCES, TOPICS, VOCAB };

export type ContentItem =
  | { kind: "vocab"; key: string; topicId: string; item: VocabItem }
  | { kind: "sentence"; key: string; topicId: string; item: Sentence };

export const vocabKey = (id: string) => `vocab:${id}`;
export const sentenceKey = (id: string) => `sentence:${id}`;

const ITEMS = new Map<string, ContentItem>();
for (const v of VOCAB) ITEMS.set(vocabKey(v.id), { kind: "vocab", key: vocabKey(v.id), topicId: v.topicId, item: v });
for (const s of SENTENCES) ITEMS.set(sentenceKey(s.id), { kind: "sentence", key: sentenceKey(s.id), topicId: s.topicId, item: s });

export function getItem(key: string): ContentItem | undefined {
  return ITEMS.get(key);
}

export function getTopic(id: string): Topic | undefined {
  return TOPICS.find((t) => t.id === id);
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

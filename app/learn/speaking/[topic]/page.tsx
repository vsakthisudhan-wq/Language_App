import { randomBytes } from "node:crypto";
import { notFound } from "next/navigation";
import { SENTENCES, VOCAB, getTopic, sentenceKey, vocabKey } from "@/content";
import { SpeakingRunner, type SpeakingItem } from "@/components/SpeakingRunner";
import { BackLink, PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { seededShuffle } from "@/lib/learning/exercises";
import { getSpeechRecognition } from "@/lib/learning/progress";

export default async function SpeakingTopicPage({ params }: { params: Promise<{ topic: string }> }) {
  const session = await requireSession();
  const topic = getTopic((await params).topic);
  if (!topic) notFound();
  const recognition = await getSpeechRecognition(getDb(), session.childId);

  // A new mix each visit: 5 words, then 5 sentences.
  const seed = randomBytes(6).toString("hex");
  const words: SpeakingItem[] = seededShuffle(VOCAB.filter((v) => v.topicId === topic.id), seed)
    .slice(0, 5)
    .map((v) => ({ itemKey: vocabKey(v.id), fr: v.fr, en: v.en, pron: v.pron }));
  const sentences: SpeakingItem[] = seededShuffle(SENTENCES.filter((s) => s.topicId === topic.id), `${seed}:s`)
    .slice(0, 5)
    .map((s) => ({ itemKey: sentenceKey(s.id), fr: s.fr, en: s.en }));

  return (
    <div>
      <BackLink href="/learn/speaking">Speaking</BackLink>
      <PageTitle sub={<span lang="fr">{topic.nameFr}</span>}>
        🎤 {topic.emoji} {topic.name}
      </PageTitle>
      <SpeakingRunner items={[...words, ...sentences]} recognitionAllowed={recognition} backHref="/learn/speaking" />
    </div>
  );
}

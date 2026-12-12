import { notFound } from "next/navigation";
import { VOCAB, getTopic, vocabKey } from "@/content";
import { Flashcards } from "@/components/Flashcards";
import { BackLink, PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";

export default async function FlashcardsPage({ params }: { params: Promise<{ topic: string }> }) {
  await requireSession();
  const topic = getTopic((await params).topic);
  if (!topic) notFound();
  const cards = VOCAB.filter((v) => v.topicId === topic.id).map((v) => ({
    key: vocabKey(v.id),
    fr: v.fr,
    en: v.en,
    pron: v.pron,
    exampleFr: v.example.fr,
    exampleEn: v.example.en,
  }));
  return (
    <div>
      <BackLink href={`/learn/words/${topic.id}`}>{topic.name}</BackLink>
      <PageTitle sub="Read the French, say it out loud, then flip the card.">
        🃏 {topic.name} flashcards
      </PageTitle>
      <Flashcards cards={cards} topicId={topic.id} />
    </div>
  );
}

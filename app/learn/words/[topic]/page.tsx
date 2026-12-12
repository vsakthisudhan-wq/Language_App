import Link from "next/link";
import { notFound } from "next/navigation";
import { VOCAB, getTopic, vocabKey } from "@/content";
import { FavouriteButton } from "@/components/FavouriteButton";
import { SpeakButton } from "@/components/SpeakButton";
import { BackLink, Card, PageTitle, btn } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { getFavourites } from "@/lib/learning/progress";

export default async function TopicWordsPage({ params }: { params: Promise<{ topic: string }> }) {
  const session = await requireSession();
  const topic = getTopic((await params).topic);
  if (!topic) notFound();
  const words = VOCAB.filter((v) => v.topicId === topic.id);
  const favs = await getFavourites(getDb(), session.childId);

  return (
    <div>
      <BackLink href="/learn/words">All topics</BackLink>
      <PageTitle sub={<span lang="fr">{topic.nameFr}</span>}>
        {topic.emoji} {topic.name}
      </PageTitle>

      <div className="mb-5 flex flex-wrap gap-2">
        <Link href={`/learn/words/${topic.id}/cards`} className={btn.primary}>
          🃏 Flashcards
        </Link>
        <Link href={`/learn/practice/${topic.id}`} className={btn.success}>
          ✏️ Practise this topic
        </Link>
        <Link href={`/learn/sentences/${topic.id}`} className={btn.secondary}>
          💬 Sentences
        </Link>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2">
        {words.map((v) => (
          <li key={v.id}>
            <Card>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-2xl font-bold text-blue-800" lang="fr">
                    {v.fr}
                  </p>
                  <p className="text-slate-700">{v.en}</p>
                  <p className="text-sm text-slate-500">Say it: {v.pron}</p>
                </div>
                <FavouriteButton itemKey={vocabKey(v.id)} initial={favs.has(vocabKey(v.id))} />
              </div>
              <p className="mt-3 italic text-slate-700" lang="fr">
                {v.example.fr}
              </p>
              <p className="text-sm text-slate-500">{v.example.en}</p>
              {v.note ? <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">💡 {v.note}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <SpeakButton text={v.fr} label="Word" />
                <SpeakButton text={v.example.fr} label="Example" />
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

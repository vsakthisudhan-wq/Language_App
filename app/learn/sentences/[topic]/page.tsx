import Link from "next/link";
import { notFound } from "next/navigation";
import { SENTENCES, getTopic } from "@/content";
import { SpeakButton } from "@/components/SpeakButton";
import { BackLink, Card, PageTitle, btn } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";

export default async function TopicSentencesPage({ params }: { params: Promise<{ topic: string }> }) {
  await requireSession();
  const topic = getTopic((await params).topic);
  if (!topic) notFound();
  const sentences = SENTENCES.filter((s) => s.topicId === topic.id);

  return (
    <div>
      <BackLink href="/learn/sentences">All topics</BackLink>
      <PageTitle sub={<span lang="fr">{topic.nameFr}</span>}>
        {topic.emoji} {topic.name}: sentences
      </PageTitle>
      <ul className="space-y-3">
        {sentences.map((s) => (
          <li key={s.id}>
            <Card>
              <p className="text-xl font-bold text-blue-800" lang="fr">
                {s.fr}
              </p>
              <p className="text-slate-700">{s.en}</p>
              <p className="mt-2 text-sm text-slate-600">
                Key words:{" "}
                {s.keyWords.map((k) => (
                  <span key={k} className="mr-1 inline-block rounded-full bg-sky-50 px-2 py-0.5 text-sky-900" lang="fr">
                    {k}
                  </span>
                ))}
              </p>
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">📝 {s.grammarNote}</p>
              <div className="mt-3 flex gap-2">
                <SpeakButton text={s.fr} />
                <SpeakButton text={s.fr} label="Slowly" rate={0.6} />
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <div className="mt-5">
        <Link href={`/learn/practice/${topic.id}`} className={btn.success}>
          ✏️ Practise this topic
        </Link>
      </div>
    </div>
  );
}

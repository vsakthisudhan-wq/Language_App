import { notFound } from "next/navigation";
import { getReading, readingKey } from "@/content";
import { PracticeRunner } from "@/components/PracticeRunner";
import { SpeakButton } from "@/components/SpeakButton";
import { BackLink, Card, PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { quizExercises } from "@/lib/learning/exercises";

export default async function PassagePage({ params }: { params: Promise<{ passage: string }> }) {
  await requireSession();
  const passage = getReading((await params).passage);
  if (!passage) notFound();
  const exercises = quizExercises(passage.questions.map((q) => readingKey(passage.id, q.id)));
  const fullText = passage.lines.map((l) => l.fr).join(" ");

  return (
    <div className="space-y-5">
      <BackLink href="/learn/reading">All reading</BackLink>
      <PageTitle sub={passage.title}>
        {passage.emoji} <span lang="fr">{passage.titleFr}</span>
      </PageTitle>
      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
          <SpeakButton text={fullText} label="Listen" ariaLabel="Listen to the whole text" />
          <SpeakButton text={fullText} label="Slowly" rate={0.6} ariaLabel="Listen to the whole text slowly" />
        </div>
        <div className="space-y-2 text-xl leading-relaxed" lang="fr">
          {passage.lines.map((l, i) =>
            l.speaker ? (
              <p key={i}>
                <span className="font-bold text-blue-800">{l.speaker} :</span> {l.fr}
              </p>
            ) : (
              <p key={i}>{l.fr}</p>
            ),
          )}
        </div>
        <details className="mt-4 rounded-xl bg-slate-50 p-3">
          <summary className="cursor-pointer font-semibold text-blue-700">Show the English translation</summary>
          <div className="mt-2 space-y-1 text-slate-700">
            {passage.lines.map((l, i) => (
              <p key={i}>
                {l.speaker ? <span className="font-semibold">{l.speaker}: </span> : null}
                {l.en}
              </p>
            ))}
          </div>
        </details>
      </Card>
      <Card className="bg-amber-50">
        <h2 className="mb-2 text-lg font-bold">Helpful words</h2>
        <ul className="grid gap-1 sm:grid-cols-2">
          {passage.vocab.map((v) => (
            <li key={v.fr}>
              <span className="font-semibold text-blue-800" lang="fr">
                {v.fr}
              </span>{" "}
              – {v.en}
            </li>
          ))}
        </ul>
      </Card>
      <section aria-labelledby="questions">
        <h2 id="questions" className="mb-3 text-xl font-bold">
          Questions ✏️
        </h2>
        <PracticeRunner exercises={exercises} backHref="/learn/reading" focusFirst={false} />
      </section>
    </div>
  );
}

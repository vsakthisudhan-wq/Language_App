import { notFound } from "next/navigation";
import { getLesson, grammarKey } from "@/content";
import { PracticeRunner } from "@/components/PracticeRunner";
import { SpeakButton } from "@/components/SpeakButton";
import { BackLink, Card, PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { quizExercises } from "@/lib/learning/exercises";

export default async function LessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  await requireSession();
  const lesson = getLesson((await params).lesson);
  if (!lesson) notFound();
  const exercises = quizExercises(lesson.questions.map((q) => grammarKey(lesson.id, q.id)));

  return (
    <div className="space-y-5">
      <BackLink href="/learn/grammar">All lessons</BackLink>
      <PageTitle sub={<span lang="fr">{lesson.titleFr}</span>}>
        {lesson.emoji} {lesson.title}
      </PageTitle>
      <Card>
        <p className="mb-3 text-lg">{lesson.intro}</p>
        <ul className="list-inside list-disc space-y-1 text-slate-800">
          {lesson.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        {lesson.table ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  {lesson.table.headers.map((h, i) => (
                    <th key={i} className="border-b border-slate-200 px-2 py-2 text-sm font-semibold text-slate-600">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lesson.table.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => (
                      <td key={c} className={`border-b border-slate-100 px-2 py-2 ${c === 0 ? "text-sm text-slate-600" : "font-semibold text-blue-800"}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>
      <Card>
        <h2 className="mb-3 text-lg font-bold">Examples</h2>
        <ul className="space-y-3">
          {lesson.examples.map((e) => (
            <li key={e.fr} className="flex items-start justify-between gap-3">
              <span>
                <span className="block text-lg font-semibold text-blue-800" lang="fr">
                  {e.fr}
                </span>
                <span className="block text-slate-600">{e.en}</span>
              </span>
              <SpeakButton text={e.fr} />
            </li>
          ))}
        </ul>
      </Card>
      <section aria-labelledby="quiz">
        <h2 id="quiz" className="mb-3 text-xl font-bold">
          Quiz ✏️
        </h2>
        <PracticeRunner exercises={exercises} backHref="/learn/grammar" focusFirst={false} />
      </section>
    </div>
  );
}

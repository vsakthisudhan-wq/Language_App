import Link from "next/link";
import { notFound } from "next/navigation";
import { retryTestAction } from "@/app/actions";
import { CategoryBars } from "@/components/TestCharts";
import { TestRunner } from "@/components/TestRunner";
import { BackLink, Card, PageTitle, btn } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { ERROR_MESSAGES, type ErrorKind } from "@/lib/learning/answers";
import { CATEGORIES, categoryScores, getAttempt, publicQuestions } from "@/lib/learning/weekly";
import { uuidSchema } from "@/lib/validation/schemas";

const day = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });

function feedback(errorKind: string | null): string {
  if (errorKind === "unanswered") return "No answer.";
  return ERROR_MESSAGES[(errorKind ?? "wrong") as ErrorKind] ?? ERROR_MESSAGES.wrong;
}

export default async function AttemptPage({ params }: { params: Promise<{ attempt: string }> }) {
  const session = await requireSession();
  const id = uuidSchema.safeParse((await params).attempt);
  if (!id.success) notFound();
  const row = await getAttempt(getDb(), session.childId, id.data);
  if (!row) notFound();
  const { attempt, test } = row;
  const title = `Week of ${day(test.weekStart)}`;

  if (!attempt.submittedAt || !attempt.answers) {
    return (
      <div>
        <BackLink href="/learn/tests">Weekly test</BackLink>
        <PageTitle sub={`Covers what you practised from ${day(test.weekStart)} to ${day(test.coveredUntil)}. Answers are checked when you hand it in.`}>
          📝 {title}
        </PageTitle>
        <TestRunner attemptId={attempt.id} questions={publicQuestions(test.questions)} />
      </div>
    );
  }

  const answers = attempt.answers;
  const score = (attempt.scoreHalves ?? 0) / 2;
  const pct = Math.round((score / attempt.maxScore) * 100);
  const missed = test.questions.filter((q, i) => answers[i].credit < 1 && q.category !== "reading").length;
  const missedReading = test.questions.filter((q, i) => answers[i].credit < 1 && q.category === "reading").length;

  return (
    <div className="space-y-5">
      <BackLink href="/learn/tests">Weekly test</BackLink>
      <PageTitle sub="Your results">📝 {title}</PageTitle>
      <Card className="text-center">
        <p className="text-5xl">{pct >= 90 ? "🏆" : pct >= 60 ? "🌟" : "💪"}</p>
        <p className="mt-2 text-3xl font-bold">
          {score} / {attempt.maxScore}
        </p>
        <p className="text-slate-600">{pct}%</p>
        <p className="mt-2 text-sm text-slate-600">
          Accent or article slips earn half a point.{" "}
          {missed > 0 ? `${missed} missed question${missed > 1 ? "s were" : " was"} added to your Review.` : ""}
          {missedReading > 0 ? " Read the texts again in Reading for the reading questions you missed." : ""}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <form action={retryTestAction}>
            <input type="hidden" name="testId" value={test.id} />
            <button className={btn.primary}>Try this test again</button>
          </form>
          {missed > 0 ? (
            <Link href="/learn/practice/review" className={btn.warn}>
              Review my mistakes
            </Link>
          ) : null}
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-bold">By skill</h2>
        <CategoryBars scores={categoryScores(test.questions, answers)} />
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Answers</h2>
        <ol className="space-y-3">
          {test.questions.map((q, i) => {
            const a = answers[i];
            const ok = a.credit === 1;
            const cat = CATEGORIES.find((c) => c.id === q.category);
            const shown = q.exercise.type === "listen" ? `🔊 (${q.exercise.hint ?? ""})` : q.exercise.prompt;
            return (
              <li key={q.exercise.id} className={`rounded-2xl p-4 ${ok ? "bg-emerald-50" : a.credit > 0 ? "bg-amber-50" : "bg-rose-50"}`}>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {i + 1}. {cat?.emoji} {cat?.name} · {q.exercise.instruction}
                </p>
                <p className="mt-1 font-semibold" lang={q.exercise.lang ?? "fr"}>
                  {shown}
                </p>
                {q.exercise.hint && q.exercise.type !== "listen" ? <p className="text-sm text-slate-600">{q.exercise.hint}</p> : null}
                <p className="mt-2" lang="fr">
                  Your answer: <span className="font-semibold">{a.given || "—"}</span>{" "}
                  {ok ? "✓" : a.credit > 0 ? "½" : "✗"}
                </p>
                {!ok ? (
                  <>
                    <p className="text-sm">{feedback(a.errorKind)}</p>
                    <p lang="fr">
                      ✔ <span className="font-semibold">{a.expected}</span>
                    </p>
                  </>
                ) : null}
                {q.explain ? <p className="mt-1 text-sm">💡 {q.explain}</p> : null}
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}

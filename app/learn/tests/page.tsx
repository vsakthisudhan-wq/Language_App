import Link from "next/link";
import { startTestAction } from "@/app/actions";
import { CategoryBars, WeeklyScoreChart } from "@/components/TestCharts";
import { Card, PageTitle, btn } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import {
  MIN_TEST_ITEMS,
  overallCategoryScores,
  testHistory,
  weeklyScores,
  weekStatuses,
} from "@/lib/learning/weekly";

const day = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

const ERRORS: Record<string, string> = {
  "not-enough": `Practise at least ${MIN_TEST_ITEMS} different words, sentences or questions that week first.`,
  "bad-week": "Tests can be taken for this week or last week.",
};

export default async function TestsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await requireSession();
  const db = getDb();
  const [weeks, history, categories] = await Promise.all([
    weekStatuses(db, session),
    testHistory(db, session.childId),
    overallCategoryScores(db, session.childId),
  ]);
  const error = ERRORS[(await searchParams).error ?? ""];
  const scores = weeklyScores(history);
  const timeFmt = new Intl.DateTimeFormat("en-CA", { timeZone: session.timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <div className="space-y-5">
      <PageTitle sub="A test made only from what you practised that week. Take it as many times as you like.">
        Weekly test 📝
      </PageTitle>
      {error ? (
        <p role="alert" className="rounded-2xl bg-amber-50 p-4 text-amber-900">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {weeks.map((w) => (
          <Card key={w.weekStart} className={w.current ? "bg-gradient-to-br from-blue-50 to-white" : ""}>
            <h2 className="text-lg font-bold">{w.current ? "This week" : "Last week"}</h2>
            <p className="text-sm text-slate-600">
              {day(w.weekStart)} – {day(w.weekEnd)}
            </p>
            <p className="my-3 text-slate-700">
              {w.practised === 0
                ? "Nothing practised yet."
                : `${w.practised} thing${w.practised > 1 ? "s" : ""} practised${w.current ? " so far" : ""}.`}
            </p>
            {w.openAttemptId ? (
              <Link href={`/learn/tests/${w.openAttemptId}`} className={btn.warn}>
                Continue the test
              </Link>
            ) : w.practised >= MIN_TEST_ITEMS ? (
              <form action={startTestAction}>
                <input type="hidden" name="weekStart" value={w.weekStart} />
                <button className={btn.primary}>{w.handedIn ? "Try the test again" : "Start the test"}</button>
                {w.handedIn && w.current ? (
                  <p className="mt-2 text-sm text-slate-500">Done today! Practise more and come back tomorrow for a new test.</p>
                ) : null}
              </form>
            ) : (
              <p className="text-sm text-slate-500">Practise at least {MIN_TEST_ITEMS} things to unlock the test.</p>
            )}
          </Card>
        ))}
      </div>

      {scores.length > 0 ? (
        <Card>
          <h2 className="mb-3 text-lg font-bold">My scores</h2>
          <WeeklyScoreChart weeks={scores} />
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-1 pr-3 font-semibold">Handed in</th>
                <th className="py-1 pr-3 font-semibold">Week of</th>
                <th className="py-1 pr-3 font-semibold">Score</th>
                <th className="py-1 font-semibold"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...history].reverse().slice(0, 10).map((h) => (
                <tr key={h.attemptId}>
                  <td className="py-2 pr-3">{timeFmt.format(h.submittedAt)}</td>
                  <td className="py-2 pr-3">{day(h.weekStart)}</td>
                  <td className="py-2 pr-3 font-semibold">
                    {h.scoreHalves / 2} / {h.maxScore} ({Math.round((h.scoreHalves / 2 / h.maxScore) * 100)}%)
                  </td>
                  <td className="py-2">
                    <Link href={`/learn/tests/${h.attemptId}`} className="font-semibold text-blue-700 hover:underline">
                      See answers
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}

      {categories.length > 0 ? (
        <Card>
          <h2 className="mb-3 text-lg font-bold">By skill (all tests)</h2>
          <CategoryBars scores={categories} />
        </Card>
      ) : null}
    </div>
  );
}

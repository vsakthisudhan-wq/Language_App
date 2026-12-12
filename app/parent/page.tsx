import { enterChildModeAction, logoutAction } from "@/app/actions";
import { Card, PageTitle, ProgressBar, btn, percent } from "@/components/ui";
import { requireParent } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { getOverview } from "@/lib/learning/progress";

const TYPE_LABELS: Record<string, string> = {
  "en-fr": "English → French",
  listen: "Listening",
  blank: "Fill the blank",
  order: "Word order",
  flashcard: "Flashcard",
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4 text-center">
      <div className="text-2xl font-bold text-slate-900">{value}</div>
      <div className="text-sm text-slate-600">{label}</div>
    </div>
  );
}

export default async function ParentDashboard() {
  const session = await requireParent();
  const o = await getOverview(getDb(), session);
  const maxDay = Math.max(1, ...o.last7.map((d) => d.attempts));
  const timeFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: session.timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <PageTitle sub="Parent dashboard (only you can see this)">{session.childName}&apos;s French progress</PageTitle>
        <div className="flex gap-2">
          <form action={enterChildModeAction}>
            <button className={btn.success}>Start child mode ▶</button>
          </form>
          <form action={logoutAction}>
            <button className={btn.secondary}>Log out</button>
          </form>
        </div>
      </header>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="Days practised" value={o.activeDays} />
        <Stat label="Answers given" value={o.totalAttempts} />
        <Stat label="Accuracy" value={percent(o.totalCorrect, o.totalAttempts)} />
        <Stat label="Words & sentences seen" value={o.itemsSeen} />
        <Stat label="Mastered" value={o.mastered} />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Last 7 days</h2>
          <ul className="space-y-2" aria-label="Answers per day for the last 7 days">
            {o.last7.map((d) => (
              <li key={d.date} className="flex items-center gap-3 text-sm">
                <span className="w-24 shrink-0 text-slate-600">{d.date.slice(5)}</span>
                <span className="h-4 flex-1 rounded bg-slate-100">
                  <span
                    className="block h-4 rounded bg-blue-500"
                    style={{ width: `${(d.attempts / maxDay) * 100}%` }}
                  />
                </span>
                <span className="w-20 shrink-0 text-right text-slate-700">
                  {d.attempts} ({percent(d.correct, d.attempts)})
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Needs revision (last 2 weeks)</h2>
          {o.needsRevision.length === 0 ? (
            <p className="text-slate-600">Nothing yet. Missed words and sentences will show up here.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {o.needsRevision.map((r) => (
                <li key={r.itemKey} className="flex justify-between py-2">
                  <span>
                    <span className="font-semibold">{r.fr}</span> <span className="text-slate-500">— {r.en}</span>
                  </span>
                  <span className="text-sm text-rose-700">{r.misses} missed</span>
                </li>
              ))}
            </ul>
          )}
          {o.due > 0 ? <p className="mt-3 text-sm text-slate-600">{o.due} items are due for review today.</p> : null}
        </Card>

        <Card className="md:col-span-2">
          <h2 className="mb-3 text-lg font-bold">By topic</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Topic</th>
                  <th className="py-2 pr-3 font-semibold">Seen</th>
                  <th className="py-2 pr-3 font-semibold">Mastered</th>
                  <th className="py-2 pr-3 font-semibold">Accuracy</th>
                  <th className="w-1/3 py-2 font-semibold">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {o.topics.map((t) => (
                  <tr key={t.topicId}>
                    <td className="py-2 pr-3">
                      {t.emoji} {t.name}
                    </td>
                    <td className="py-2 pr-3">
                      {t.itemsSeen}/{t.totalItems}
                    </td>
                    <td className="py-2 pr-3">{t.mastered}</td>
                    <td className="py-2 pr-3">{percent(t.correct, t.attempts)}</td>
                    <td className="py-2">
                      <ProgressBar value={t.itemsSeen} max={t.totalItems} label={`${t.name} items seen`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="md:col-span-2">
          <h2 className="mb-3 text-lg font-bold">Recent answers</h2>
          {o.recent.length === 0 ? (
            <p className="text-slate-600">No answers yet. Start child mode to begin.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">When</th>
                    <th className="py-2 pr-3 font-semibold">Exercise</th>
                    <th className="py-2 pr-3 font-semibold">Question</th>
                    <th className="py-2 pr-3 font-semibold">Answer</th>
                    <th className="py-2 font-semibold">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {o.recent.map((r, i) => (
                    <tr key={i}>
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-500">{timeFmt.format(r.createdAt)}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{TYPE_LABELS[r.exerciseType] ?? r.exerciseType}</td>
                      <td className="py-2 pr-3">{r.prompt}</td>
                      <td className="py-2 pr-3">{r.givenAnswer}</td>
                      <td className="py-2">
                        {r.correct ? (
                          <span className="text-emerald-700">✓</span>
                        ) : (
                          <span className="text-rose-700">
                            ✗ <span className="text-slate-500">({r.expected})</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <p className="mt-6 text-sm text-slate-500">
        Coming next: reading, writing, verbs and grammar lessons, weekly tests, speaking practice, and
        data export/deletion.
      </p>
    </main>
  );
}

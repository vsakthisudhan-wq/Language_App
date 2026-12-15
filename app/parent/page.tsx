import { enterChildModeAction, logoutAction, setSpeechRecognitionAction, setTestCountAction } from "@/app/actions";
import Link from "next/link";
import { CategoryBars, WeeklyScoreChart } from "@/components/TestCharts";
import { Card, PageTitle, ProgressBar, btn, percent } from "@/components/ui";
import { requireParent } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { getOverview, getSpeechRecognition, speakingStats } from "@/lib/learning/progress";
import {
  getTestQuestionCount,
  overallCategoryScores,
  TEST_COUNT_MAX,
  TEST_COUNT_MIN,
  testHistory,
  weeklyScores,
} from "@/lib/learning/weekly";

const TYPE_LABELS: Record<string, string> = {
  "en-fr": "English → French",
  listen: "Listening",
  blank: "Fill the blank",
  order: "Word order",
  flashcard: "Flashcard",
  letters: "Missing letters",
  conj: "Verb form",
  quiz: "Quiz",
  speak: "Speaking",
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
  const db = getDb();
  const [o, history, categories, testCount, speaking, recognition] = await Promise.all([
    getOverview(db, session),
    testHistory(db, session.childId),
    overallCategoryScores(db, session.childId),
    getTestQuestionCount(db, session.childId),
    speakingStats(db, session),
    getSpeechRecognition(db, session.childId),
  ]);
  const weeks = weeklyScores(history);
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
        <div className="flex flex-wrap gap-2">
          <Link href="/parent/settings" className={btn.secondary}>
            <span aria-hidden>⚙️</span> Settings
          </Link>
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
        <Stat label="Items seen" value={o.itemsSeen} />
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

      <Card className="mt-5">
        <h2 className="mb-3 text-lg font-bold">Weekly tests</h2>
        {weeks.length === 0 ? (
          <p className="text-slate-600">No weekly test handed in yet.</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <WeeklyScoreChart weeks={weeks} />
              <table className="mt-3 w-full text-left text-sm">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-1 pr-3 font-semibold">Week of</th>
                    <th className="py-1 pr-3 font-semibold">Tries</th>
                    <th className="py-1 pr-3 font-semibold">First try</th>
                    <th className="py-1 pr-3 font-semibold">Best</th>
                    <th className="py-1 font-semibold">Latest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...weeks].reverse().map((w) => (
                    <tr key={w.weekStart}>
                      <td className="py-1 pr-3">{w.weekStart}</td>
                      <td className="py-1 pr-3">{w.tries}</td>
                      <td className="py-1 pr-3">{w.first}%</td>
                      <td className="py-1 pr-3">{w.best}%</td>
                      <td className="py-1">{w.latest}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <h3 className="mb-2 font-semibold">By skill (all tests)</h3>
              <CategoryBars scores={categories} />
            </div>
          </div>
        )}
        <form action={setTestCountAction} className="mt-5 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
          <label className="text-sm">
            <span className="mb-1 block font-semibold">Questions per test</span>
            <input
              type="number"
              name="count"
              min={TEST_COUNT_MIN}
              max={TEST_COUNT_MAX}
              defaultValue={testCount}
              className="w-24 rounded-xl border-2 border-slate-200 px-3 py-2"
            />
          </label>
          <button className={btn.secondary}>Save</button>
          <span className="text-sm text-slate-500">
            {TEST_COUNT_MIN}–{TEST_COUNT_MAX}. A test never has more questions than what was practised that week. Applies to new tests.
          </span>
        </form>
      </Card>

      <Card className="mt-5">
        <h2 id="speaking" className="mb-3 text-lg font-bold">
          Speaking
        </h2>
        <p className="text-slate-700">
          {speaking.total === 0
            ? "No speaking practice yet."
            : `Practised aloud: ${speaking.lastWeek} in the last 7 days, ${speaking.total} in all. Rated "sounded right" by ${session.childName}: ${speaking.soundedRight} of ${speaking.total}.`}
        </p>
        <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
          <p className="font-semibold">“Check my words” (speech recognition): {recognition ? "ON" : "OFF"}</p>
          <p className="mt-1">
            Recordings made in speaking practice stay on the device and are never saved or uploaded by this app.
            “Check my words” is different: it uses the browser&apos;s speech recognition, which sends the voice
            to the browser maker to turn it into text: Google for Chrome on computers and Android, Apple for every
            browser on iPhone and iPad and for Safari on Mac, Microsoft for Edge. Firefox has no speech
            recognition, so the button doesn&apos;t appear there. Their privacy terms apply. The app keeps only how
            many words were recognised, never the audio or the text. It can&apos;t judge pronunciation exactly.
          </p>
          <form action={setSpeechRecognitionAction} className="mt-3">
            <input type="hidden" name="on" value={recognition ? "no" : "yes"} />
            <button className={recognition ? btn.secondary : btn.primary}>
              {recognition ? "Turn word checking off" : "Turn word checking on"}
            </button>
          </form>
        </div>
      </Card>

      <p className="mt-6 text-sm text-slate-500">
        Name, time zone, PIN, password, data download and deletion are in{" "}
        <Link href="/parent/settings" className="font-semibold text-blue-700 underline">
          Settings
        </Link>
        .
      </p>
    </main>
  );
}

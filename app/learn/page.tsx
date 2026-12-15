import Link from "next/link";
import { SECTIONS, SENTENCES, TOPICS, VOCAB } from "@/content";
import { SpeakButton } from "@/components/SpeakButton";
import { Card, btn } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { hashString, localDate } from "@/lib/learning/dates";
import { countDue, getProgressRows } from "@/lib/learning/progress";
import { MIN_TEST_ITEMS, weekStatuses } from "@/lib/learning/weekly";

export default async function LearnHome() {
  const session = await requireSession();
  const db = getDb();
  const now = new Date();
  const today = localDate(now, session.timeZone);
  const [due, progress, [thisWeek]] = await Promise.all([
    countDue(db, session.childId, now),
    getProgressRows(db, session.childId),
    weekStatuses(db, session, now),
  ]);

  const word = VOCAB[hashString(`word:${today}`) % VOCAB.length];
  const sentence = SENTENCES[hashString(`sentence:${today}`) % SENTENCES.length];

  // Suggest the topic with the most items not seen yet.
  const seen = new Set(progress.map((p) => p.itemKey));
  const nextTopic = [...TOPICS]
    .map((t) => ({
      t,
      unseen:
        VOCAB.filter((v) => v.topicId === t.id && !seen.has(`vocab:${v.id}`)).length +
        SENTENCES.filter((s) => s.topicId === t.id && !seen.has(`sentence:${s.id}`)).length,
    }))
    .sort((a, b) => b.unseen - a.unseen)[0];

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">Salut, {session.childName} ! 👋</h1>

      <Card className="bg-gradient-to-br from-blue-50 to-white">
        <h2 className="mb-2 text-xl font-bold">Today&apos;s plan</h2>
        <ol className="mb-4 list-inside list-decimal space-y-1 text-slate-700">
          {due > 0 ? <li>Review {due} {due === 1 ? "thing" : "things"} you are learning</li> : null}
          {nextTopic && nextTopic.unseen > 0 ? (
            <li>
              Learn new words: {nextTopic.t.emoji} {nextTopic.t.name}
            </li>
          ) : (
            <li>Practise any topic you like</li>
          )}
          <li>Listen to the word and sentence of the day</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          {due > 0 ? (
            <Link href="/learn/practice/review" className={btn.warn}>
              Review now ({due})
            </Link>
          ) : null}
          {nextTopic ? (
            <Link href={`/learn/words/${nextTopic.t.id}`} className={btn.primary}>
              {nextTopic.t.emoji} Start {nextTopic.t.name}
            </Link>
          ) : null}
        </div>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">📝 Weekly test</h2>
          <p className="text-slate-600">
            {thisWeek.openAttemptId
              ? "You have a test in progress."
              : thisWeek.handedIn
                ? "Done today! Practise more and come back tomorrow for a new test."
                : thisWeek.practised >= MIN_TEST_ITEMS
                ? `Ready! It will cover the ${thisWeek.practised} things you practised this week.`
                : `Practise ${MIN_TEST_ITEMS - thisWeek.practised} more thing${MIN_TEST_ITEMS - thisWeek.practised > 1 ? "s" : ""} this week to unlock it.`}
          </p>
        </div>
        <Link href={thisWeek.openAttemptId ? `/learn/tests/${thisWeek.openAttemptId}` : "/learn/tests"} className={btn.secondary}>
          {thisWeek.openAttemptId ? "Continue" : "Weekly test"}
        </Link>
      </Card>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Word of the day</h2>
          <p className="text-3xl font-bold text-blue-800" lang="fr">
            {word.fr}
          </p>
          <p className="mb-3 text-slate-600">{word.en}</p>
          <SpeakButton text={word.fr} />
        </Card>
        <Card>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Sentence of the day</h2>
          <p className="text-xl font-bold text-blue-800" lang="fr">
            {sentence.fr}
          </p>
          <p className="mb-3 text-slate-600">{sentence.en}</p>
          <SpeakButton text={sentence.fr} />
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-xl font-bold">Verbs, grammar and reading</h2>
        <ul className="grid grid-cols-3 gap-3">
          {SECTIONS.map((t) => (
            <li key={t.id}>
              <Link
                href={`/learn/${t.id}`}
                className="flex flex-col items-center rounded-2xl bg-sky-50 p-4 text-center hover:bg-sky-100"
              >
                <span className="text-4xl" aria-hidden>
                  {t.emoji}
                </span>
                <span className="font-semibold">{t.name}</span>
                <span className="text-sm text-slate-500" lang="fr">
                  {t.nameFr}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-3 text-xl font-bold">Topics</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {TOPICS.map((t) => (
            <li key={t.id}>
              <Link
                href={`/learn/words/${t.id}`}
                className="flex flex-col items-center rounded-2xl bg-amber-50 p-4 text-center hover:bg-amber-100"
              >
                <span className="text-4xl" aria-hidden>
                  {t.emoji}
                </span>
                <span className="font-semibold">{t.name}</span>
                <span className="text-sm text-slate-500" lang="fr">
                  {t.nameFr}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

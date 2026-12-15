import Link from "next/link";
import { TOPICS } from "@/content";
import { Card, PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { getSpeechRecognition } from "@/lib/learning/progress";

export default async function SpeakingPage() {
  const session = await requireSession();
  const recognition = await getSpeechRecognition(getDb(), session.childId);
  return (
    <div className="space-y-5">
      <PageTitle sub="Listen, say it out loud, record yourself and compare.">Speaking 🎤</PageTitle>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {TOPICS.map((t) => (
          <li key={t.id}>
            <Link
              href={`/learn/speaking/${t.id}`}
              className="flex flex-col items-center rounded-3xl bg-white p-5 text-center shadow-sm ring-1 ring-slate-100 hover:bg-sky-50"
            >
              <span className="text-4xl" aria-hidden>
                {t.emoji}
              </span>
              <span className="font-semibold">{t.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Card className="bg-slate-50 text-sm text-slate-600">
        <p>🔒 Recordings stay on your device and are never saved or sent anywhere.</p>
        <p className="mt-1">
          {recognition
            ? "“Check my words” is on: it sends your voice to your browser's speech service (Google, Apple or Microsoft) to turn it into words. The app keeps only how many words were heard."
            : "“Check my words” is off. A parent can turn it on in the parent dashboard."}
        </p>
      </Card>
    </div>
  );
}

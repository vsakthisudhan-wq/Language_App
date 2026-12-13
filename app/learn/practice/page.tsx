import Link from "next/link";
import { getSection, TOPICS } from "@/content";
import { Card, PageTitle, btn } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { countDue } from "@/lib/learning/progress";

export default async function PracticeHome() {
  const session = await requireSession();
  const due = await countDue(getDb(), session.childId);
  return (
    <div className="space-y-5">
      <PageTitle sub="Type answers in French. Use the accent buttons for é, à, ç…">Practice ✏️</PageTitle>
      <Card className="bg-amber-50">
        <h2 className="text-lg font-bold">Review</h2>
        <p className="mb-3 text-slate-700">
          {due > 0 ? `${due} things you are learning are ready to review.` : "Nothing to review right now."}
        </p>
        {due > 0 ? (
          <Link href="/learn/practice/review" className={btn.warn}>
            Start review
          </Link>
        ) : null}
      </Card>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[...TOPICS, getSection("verbs")!].map((t) => (
          <li key={t.id}>
            <Link
              href={`/learn/practice/${t.id}`}
              className="flex flex-col items-center rounded-3xl bg-white p-5 text-center shadow-sm ring-1 ring-slate-100 hover:bg-emerald-50"
            >
              <span className="text-4xl" aria-hidden>
                {t.emoji}
              </span>
              <span className="font-semibold">{t.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

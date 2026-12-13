import Link from "next/link";
import { READINGS, readingKey } from "@/content";
import { PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { getLastAnswers } from "@/lib/learning/progress";

const KIND = { text: "Text", dialogue: "Dialogue", story: "Story" } as const;

export default async function ReadingPage() {
  const session = await requireSession();
  const right = await getLastAnswers(getDb(), session.childId, "reading:");
  return (
    <div>
      <PageTitle sub="Read, listen, then answer the questions.">Reading 📖</PageTitle>
      <ul className="grid gap-3 sm:grid-cols-2">
        {READINGS.map((r) => {
          const keys = r.questions.map((q) => readingKey(r.id, q.id));
          const answered = keys.filter((k) => right.has(k)).length;
          const ok = keys.filter((k) => right.get(k)).length;
          return (
            <li key={r.id}>
              <Link
                href={`/learn/reading/${r.id}`}
                className="flex items-center gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-100 hover:bg-amber-50"
              >
                <span className="text-4xl" aria-hidden>
                  {r.emoji}
                </span>
                <span className="flex-1">
                  <span className="block font-semibold" lang="fr">
                    {r.titleFr}
                  </span>
                  <span className="block text-sm text-slate-500">
                    {KIND[r.kind]} · Level {r.level}
                  </span>
                </span>
                <span className="text-sm text-slate-600">{answered > 0 ? `${ok}/${keys.length} ✓` : "New"}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

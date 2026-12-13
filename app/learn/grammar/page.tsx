import Link from "next/link";
import { GRAMMAR, grammarKey } from "@/content";
import { PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { getLastAnswers } from "@/lib/learning/progress";

export default async function GrammarPage() {
  const session = await requireSession();
  const right = await getLastAnswers(getDb(), session.childId, "grammar:");
  return (
    <div>
      <PageTitle sub="Short lessons with a quiz at the end.">Grammar 🧩</PageTitle>
      <ul className="grid gap-3 sm:grid-cols-2">
        {GRAMMAR.map((g) => {
          const keys = g.questions.map((q) => grammarKey(g.id, q.id));
          const answered = keys.filter((k) => right.has(k)).length;
          const ok = keys.filter((k) => right.get(k)).length;
          return (
            <li key={g.id}>
              <Link
                href={`/learn/grammar/${g.id}`}
                className="flex items-center gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-100 hover:bg-amber-50"
              >
                <span className="text-4xl" aria-hidden>
                  {g.emoji}
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{g.title}</span>
                  <span className="block text-sm text-slate-500" lang="fr">
                    {g.titleFr}
                  </span>
                </span>
                <span className="text-sm text-slate-600">
                  {answered > 0 ? `Quiz: ${ok}/${keys.length}` : "New"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

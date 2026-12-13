import Link from "next/link";
import { VERB_GROUPS, VERBS } from "@/content";
import { Card, PageTitle, btn } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";

export default async function VerbsPage() {
  await requireSession();
  return (
    <div className="space-y-5">
      <PageTitle sub="Tap a verb to see it in the present tense and hear it.">Verbs 🔤</PageTitle>
      {VERB_GROUPS.map((g) => (
        <Card key={g.id}>
          <h2 className="text-lg font-bold">{g.name}</h2>
          <p className="mb-3 text-sm text-slate-600">{g.tip}</p>
          <ul className="flex flex-wrap gap-2">
            {VERBS.filter((v) => v.group === g.id).map((v) => (
              <li key={v.id}>
                <Link
                  href={`/learn/verbs/${v.id}`}
                  className="inline-flex flex-col rounded-2xl bg-sky-50 px-4 py-2 hover:bg-sky-100"
                >
                  <span className="text-lg font-bold text-blue-800" lang="fr">
                    {v.infinitive}
                  </span>
                  <span className="text-sm text-slate-600">{v.en}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ))}
      <Link href="/learn/practice/verbs" className={btn.success}>
        ✏️ Practise verbs
      </Link>
    </div>
  );
}

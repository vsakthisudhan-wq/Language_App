import Link from "next/link";
import { SENTENCES, TOPICS } from "@/content";
import { PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";

export default async function SentencesPage() {
  await requireSession();
  return (
    <div>
      <PageTitle sub="Everyday French sentences, with audio and a grammar tip.">Sentences 💬</PageTitle>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {TOPICS.map((t) => (
          <li key={t.id}>
            <Link
              href={`/learn/sentences/${t.id}`}
              className="flex flex-col items-center rounded-3xl bg-white p-5 text-center shadow-sm ring-1 ring-slate-100 hover:bg-amber-50"
            >
              <span className="text-4xl" aria-hidden>
                {t.emoji}
              </span>
              <span className="font-semibold">{t.name}</span>
              <span className="text-sm text-slate-500">
                {SENTENCES.filter((s) => s.topicId === t.id).length} sentences
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

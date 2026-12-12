import Link from "next/link";
import { TOPICS, VOCAB, getItem, searchVocab, vocabKey } from "@/content";
import { FavouriteButton } from "@/components/FavouriteButton";
import { SpeakButton } from "@/components/SpeakButton";
import { Card, PageTitle, btn, input } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { getFavourites } from "@/lib/learning/progress";

export default async function WordsPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const session = await requireSession();
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").slice(0, 50);
  const favs = await getFavourites(getDb(), session.childId);
  const results = q ? searchVocab(q) : [];
  const favWords = [...favs].map((k) => getItem(k)).filter((i) => i?.kind === "vocab");

  return (
    <div className="space-y-5">
      <PageTitle sub="Pick a topic, or search for a word.">Words 📚</PageTitle>

      <form role="search" className="flex gap-2">
        <label htmlFor="q" className="sr-only">
          Search words in French or English
        </label>
        <input id="q" name="q" defaultValue={q} placeholder="Search: chat, mother, bleu…" className={input} />
        <button className={btn.primary}>Search</button>
      </form>

      {q ? (
        <Card>
          <h2 className="mb-3 text-lg font-bold">
            {results.length} result{results.length === 1 ? "" : "s"} for “{q}”
          </h2>
          <ul className="divide-y divide-slate-100">
            {results.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <span className="font-semibold" lang="fr">
                    {v.fr}
                  </span>{" "}
                  <span className="text-slate-500">— {v.en}</span>
                </span>
                <span className="flex items-center gap-2">
                  <SpeakButton text={v.fr} />
                  <FavouriteButton itemKey={vocabKey(v.id)} initial={favs.has(vocabKey(v.id))} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {TOPICS.map((t) => (
          <li key={t.id}>
            <Link
              href={`/learn/words/${t.id}`}
              className="flex flex-col items-center rounded-3xl bg-white p-5 text-center shadow-sm ring-1 ring-slate-100 hover:bg-amber-50"
            >
              <span className="text-4xl" aria-hidden>
                {t.emoji}
              </span>
              <span className="font-semibold">{t.name}</span>
              <span className="text-sm text-slate-500">{VOCAB.filter((v) => v.topicId === t.id).length} words</span>
            </Link>
          </li>
        ))}
      </ul>

      {favWords.length > 0 ? (
        <Card>
          <h2 className="mb-3 text-lg font-bold">My favourites ⭐</h2>
          <ul className="flex flex-wrap gap-2">
            {favWords.map((i) =>
              i ? (
                <li key={i.key} className="rounded-full bg-amber-50 px-3 py-1" lang="fr">
                  {i.item.fr}
                </li>
              ) : null,
            )}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

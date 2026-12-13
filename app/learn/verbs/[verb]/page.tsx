import Link from "next/link";
import { notFound } from "next/navigation";
import { conjugated, conjugatedSpoken, getVerb, PRONOUNS_EN, VERB_GROUPS } from "@/content";
import { SpeakButton } from "@/components/SpeakButton";
import { BackLink, Card, PageTitle, btn } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";

export default async function VerbPage({ params }: { params: Promise<{ verb: string }> }) {
  await requireSession();
  const verb = getVerb((await params).verb);
  if (!verb) notFound();
  const group = VERB_GROUPS.find((g) => g.id === verb.group);

  return (
    <div className="space-y-5">
      <BackLink href="/learn/verbs">All verbs</BackLink>
      <PageTitle sub={`${verb.en} · ${group?.name ?? ""}`}>
        <span lang="fr">{verb.infinitive}</span>
      </PageTitle>
      <div className="flex flex-wrap items-center gap-2">
        <SpeakButton text={verb.infinitive} ariaLabel={`Hear ${verb.infinitive}`} />
        <span className="text-slate-600">Say it: {verb.pron}</span>
      </div>
      <Card>
        <h2 className="mb-3 text-lg font-bold">Present tense</h2>
        <table className="w-full text-left">
          <tbody>
            {verb.present.map((form, person) => (
              <tr key={person} className="border-t border-slate-100">
                <td className="py-2 pr-3 text-xl font-semibold text-blue-800" lang="fr">
                  {conjugated(person, form)}
                </td>
                <td className="py-2 pr-3 text-sm text-slate-600">{PRONOUNS_EN[person]}</td>
                <td className="py-2 text-right">
                  <SpeakButton
                    text={conjugatedSpoken(person, form)}
                    label=""
                    ariaLabel={`Hear ${conjugated(person, form)}`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card>
        <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-500">Example</h2>
        <p className="text-xl font-bold text-blue-800" lang="fr">
          {verb.example.fr}
        </p>
        <p className="mb-3 text-slate-600">{verb.example.en}</p>
        <SpeakButton text={verb.example.fr} />
        {verb.note ? <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">📝 {verb.note}</p> : null}
        {group ? <p className="mt-3 rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900">💡 {group.tip}</p> : null}
      </Card>
      <Link href="/learn/practice/verbs" className={btn.success}>
        ✏️ Practise verbs
      </Link>
    </div>
  );
}

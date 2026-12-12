import { Card, PageTitle, ProgressBar } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { getOverview } from "@/lib/learning/progress";

export default async function MyProgressPage() {
  const session = await requireSession();
  const o = await getOverview(getDb(), session);
  return (
    <div className="space-y-5">
      <PageTitle sub="Every word you practise moves up a step. 5 steps = mastered!">My progress 🌟</PageTitle>
      <div className="grid grid-cols-3 gap-3">
        <Card className="text-center">
          <div className="text-3xl font-bold">{o.activeDays}</div>
          <div className="text-sm text-slate-600">days of practice</div>
        </Card>
        <Card className="text-center">
          <div className="text-3xl font-bold">{o.itemsSeen}</div>
          <div className="text-sm text-slate-600">words & sentences tried</div>
        </Card>
        <Card className="text-center">
          <div className="text-3xl font-bold">{o.mastered}</div>
          <div className="text-sm text-slate-600">mastered 🏆</div>
        </Card>
      </div>
      <Card>
        <h2 className="mb-3 text-lg font-bold">Topics</h2>
        <ul className="space-y-4">
          {o.topics.map((t) => (
            <li key={t.topicId}>
              <div className="mb-1 flex justify-between text-sm">
                <span className="font-semibold">
                  {t.emoji} {t.name}
                </span>
                <span className="text-slate-600">
                  {t.itemsSeen} of {t.totalItems} tried · {t.mastered} mastered
                </span>
              </div>
              <ProgressBar value={t.itemsSeen} max={t.totalItems} label={`${t.name} progress`} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

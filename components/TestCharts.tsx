import { CATEGORIES, type CategoryScore } from "@/lib/learning/weekly";

/** First-try score per week (one series, so no legend); exact values are in the table under it. */
export function WeeklyScoreChart({
  weeks,
}: {
  weeks: { weekStart: string; first: number; best: number; latest: number; tries: number }[];
}) {
  const shown = weeks.slice(-8);
  if (shown.length === 0) return null;
  const label = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <figure>
      <div className="relative flex h-40 items-end gap-2 border-b border-slate-200 pt-6" role="img" aria-label="First-try weekly test score by week">
        {[50, 100].map((g) => (
          <div key={g} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-100" style={{ bottom: `${(g / 100) * 136}px` }} />
        ))}
        {shown.map((w, i) => (
          <div key={w.weekStart} className="group relative flex flex-1 flex-col items-center justify-end">
            {i === shown.length - 1 ? <span className="mb-1 text-xs font-semibold text-slate-700">{w.first}%</span> : null}
            <div
              className="w-full max-w-10 rounded-t bg-blue-600"
              style={{ height: `${Math.max(2, (w.first / 100) * 136)}px` }}
              title={`Week of ${label(w.weekStart)}: first try ${w.first}%, best ${w.best}%, ${w.tries} ${w.tries === 1 ? "try" : "tries"}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2 text-center text-xs text-slate-500">
        {shown.map((w) => (
          <span key={w.weekStart} className="flex-1">
            {label(w.weekStart)}
          </span>
        ))}
      </div>
      <figcaption className="mt-1 text-xs text-slate-500">First-try score each week (weeks start on Monday). Lines at 50% and 100%.</figcaption>
    </figure>
  );
}

export function CategoryBars({ scores }: { scores: CategoryScore[] }) {
  if (scores.length === 0) return null;
  return (
    <ul className="space-y-3">
      {scores.map((s) => {
        const c = CATEGORIES.find((x) => x.id === s.category)!;
        const pct = Math.round((s.credit / s.questions) * 100);
        return (
          <li key={s.category}>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-semibold">
                {c.emoji} {c.name}
              </span>
              <span className="text-slate-600">
                {pct}% · {s.credit} of {s.questions}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={`${c.name} score`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
              <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

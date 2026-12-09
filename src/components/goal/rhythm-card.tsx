import { Card, CardHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import { shortDay } from "@/lib/dates";

export function RhythmCard({ weeks }: { weeks: { start: string; done: number }[] }) {
  const peak = Math.max(1, ...weeks.map((w) => w.done));
  return (
    <Card>
      <CardHeader title="Rhythm" hint={`Tasks finished each week, the last ${weeks.length} weeks`} />
      <div className="flex h-28 items-end gap-2 sm:gap-3" role="img" aria-label={`Tasks finished per week: ${weeks.map((w) => `week of ${shortDay(w.start)}, ${w.done}`).join("; ")}`}>
        {weeks.map((w, i) => (
          <div key={w.start} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
            <span className="text-xs font-semibold tabular-nums text-muted">{w.done > 0 ? w.done : ""}</span>
            <div
              className={cn("w-full rounded-lg", i === weeks.length - 1 ? "bg-accent" : "bg-moss/70", w.done === 0 && "opacity-30")}
              style={{ height: w.done === 0 ? "0.25rem" : `${Math.max(12, Math.round((w.done / peak) * 100))}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 text-center text-[0.6875rem] font-medium text-faint sm:gap-3" aria-hidden>
        {weeks.map((w) => (
          <span key={w.start} className="min-w-0 flex-1 truncate">
            {shortDay(w.start)}
          </span>
        ))}
      </div>
    </Card>
  );
}

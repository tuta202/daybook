import Link from "next/link";
import { bumpGoal } from "@/app/actions";
import { Icon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { Card, EmptyState, HORIZON_STYLE, HorizonChip, LinkButton, PageTitle, ProgressRing, pillButtonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { shortDay } from "@/lib/dates";
import { CHILD_HORIZON, HORIZON_LABEL, HORIZON_ORDER, goalProgress, percent } from "@/lib/goals";
import { WEEKDAY_NAMES, describeCadence } from "@/lib/habits";
import type { Goal, Habit } from "@/lib/types";

const byHorizonThenDue = (a: Goal, b: Goal) => HORIZON_ORDER[a.horizon] - HORIZON_ORDER[b.horizon] || (a.due_date ?? "9").localeCompare(b.due_date ?? "9") || a.title.localeCompare(b.title);

function GoalNode({ goal, kids, progress, depth }: { goal: Goal; kids: Map<string, Goal[]>; progress: Map<string, number>; depth: number }) {
  const children = kids.get(goal.id) ?? [];
  const p = progress.get(goal.id) ?? 0;
  const style = HORIZON_STYLE[goal.horizon];
  const metric = goal.target_value ? `${Number(goal.current_value)} / ${Number(goal.target_value)}${goal.unit ? ` ${goal.unit}` : ""}` : null;
  const top = depth === 0;

  return (
    <li className={cn(!top && "relative before:absolute before:-left-3.5 before:top-8 before:h-0.5 before:w-3.5 sm:before:-left-5 sm:before:w-5 before:rounded-full before:bg-line-strong/70")}>
      <div className={cn("group relative overflow-hidden rounded-3xl bg-card shadow-card transition-shadow hover:shadow-lift", top ? "p-4 pl-5 sm:p-5 sm:pl-6" : "p-3.5 pl-5 sm:p-4 sm:pl-5")}>
        <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1.5", style.rail)} />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <HorizonChip horizon={goal.horizon} label={HORIZON_LABEL[goal.horizon]} />
            <Link href={`/goals/${goal.id}`} className={cn("mt-2 block break-words font-serif font-semibold leading-snug transition-colors hover:text-accent", top ? "text-xl sm:text-2xl" : "text-lg")} style={{ fontVariationSettings: '"opsz" 48, "SOFT" 50' }}>
              {goal.title}
            </Link>
          </div>
          <ProgressRing value={p} size={top ? 56 : 48} stroke={top ? 5.5 : 5} tone={goal.status === "done" ? "moss" : goal.horizon} label={`${percent(p)} of ${goal.title}`}>
            <span className="text-xs font-bold tabular-nums">{Math.round(p * 100)}<span className="text-[0.5625rem] font-semibold text-faint">%</span></span>
          </ProgressRing>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          {metric && <span className="font-semibold tabular-nums text-ink">{metric}</span>}
          {goal.due_date && (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="calendar" size={15} className="text-faint" />
              by {shortDay(goal.due_date)}
            </span>
          )}
          {children.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="flag" size={15} className="text-faint" />
              {children.length} {children.length === 1 ? "sub-goal" : "sub-goals"}
            </span>
          )}
          <span className="ml-auto flex items-center gap-1">
            {goal.status === "active" && goal.target_value && (
              <form action={bumpGoal.bind(null, goal.id, 1)}>
                <SubmitButton raw className={pillButtonClass} aria-label={`Add one to ${goal.title}`}>
                  +1
                </SubmitButton>
              </form>
            )}
            {goal.status === "active" && CHILD_HORIZON[goal.horizon] && (
              <Link href={`/goals/new?parent=${goal.id}`} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-accent transition-colors hover:bg-accent-soft lg:min-h-8">
                <Icon name="plus" size={14} strokeWidth={2.4} />
                Sub-goal
              </Link>
            )}
          </span>
        </div>
      </div>

      {children.length > 0 && (
        <ul className="relative ml-2 mt-2.5 space-y-2.5 border-l-2 border-line-strong/70 pl-3.5 sm:ml-6 sm:pl-5">
          {children.map((c) => (
            <GoalNode key={c.id} goal={c} kids={kids} progress={progress} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** The days a habit may happen on, as seven small letters: filled where allowed. */
function DayPips({ days }: { days: number[] }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {WEEKDAY_NAMES.map((n, i) => (
        <span key={n} className={cn("flex size-5 items-center justify-center rounded-md text-[0.625rem] font-bold", days.includes(i + 1) ? "bg-moss-soft text-moss" : "bg-ink/[0.05] text-faint/70")}>
          {n[0]}
        </span>
      ))}
    </span>
  );
}

export function GoalsView({ goals, habits }: { goals: Goal[]; habits: Habit[] }) {
  const progress = goalProgress(goals);
  const live = goals.filter((g) => g.status === "active");
  const liveIds = new Set(live.map((g) => g.id));
  const kids = new Map<string, Goal[]>();
  for (const g of live) if (g.parent_id && liveIds.has(g.parent_id)) kids.set(g.parent_id, [...(kids.get(g.parent_id) ?? []), g].sort(byHorizonThenDue));
  // A goal whose parent is finished or set aside is shown at the top, so nothing disappears.
  const roots = live.filter((g) => !g.parent_id || !liveIds.has(g.parent_id)).sort(byHorizonThenDue);
  const closed = goals.filter((g) => g.status !== "active").sort(byHorizonThenDue);

  return (
    <div className="animate-rise">
      <PageTitle title="Goals" kicker="Long term to this month">
        <LinkButton href="/goals/new" variant="primary">
          <Icon name="plus" size={18} strokeWidth={2.4} />
          New goal
        </LinkButton>
      </PageTitle>

      {roots.length === 0 ? (
        <EmptyState
          title="Start with one goal for the year"
          icon="target"
          action={
            <LinkButton href="/goals/new" variant="primary">
              <Icon name="plus" size={18} strokeWidth={2.4} />
              New goal
            </LinkButton>
          }
        >
          Something you would be glad to have done by December. You can break it into quarters and months afterwards.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {roots.map((g) => (
            <GoalNode key={g.id} goal={g} kids={kids} progress={progress} depth={0} />
          ))}
        </ul>
      )}

      <section aria-labelledby="habits-title" className="mt-12">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 id="habits-title" className="text-2xl sm:text-[1.75rem]">
              Habits
            </h2>
            <p className="mt-0.5 text-sm text-muted">Small things you repeat.</p>
          </div>
          <LinkButton href="/habits/new" variant="secondary">
            <Icon name="plus" size={18} strokeWidth={2.4} />
            New habit
          </LinkButton>
        </div>
        {habits.length === 0 ? (
          <EmptyState title="No habits yet" icon="repeat">
            Small things you repeat, like &ldquo;walk 3× a week&rdquo; or &ldquo;write on weekdays&rdquo;.
          </EmptyState>
        ) : (
          <Card className="p-2 sm:p-3">
            <ul>
              {habits.map((h) => (
                <li key={h.id}>
                  <Link href={`/habits/${h.id}`} className="group flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-sunken" aria-label={`Edit habit: ${h.title}`}>
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-moss-soft text-moss">
                      <Icon name="repeat" size={19} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-medium leading-snug">{h.title}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-faint">
                        <span className="font-medium text-muted">{describeCadence(h)}</span>
                        <DayPips days={h.days} />
                      </span>
                    </span>
                    <Icon name="chevronRight" size={18} className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      {closed.length > 0 && (
        <details className="group mt-10">
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted transition-colors hover:bg-ink/5 hover:text-ink">
            <Icon name="chevronRight" size={16} className="transition-transform group-open:rotate-90" />
            Finished and set aside ({closed.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {closed.map((g) => (
              <li key={g.id}>
                <Link href={`/goals/${g.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 text-sm shadow-card transition-shadow hover:shadow-lift">
                  <span className={cn("min-w-0 break-words font-medium", g.status === "dropped" && "text-faint line-through")}>{g.title}</span>
                  <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", g.status === "done" ? "bg-moss-soft text-moss" : "bg-ink/[0.06] text-muted")}>
                    {g.status === "done" && <Icon name="check" size={12} strokeWidth={3} />}
                    {g.status === "done" ? "Done" : "Set aside"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

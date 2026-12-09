import Link from "next/link";
import { bumpGoal, setGoalStatus } from "@/app/actions/goals";
import { CelebrateOnSubmit } from "@/components/celebrate";
import { Icon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { Card, Chip, EmptyState, HORIZON_STYLE, HorizonChip, LinkButton, PageTitle, ProgressRing, pillButtonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { CHILD_HORIZON, compareGoals, goalProgress, goalWhen, percent, periodState } from "@/lib/goals";
import { WEEKDAY_NAMES, describeCadence } from "@/lib/habits";
import type { Goal, Habit } from "@/lib/types";

const byHorizonThenDue = compareGoals;

function GoalNode({ goal, kids, progress, depth, today }: { goal: Goal; kids: Map<string, Goal[]>; progress: Map<string, number>; depth: number; today: string }) {
  const children = kids.get(goal.id) ?? [];
  const isDone = goal.status === "done";
  const doneKids = children.filter((c) => c.status === "done").length;
  const state = isDone ? "none" : periodState(goal, today);
  // Every sub-goal is done and there is no number of its own to reach: the goal itself is probably done too.
  const wrapUp = !isDone && !goal.target_value && children.length > 0 && doneKids === children.length;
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
            <span className="flex flex-wrap items-center gap-1.5">
              <HorizonChip horizon={goal.horizon} label={goalWhen(goal)} />
              {isDone && (
                <Chip tone="moss">
                  <Icon name="check" size={12} strokeWidth={3} />
                  Done
                </Chip>
              )}
              {state === "past" && <Chip tone="accent">Period ended</Chip>}
              {state === "future" && <Chip>Upcoming</Chip>}
            </span>
            <Link href={`/goals/${goal.id}`} className={cn("mt-2 block break-words font-serif font-semibold leading-snug transition-colors hover:text-accent", top ? "text-xl sm:text-2xl" : "text-lg")} style={{ fontVariationSettings: '"opsz" 48, "SOFT" 50' }}>
              {goal.title}
            </Link>
          </div>
          <ProgressRing value={p} size={top ? 56 : 48} stroke={top ? 5.5 : 5} tone={isDone ? "moss" : goal.horizon} label={`${percent(p)} of ${goal.title}`}>
            <span className="text-xs font-bold tabular-nums">{Math.round(p * 100)}<span className="text-[0.5625rem] font-semibold text-faint">%</span></span>
          </ProgressRing>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          {metric && <span className="font-semibold tabular-nums text-ink">{metric}</span>}
          {children.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="flag" size={15} className="text-faint" />
              {doneKids > 0 ? `${doneKids} of ${children.length} sub-goals done` : `${children.length} ${children.length === 1 ? "sub-goal" : "sub-goals"}`}
            </span>
          )}
          <span className="ml-auto flex items-center gap-1">
            {goal.status === "active" && goal.target_value && Number(goal.current_value) > 0 && (
              <form action={bumpGoal.bind(null, goal.id, -1)}>
                <SubmitButton raw className={pillButtonClass} aria-label={`Take one off ${goal.title}`}>
                  −1
                </SubmitButton>
              </form>
            )}
            {goal.status === "active" && goal.target_value && (
              <CelebrateOnSubmit finishes={Number(goal.current_value) + 1 >= Number(goal.target_value)}>
                <form action={bumpGoal.bind(null, goal.id, 1)}>
                  <SubmitButton raw className={pillButtonClass} aria-label={`Add one to ${goal.title}`}>
                    +1
                  </SubmitButton>
                </form>
              </CelebrateOnSubmit>
            )}
            {goal.status === "active" && CHILD_HORIZON[goal.horizon] && (
              <Link href={`/goals/new?parent=${goal.id}`} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-accent transition-colors hover:bg-accent-soft lg:min-h-8">
                <Icon name="plus" size={14} strokeWidth={2.4} />
                Sub-goal
              </Link>
            )}
          </span>
        </div>

        {wrapUp && (
          <CelebrateOnSubmit finishes>
          <form action={setGoalStatus.bind(null, goal.id, "done")} className="mt-3">
            <SubmitButton raw className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-moss-soft px-4 text-sm font-semibold text-moss transition-colors hover:brightness-95 active:scale-[0.98] lg:min-h-10">
              <Icon name="check" size={16} strokeWidth={2.6} />
              Every sub-goal is done. Mark this done?
            </SubmitButton>
          </form>
          </CelebrateOnSubmit>
        )}
      </div>

      {children.length > 0 && (
        <ul className="relative ml-2 mt-2.5 space-y-2.5 border-l-2 border-line-strong/70 pl-3.5 sm:ml-6 sm:pl-5">
          {children.map((c) => (
            <GoalNode key={c.id} goal={c} kids={kids} progress={progress} depth={depth + 1} today={today} />
          ))}
        </ul>
      )}
    </li>
  );
}

function DayPips({ days }: { days: number[] }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {WEEKDAY_NAMES.map((n, i) => (
        <span key={n} className={cn("flex size-5 items-center justify-center rounded-md text-[0.625rem] font-bold", days.includes(i + 1) ? "bg-moss-soft text-moss" : "bg-ink/[0.05] text-faint")}>
          {n[0]}
        </span>
      ))}
    </span>
  );
}

export function GoalsView({ goals, habits, today }: { goals: Goal[]; habits: Habit[]; today: string }) {
  const progress = goalProgress(goals);
  const live = goals.filter((g) => g.status === "active");
  const liveIds = new Set(live.map((g) => g.id));
  // Under an open goal: its open sub-goals and the ones already done (so "2 of 3 done" can be seen); set-aside ones are not shown.
  const kids = new Map<string, Goal[]>();
  const shownUnder = new Set<string>();
  for (const g of goals) {
    if (g.status === "dropped" || !g.parent_id || !liveIds.has(g.parent_id)) continue;
    kids.set(g.parent_id, [...(kids.get(g.parent_id) ?? []), g].sort(byHorizonThenDue));
    shownUnder.add(g.id);
  }
  // A goal whose parent is finished or set aside is shown at the top, so nothing disappears.
  const roots = live.filter((g) => !g.parent_id || !liveIds.has(g.parent_id)).sort(byHorizonThenDue);
  const closed = goals.filter((g) => g.status !== "active" && !shownUnder.has(g.id)).sort(byHorizonThenDue);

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
            <GoalNode key={g.id} goal={g} kids={kids} progress={progress} depth={0} today={today} />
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
                  <span className="min-w-0">
                    <span className={cn("block break-words font-medium", g.status === "dropped" && "text-faint line-through")}>{g.title}</span>
                    <span className="block text-xs text-faint">{goalWhen(g)}</span>
                  </span>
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

import type { Metadata } from "next";
import Link from "next/link";
import { bumpGoal } from "@/app/actions";
import { Card, Chip, EmptyState, LinkButton, PageTitle, ProgressBar } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { shortDay } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { HORIZON_LABEL, goalProgress, percent } from "@/lib/goals";
import { describeCadence } from "@/lib/habits";
import { GOAL_COLUMNS, HABIT_COLUMNS, type Goal, type Habit } from "@/lib/types";

export const metadata: Metadata = { title: "Goals" };

const ORDER = { year: 0, quarter: 1, month: 2 } as const;
const byHorizonThenDue = (a: Goal, b: Goal) => ORDER[a.horizon] - ORDER[b.horizon] || (a.due_date ?? "9").localeCompare(b.due_date ?? "9") || a.title.localeCompare(b.title);

function GoalNode({ goal, kids, progress, depth }: { goal: Goal; kids: Map<string, Goal[]>; progress: Map<string, number>; depth: number }) {
  const children = kids.get(goal.id) ?? [];
  const p = progress.get(goal.id) ?? 0;
  const metric = goal.target_value ? `${Number(goal.current_value)} / ${Number(goal.target_value)}${goal.unit ? ` ${goal.unit}` : ""}` : null;
  return (
    <li>
      <div className={cn("rounded-xl border border-line bg-card p-3 shadow-paper", depth > 0 && "mt-2")}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Chip tone={goal.horizon === "year" ? "accent" : "neutral"}>{HORIZON_LABEL[goal.horizon]}</Chip>
          <Link href={`/goals/${goal.id}`} className="min-w-0 flex-1 break-words font-serif text-lg font-semibold hover:text-accent">
            {goal.title}
          </Link>
          <span className="text-sm font-medium tabular-nums">{percent(p)}</span>
        </div>
        <div className="mt-2">
          <ProgressBar value={p} label={goal.title} tone={goal.status === "done" ? "moss" : "accent"} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          {metric && <span className="tabular-nums">{metric}</span>}
          {goal.due_date && <span>by {shortDay(goal.due_date)}</span>}
          {goal.status === "active" && goal.target_value && (
            <form action={bumpGoal.bind(null, goal.id, 1)}>
              <button type="submit" className="min-h-11 rounded-lg border border-line-strong px-3 text-xs font-medium hover:bg-accent-soft lg:min-h-7" aria-label={`Add one to ${goal.title}`}>
                +1
              </button>
            </form>
          )}
          {goal.status === "active" && goal.horizon !== "month" && (
            <Link href={`/goals/new?parent=${goal.id}`} className="inline-flex min-h-11 items-center text-xs font-medium text-accent hover:underline lg:min-h-7">
              + Sub-goal
            </Link>
          )}
        </div>
      </div>
      {children.length > 0 && (
        <ul className="ml-3 border-l-2 border-line pl-3 sm:ml-5 sm:pl-4">
          {children.map((c) => (
            <GoalNode key={c.id} goal={c} kids={kids} progress={progress} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default async function GoalsPage() {
  const { supabase } = await requireUser();
  const [{ data: goalRows }, { data: habitRows }] = await Promise.all([
    supabase.from("daybook_goals").select(GOAL_COLUMNS),
    supabase.from("daybook_habits").select(HABIT_COLUMNS).is("archived_at", null).order("created_at"),
  ]);
  const goals = (goalRows ?? []) as Goal[];
  const habits = (habitRows ?? []) as Habit[];
  const progress = goalProgress(goals);

  const live = goals.filter((g) => g.status === "active");
  const liveIds = new Set(live.map((g) => g.id));
  const kids = new Map<string, Goal[]>();
  for (const g of live) if (g.parent_id && liveIds.has(g.parent_id)) kids.set(g.parent_id, [...(kids.get(g.parent_id) ?? []), g].sort(byHorizonThenDue));
  // A goal whose parent is finished or set aside is shown at the top, so nothing disappears.
  const roots = live.filter((g) => !g.parent_id || !liveIds.has(g.parent_id)).sort(byHorizonThenDue);
  const closed = goals.filter((g) => g.status !== "active").sort(byHorizonThenDue);

  return (
    <>
      <PageTitle title="Goals" kicker="Long term to this month">
        <LinkButton href="/goals/new" variant="primary">
          New goal
        </LinkButton>
      </PageTitle>

      {roots.length === 0 ? (
        <EmptyState title="Start with one goal for the year">
          Something you would be glad to have done by December. You can break it into quarters and months afterwards.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {roots.map((g) => (
            <GoalNode key={g.id} goal={g} kids={kids} progress={progress} depth={0} />
          ))}
        </ul>
      )}

      <h2 className="mb-2 mt-10 text-2xl">Habits</h2>
      <Card>
        {habits.length === 0 ? (
          <EmptyState title="No habits yet">Small things you repeat, like &ldquo;walk 3× a week&rdquo; or &ldquo;write on weekdays&rdquo;.</EmptyState>
        ) : (
          <ul>
            {habits.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-b-0">
                <div className="min-w-0">
                  <p className="break-words">{h.title}</p>
                  <p className="text-xs text-faint">{describeCadence(h)}</p>
                </div>
                <Link href={`/habits/${h.id}`} className="inline-flex min-h-11 items-center px-2 text-sm text-accent hover:underline lg:min-h-8">
                  Edit
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3">
          <LinkButton href="/habits/new">New habit</LinkButton>
        </div>
      </Card>

      {closed.length > 0 && (
        <details className="mt-8">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-muted">Finished and set aside ({closed.length})</summary>
          <ul className="mt-2 space-y-2">
            {closed.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-sm">
                <Link href={`/goals/${g.id}`} className={cn("min-w-0 break-words hover:text-accent", g.status === "dropped" && "text-faint line-through")}>
                  {g.title}
                </Link>
                <Chip tone={g.status === "done" ? "moss" : "neutral"}>{g.status === "done" ? "Done" : "Set aside"}</Chip>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

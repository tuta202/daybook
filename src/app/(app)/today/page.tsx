import type { Metadata } from "next";
import Link from "next/link";
import { bumpGoal, setGoalStatus, toggleHabit } from "@/app/actions";
import { EmptySlot } from "@/components/empty-slot";
import { TaskRow } from "@/components/task-row";
import { Card, Chip, EmptyState, PageTitle, ProgressBar } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { addDays, longDay, shortDay, weekStart } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { goalProgress, goalsForWeek, percent } from "@/lib/goals";
import { describeCadence, habitsFor } from "@/lib/habits";
import { today } from "@/lib/tz";
import { GOAL_COLUMNS, HABIT_COLUMNS, TASK_COLUMNS, type Goal, type Habit, type HabitLog, type Task } from "@/lib/types";
import { weekDays } from "@/lib/dates";

export const metadata: Metadata = { title: "Today" };

const FOCUS_SLOTS = 3;

export default async function TodayPage() {
  const { supabase } = await requireUser();
  const { day } = await today();
  const week = weekDays(day);

  const [tasksRes, behindRes, goalsRes, habitsRes, logsRes] = await Promise.all([
    supabase.from("daybook_tasks").select(TASK_COLUMNS).eq("day", day).order("created_at"),
    // What was left undone in the last week: offered back, never moved on its own.
    supabase.from("daybook_tasks").select(TASK_COLUMNS).lt("day", day).gte("day", addDays(day, -7)).is("done_at", null).order("day", { ascending: false }).limit(20),
    supabase.from("daybook_goals").select(GOAL_COLUMNS),
    supabase.from("daybook_habits").select(HABIT_COLUMNS).is("archived_at", null).order("created_at"),
    supabase.from("daybook_habit_logs").select("habit_id,day").gte("day", week[0]).lte("day", week[6]),
  ]);

  const tasks = (tasksRes.data ?? []) as Task[];
  const behind = (behindRes.data ?? []) as Task[];
  const goals = (goalsRes.data ?? []) as Goal[];
  const habits = habitsFor(day, (habitsRes.data ?? []) as Habit[], (logsRes.data ?? []) as HabitLog[]);

  const goalById = new Map(goals.map((g) => [g.id, g]));
  const progress = goalProgress(goals);
  const focus = tasks.filter((t) => t.is_focus);
  const others = tasks.filter((t) => !t.is_focus);
  const canPin = focus.length < FOCUS_SLOTS;
  const focusDone = focus.filter((t) => t.done_at).length;
  const serves = [...new Set(tasks.map((t) => t.goal_id).filter((id): id is string => Boolean(id)))].map((id) => goalById.get(id)).filter((g): g is Goal => Boolean(g));
  const habitsOpen = habits.filter((h) => h.state === "open").length;
  const weekGoals = goalsForWeek(goals, day);
  const thisWeekStart = weekStart(day);

  return (
    <>
      <PageTitle title={longDay(day)} kicker="Today">
        {focus.length > 0 && (
          <p className="text-sm text-muted">
            {focusDone} of {focus.length} focus {focus.length === 1 ? "task" : "tasks"} done
          </p>
        )}
      </PageTitle>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="lg:col-start-1">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl">This week</h2>
            <Link href="/goals/new?horizon=week" className="inline-flex min-h-11 items-center text-sm font-medium text-accent hover:underline lg:min-h-8">
              + Week goal
            </Link>
          </div>
          {weekGoals.length === 0 ? (
            <p className="text-sm text-muted">No goal for this week yet.</p>
          ) : (
            <ul className="space-y-3">
              {weekGoals.map((g) => {
                const p = progress.get(g.id) ?? 0;
                const late = g.due_date !== null && g.due_date < thisWeekStart;
                return (
                  <li key={g.id}>
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <Link href={`/goals/${g.id}`} className="break-words text-base font-medium hover:text-accent">
                          {g.title}
                        </Link>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-faint">
                          {g.target_value ? <span className="tabular-nums">{Number(g.current_value)} / {Number(g.target_value)}{g.unit ? ` ${g.unit}` : ""}</span> : null}
                          {g.due_date && <span>by {shortDay(g.due_date)}</span>}
                          {late && <Chip tone="accent">from an earlier week</Chip>}
                        </p>
                      </div>
                      {g.target_value ? (
                        <form action={bumpGoal.bind(null, g.id, 1)}>
                          <button type="submit" aria-label={`Add one to ${g.title}`} className="min-h-11 rounded-lg border border-line-strong px-3 text-xs font-medium hover:bg-accent-soft lg:min-h-8">
                            +1
                          </button>
                        </form>
                      ) : null}
                      <form action={setGoalStatus.bind(null, g.id, "done")}>
                        <button type="submit" aria-label={`Mark done: ${g.title}`} className="min-h-11 rounded-lg border border-line-strong px-3 text-xs font-medium hover:bg-moss-soft hover:text-moss lg:min-h-8">
                          Done
                        </button>
                      </form>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex-1"><ProgressBar value={p} label={g.title} /></div>
                      <span className="w-9 text-right text-xs tabular-nums text-faint">{percent(p)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-start-1">
          <h2 className="mb-2 text-xl">The {FOCUS_SLOTS} that matter</h2>
          <ul>
            {focus.map((t) => (
              <TaskRow key={t.id} task={t} goalTitle={t.goal_id ? goalById.get(t.goal_id)?.title : undefined} canPin={false} />
            ))}
            {Array.from({ length: Math.max(0, FOCUS_SLOTS - focus.length) }, (_, i) => (
              <EmptySlot key={i} n={focus.length + i + 1} />
            ))}
          </ul>
        </Card>

        <Card className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <h2 className="mb-1 text-xl">Habits</h2>
          {habits.length === 0 ? (
            <EmptyState title="No habits yet">
              <Link href="/habits/new" className="text-accent underline">
                Add one
              </Link>{" "}
              like &ldquo;walk 3× a week&rdquo;.
            </EmptyState>
          ) : (
            <>
              <p className="mb-2 text-sm text-muted">{habitsOpen === 0 ? "Nothing left for today." : `${habitsOpen} to do today.`}</p>
              <ul>
                {habits.map(({ habit, state, doneThisWeek }) => (
                  <li key={habit.id} className="flex items-center gap-1 border-b border-line last:border-b-0">
                    <form action={toggleHabit.bind(null, habit.id, day, state !== "done")}>
                      <button
                        type="submit"
                        role="checkbox"
                        aria-checked={state === "done"}
                        aria-label={`${state === "done" ? "Undo" : "Log"}: ${habit.title}`}
                        className="flex size-11 items-center justify-center lg:size-9"
                      >
                        <span className={cn("flex size-6 items-center justify-center rounded-md border-2", state === "done" ? "border-moss bg-moss text-card" : state === "open" ? "border-line-strong" : "border-line")}>
                          {state === "done" && (
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                              <path d="m5 12.5 4.5 4.5L19 7.5" />
                            </svg>
                          )}
                        </span>
                      </button>
                    </form>
                    <div className={cn("min-w-0 flex-1 py-2", (state === "rest" || state === "met") && "text-faint")}>
                      <p className="break-words text-base">{habit.title}</p>
                      <p className="text-xs text-faint">
                        {doneThisWeek}/{habit.per_week} this week · {describeCadence(habit)}
                        {state === "rest" && " · rest day"}
                        {state === "met" && " · week met"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card className="lg:col-start-1">
          <h2 className="mb-1 text-xl">Also today</h2>
          {others.length === 0 ? (
            <p className="py-2 text-sm text-muted">Nothing else planned. Press <kbd className="rounded border border-line-strong px-1.5 text-xs">N</kbd> or tap + to add a task.</p>
          ) : (
            <ul>
              {others.map((t) => (
                <TaskRow key={t.id} task={t} goalTitle={t.goal_id ? goalById.get(t.goal_id)?.title : undefined} canPin={canPin} />
              ))}
            </ul>
          )}
        </Card>

        {serves.length > 0 && (
          <Card className="lg:col-start-2 lg:self-start">
            <h2 className="mb-3 text-xl">What today moves forward</h2>
            <ul className="space-y-3">
              {serves.map((g) => (
                <li key={g.id}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <Link href={`/goals/${g.id}`} className="min-w-0 truncate font-medium hover:text-accent">
                      {g.title}
                    </Link>
                    <span className="text-faint">{percent(progress.get(g.id) ?? 0)}</span>
                  </div>
                  <ProgressBar value={progress.get(g.id) ?? 0} label={g.title} />
                </li>
              ))}
            </ul>
          </Card>
        )}

        {behind.length > 0 && (
          <Card className="lg:col-start-1">
            <h2 className="mb-1 text-xl">Left over from earlier</h2>
            <p className="mb-2 text-sm text-muted">Bring back what still matters. The rest can go.</p>
            <ul>
              {behind.map((t) => (
                <TaskRow key={t.id} task={t} goalTitle={t.goal_id ? goalById.get(t.goal_id)?.title : undefined} canPin={false} carried />
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

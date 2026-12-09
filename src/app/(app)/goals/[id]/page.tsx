import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { bumpGoal, setGoalStatus } from "@/app/actions";
import { AddTaskButton } from "@/components/empty-slot";
import { Icon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { TaskRow } from "@/components/task-row";
import { Card, CardHeader, Chip, HorizonChip, LinkButton, PageTitle, ProgressBar, ProgressRing, pillButtonClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { addDays, daysBetween, shortDay, weekDays, weekStart } from "@/lib/dates";
import { CHILD_HORIZON, compareGoals, goalProgress, goalWhen, percent } from "@/lib/goals";
import { describeCadence } from "@/lib/habits";
import { dayWords } from "@/lib/tasks";
import { today } from "@/lib/tz";
import { GOAL_COLUMNS, HABIT_COLUMNS, TASK_COLUMNS, type Goal, type Habit, type HabitLog, type Task } from "@/lib/types";

export const metadata: Metadata = { title: "Goal" };

const WEEKS_SHOWN = 8;
const DONE_SHOWN = 8;

/** The goal and every goal below it. */
function subtreeIds(rootId: string, goals: Goal[]): Set<string> {
  const ids = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const g of goals) {
      if (g.parent_id && ids.has(g.parent_id) && !ids.has(g.id)) {
        ids.add(g.id);
        grew = true;
      }
    }
  }
  return ids;
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-0">
      <p className="font-serif text-2xl font-semibold tabular-nums leading-none">{value}</p>
      <p className="mt-1 text-xs font-medium text-muted">{label}</p>
    </div>
  );
}

export default async function GoalOverviewPage({ params }: PageProps<"/goals/[id]">) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { supabase } = await requireUser();
  const [{ data: goalRows }, { day }] = await Promise.all([supabase.from("daybook_goals").select(GOAL_COLUMNS), today()]);
  const goals = (goalRows ?? []) as Goal[];
  const goal = goals.find((g) => g.id === id);
  if (!goal) notFound();

  // Everything under a goal counts toward it: a year goal shows the tasks and habits of its quarters, months and weeks too.
  const ids = [...subtreeIds(id, goals)];
  const week = weekDays(day);
  const [{ data: taskRows }, { data: habitRows }, { data: logRows }] = await Promise.all([
    supabase.from("daybook_tasks").select(TASK_COLUMNS).in("goal_id", ids).order("day", { ascending: false }).limit(400),
    supabase.from("daybook_habits").select(HABIT_COLUMNS).in("goal_id", ids).is("archived_at", null).order("created_at"),
    supabase.from("daybook_habit_logs").select("habit_id,day").gte("day", week[0]).lte("day", week[6]),
  ]);
  const tasks = (taskRows ?? []) as Task[];
  const habits = (habitRows ?? []) as Habit[];
  const logs = (logRows ?? []) as HabitLog[];

  const byId = new Map(goals.map((g) => [g.id, g]));
  const progress = goalProgress(goals);
  const p = progress.get(goal.id) ?? 0;
  const parent = goal.parent_id ? byId.get(goal.parent_id) : undefined;
  const children = goals.filter((g) => g.parent_id === goal.id).sort(compareGoals);
  const isDone = goal.status === "done";
  const active = goal.status === "active";
  const metric = goal.target_value ? `${Number(goal.current_value)} / ${Number(goal.target_value)}${goal.unit ? ` ${goal.unit}` : ""}` : null;

  const open = tasks.filter((t) => !t.done_at).sort((a, b) => a.day.localeCompare(b.day));
  const finished = tasks.filter((t) => t.done_at).sort((a, b) => b.day.localeCompare(a.day));
  const lastDone = finished.find((t) => t.day <= day)?.day;
  const quietFor = lastDone ? daysBetween(lastDone, day) : null;

  // Tasks finished per week, newest last. Counted on the day each task was planned for, like the weekly review does.
  const thisMonday = weekStart(day);
  const weeks = Array.from({ length: WEEKS_SHOWN }, (_, i) => {
    const start = addDays(thisMonday, -7 * (WEEKS_SHOWN - 1 - i));
    const end = addDays(start, 6);
    return { start, done: finished.filter((t) => t.day >= start && t.day <= end).length };
  });
  const peak = Math.max(1, ...weeks.map((w) => w.done));

  // A task that belongs to a goal below this one says which.
  const tag = (t: Task) => {
    const g = t.goal_id && t.goal_id !== goal.id ? byId.get(t.goal_id) : undefined;
    return g ? { title: g.title, horizon: g.horizon } : undefined;
  };
  const when = (t: Task, prefix = "") => `${prefix}${t.day < day && !t.done_at ? "Left over from " : ""}${dayWords(t.day, day)}`;

  return (
    <div className="mx-auto max-w-3xl animate-rise space-y-6">
      <PageTitle
        title={goal.title}
        back={parent ? { href: `/goals/${parent.id}`, label: parent.title } : { href: "/goals", label: "Goals" }}
        kicker={
          <span className="inline-flex flex-wrap items-center gap-2">
            <HorizonChip horizon={goal.horizon} label={goalWhen(goal)} />
            {isDone && <Chip tone="moss">Done</Chip>}
            {goal.status === "dropped" && <Chip>Set aside</Chip>}
          </span>
        }
      >
        <span className="flex flex-wrap items-center gap-2">
          {active && CHILD_HORIZON[goal.horizon] && (
            <LinkButton href={`/goals/new?parent=${goal.id}`}>
              <Icon name="plus" size={18} strokeWidth={2.4} />
              Sub-goal
            </LinkButton>
          )}
          {active ? (
            <form action={setGoalStatus.bind(null, goal.id, "done")}>
              <SubmitButton variant="soft">
                <Icon name="check" size={18} strokeWidth={2.4} />
                Mark as done
              </SubmitButton>
            </form>
          ) : (
            <form action={setGoalStatus.bind(null, goal.id, "active")}>
              <SubmitButton variant="secondary">Reopen</SubmitButton>
            </form>
          )}
          <LinkButton href={`/goals/${goal.id}/edit`}>
            <Icon name="edit" size={17} />
            Edit
          </LinkButton>
        </span>
      </PageTitle>

      {/* Where it stands */}
      <Card className="space-y-5">
        <div className="flex items-center gap-4 sm:gap-6">
          <ProgressRing value={p} size={84} stroke={7} tone={isDone ? "moss" : goal.horizon} label={`${percent(p)} of ${goal.title}`}>
            <span className="text-lg font-bold tabular-nums">
              {Math.round(p * 100)}
              <span className="text-xs font-semibold text-faint">%</span>
            </span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            {metric ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <p className="font-serif text-2xl font-semibold tabular-nums">{metric}</p>
                {active && (
                  <span className="flex items-center gap-1">
                    {Number(goal.current_value) > 0 && (
                      <form action={bumpGoal.bind(null, goal.id, -1)}>
                        <SubmitButton raw className={pillButtonClass} aria-label={`Take one off ${goal.title}`}>
                          −1
                        </SubmitButton>
                      </form>
                    )}
                    <form action={bumpGoal.bind(null, goal.id, 1)}>
                      <SubmitButton raw className={pillButtonClass} aria-label={`Add one to ${goal.title}`}>
                        +1
                      </SubmitButton>
                    </form>
                  </span>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted">
                {children.length > 0 ? `Progress is the average of the ${children.length} ${children.length === 1 ? "goal" : "goals"} below it.` : "No number to reach. "}
                {children.length === 0 && (
                  <Link href={`/goals/${goal.id}/edit`} className="font-semibold text-accent underline-offset-4 hover:underline">
                    Add one
                  </Link>
                )}
              </p>
            )}
            <div className="mt-3">
              <ProgressBar value={p} tone={isDone ? "moss" : goal.horizon} label={`${percent(p)} of ${goal.title}`} />
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-4 gap-3 border-t border-line pt-4">
          <Stat value={open.length} label="Tasks open" />
          <Stat value={finished.length} label="Tasks done" />
          <Stat value={habits.length} label={habits.length === 1 ? "Habit" : "Habits"} />
          <Stat value={children.length} label={children.length === 1 ? "Sub-goal" : "Sub-goals"} />
        </dl>

        {active && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent-soft/60 px-4 py-3 text-sm">
            <p className="min-w-0 text-ink">
              {quietFor === null ? "Nothing has been finished for this goal yet. A small first step is enough." : quietFor >= 14 ? `Nothing finished for this goal in ${quietFor} days. Pick one small next step.` : `Last task finished ${quietFor === 0 ? "today" : quietFor === 1 ? "yesterday" : `${quietFor} days ago`}.`}
            </p>
            <AddTaskButton goalId={goal.id}>Add a task</AddTaskButton>
          </div>
        )}
      </Card>

      {/* Rhythm */}
      {finished.length > 0 && (
        <Card>
          <CardHeader title="Rhythm" hint={`Tasks finished each week, the last ${WEEKS_SHOWN} weeks`} />
          <div className="flex h-28 items-end gap-2 sm:gap-3" role="img" aria-label={`Tasks finished per week: ${weeks.map((w) => `week of ${shortDay(w.start)}, ${w.done}`).join("; ")}`}>
            {weeks.map((w, i) => (
              <div key={w.start} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-xs font-semibold tabular-nums text-muted">{w.done > 0 ? w.done : ""}</span>
                <div
                  className={`w-full rounded-lg ${i === WEEKS_SHOWN - 1 ? "bg-accent" : "bg-moss/70"} ${w.done === 0 ? "opacity-30" : ""}`}
                  style={{ height: w.done === 0 ? "0.25rem" : `${Math.max(12, Math.round((w.done / peak) * 100))}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2 sm:gap-3 text-center text-[0.6875rem] font-medium text-faint" aria-hidden>
            {weeks.map((w) => (
              <span key={w.start} className="min-w-0 flex-1 truncate">
                {shortDay(w.start)}
              </span>
            ))}
          </div>
        </Card>
      )}

      {/* Sub-goals */}
      {children.length > 0 && (
        <Card>
          <CardHeader title="Sub-goals" />
          <ul className="-mx-2 space-y-1">
            {children.map((c) => {
              const cp = progress.get(c.id) ?? 0;
              return (
                <li key={c.id}>
                  <Link href={`/goals/${c.id}`} className="flex items-center gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-sunken">
                    <div className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <HorizonChip horizon={c.horizon} label={goalWhen(c)} />
                        {c.status === "done" && <Chip tone="moss">Done</Chip>}
                        {c.status === "dropped" && <Chip>Set aside</Chip>}
                      </span>
                      <p className="mt-1.5 break-words font-medium leading-snug">{c.title}</p>
                      <div className="mt-2">
                        <ProgressBar value={cp} size="sm" tone={c.status === "done" ? "moss" : c.horizon} label={`${percent(cp)} of ${c.title}`} />
                      </div>
                    </div>
                    <span className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums text-muted">{percent(cp)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {/* Habits */}
      {habits.length > 0 && (
        <Card>
          <CardHeader title="Habits" hint="What you repeat for this goal" />
          <ul className="-mx-2">
            {habits.map((h) => {
              const done = logs.filter((l) => l.habit_id === h.id).length;
              return (
                <li key={h.id}>
                  <Link href={`/habits/${h.id}`} className="flex items-center gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-sunken" aria-label={`Edit habit: ${h.title}`}>
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-moss/15 text-moss">
                      <Icon name="repeat" size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-medium leading-snug">{h.title}</span>
                      <span className="block text-xs text-faint">{describeCadence(h)}</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-muted">
                      {Math.min(done, h.per_week)}/{h.per_week} <span className="font-medium text-faint">this week</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {/* Tasks */}
      <Card>
        <CardHeader title="Open tasks" hint={open.length === 0 ? undefined : `${open.length} to do`} action={active ? <AddTaskButton goalId={goal.id}>Add</AddTaskButton> : undefined} />
        {open.length === 0 ? (
          <p className="text-sm text-muted">Nothing open for this goal.</p>
        ) : (
          <ul className="-mx-1 sm:-mx-2">
            {open.map((t) => (
              <TaskRow key={t.id} task={t} goal={tag(t)} canPin={false} carried={t.day < day} today={day} when={when(t)} />
            ))}
          </ul>
        )}
      </Card>

      {finished.length > 0 && (
        <Card>
          <CardHeader title="Finished" hint={finished.length > DONE_SHOWN ? `The latest ${DONE_SHOWN} of ${finished.length}` : undefined} />
          <ul className="-mx-1 sm:-mx-2">
            {finished.slice(0, DONE_SHOWN).map((t) => (
              <TaskRow key={t.id} task={t} goal={tag(t)} canPin={false} today={day} when={when(t, "Done ")} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

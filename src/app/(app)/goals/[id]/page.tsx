import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { GoalActions } from "@/components/goal/goal-actions";
import { GoalHabitList, GoalTaskList, SubGoalList } from "@/components/goal/goal-lists";
import { GoalProgressCard } from "@/components/goal/goal-progress-card";
import { RhythmCard } from "@/components/goal/rhythm-card";
import { Chip, HorizonChip, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/read";
import { daysBetween, weekDays } from "@/lib/dates";
import { compareGoals, goalProgress, goalWhen, subtreeIds, weeklyDone } from "@/lib/goals";
import { today } from "@/lib/tz";
import { GOAL_COLUMNS, HABIT_COLUMNS, TASK_COLUMNS, type Goal, type Habit, type HabitLog, type Task } from "@/lib/types";

export const metadata: Metadata = { title: "Goal" };

const WEEKS_SHOWN = 8;
const DONE_SHOWN = 8;

export default async function GoalOverviewPage({ params }: PageProps<"/goals/[id]">) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { supabase } = await requireUser();
  const [goalRows, { day }] = await Promise.all([read(supabase.from("daybook_goals").select(GOAL_COLUMNS)), today()]);
  const goals = (goalRows ?? []) as Goal[];
  const goal = goals.find((g) => g.id === id);
  if (!goal) notFound();

  // Everything under a goal counts toward it: a year goal shows the tasks and habits of its quarters, months and weeks too.
  const ids = [...subtreeIds(id, goals)];
  const week = weekDays(day);
  const [taskRows, habitRows, logRows] = await Promise.all([
    read(supabase.from("daybook_tasks").select(TASK_COLUMNS).in("goal_id", ids).order("day", { ascending: false }).limit(400)),
    read(supabase.from("daybook_habits").select(HABIT_COLUMNS).in("goal_id", ids).is("archived_at", null).order("created_at")),
    read(supabase.from("daybook_habit_logs").select("habit_id,day").gte("day", week[0]).lte("day", week[6])),
  ]);
  const tasks = (taskRows ?? []) as Task[];
  const habits = (habitRows ?? []) as Habit[];
  const logs = (logRows ?? []) as HabitLog[];

  const byId = new Map(goals.map((g) => [g.id, g]));
  const progress = goalProgress(goals);
  const parent = goal.parent_id ? byId.get(goal.parent_id) : undefined;
  const children = goals.filter((g) => g.parent_id === goal.id).sort(compareGoals);
  const open = tasks.filter((t) => !t.done_at).sort((a, b) => a.day.localeCompare(b.day));
  const finished = tasks.filter((t) => t.done_at).sort((a, b) => b.day.localeCompare(a.day));
  const lastDone = finished.find((t) => t.day <= day)?.day;
  const tags = new Map(
    tasks.map((t) => {
      const g = t.goal_id && t.goal_id !== goal.id ? byId.get(t.goal_id) : undefined;
      return [t.id, g ? { title: g.title, horizon: g.horizon } : undefined];
    }),
  );

  return (
    <div className="mx-auto max-w-3xl animate-rise space-y-6">
      <PageTitle
        title={goal.title}
        back={parent ? { href: `/goals/${parent.id}`, label: parent.title } : { href: "/goals", label: "Goals" }}
        kicker={
          <span className="inline-flex flex-wrap items-center gap-2">
            <HorizonChip horizon={goal.horizon} label={goalWhen(goal)} />
            {goal.status === "done" && <Chip tone="moss">Done</Chip>}
            {goal.status === "dropped" && <Chip>Set aside</Chip>}
          </span>
        }
      >
        <GoalActions goal={goal} />
      </PageTitle>

      <GoalProgressCard
        goal={goal}
        progress={progress.get(goal.id) ?? 0}
        counts={{ open: open.length, done: finished.length, habits: habits.length, children: children.length }}
        quietFor={lastDone ? daysBetween(lastDone, day) : null}
      />
      {finished.length > 0 && <RhythmCard weeks={weeklyDone(finished, day, WEEKS_SHOWN)} />}
      {children.length > 0 && <SubGoalList goals={children} progress={progress} />}
      {habits.length > 0 && <GoalHabitList habits={habits} logs={logs} />}
      <GoalTaskList
        title="Open tasks"
        hint={open.length ? `${open.length} to do` : undefined}
        tasks={open}
        tags={tags}
        today={day}
        empty="Nothing open for this goal."
        addFor={goal.status === "active" ? goal.id : undefined}
      />
      {finished.length > 0 && (
        <GoalTaskList title="Finished" hint={finished.length > DONE_SHOWN ? `The latest ${DONE_SHOWN} of ${finished.length}` : undefined} tasks={finished.slice(0, DONE_SHOWN)} tags={tags} today={day} />
      )}
    </div>
  );
}

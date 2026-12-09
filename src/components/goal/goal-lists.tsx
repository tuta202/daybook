import Link from "next/link";
import { Icon } from "@/components/icons";
import { TaskRow } from "@/components/task-row";
import { AddTaskButton } from "@/components/empty-slot";
import { Card, CardHeader, Chip, HorizonChip, ProgressBar } from "@/components/ui";
import { goalWhen, percent } from "@/lib/goals";
import { describeCadence } from "@/lib/habits";
import { dayWords } from "@/lib/tasks";
import type { Goal, Habit, HabitLog, Horizon, Task } from "@/lib/types";

export function SubGoalList({ goals, progress }: { goals: Goal[]; progress: Map<string, number> }) {
  return (
    <Card>
      <CardHeader title="Sub-goals" />
      <ul className="-mx-2 space-y-1">
        {goals.map((c) => {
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
  );
}

export function GoalHabitList({ habits, logs }: { habits: Habit[]; logs: HabitLog[] }) {
  return (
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
  );
}

type Tag = { title: string; horizon: Horizon } | undefined;

/** `tags` names the sub-goal a task belongs to, when it is not the goal on screen. */
export function GoalTaskList({
  title,
  hint,
  tasks,
  tags,
  today,
  empty,
  addFor,
}: {
  title: string;
  hint?: string;
  tasks: Task[];
  tags: Map<string, Tag>;
  today: string;
  empty?: string;
  addFor?: string;
}) {
  const when = (t: Task) => `${t.done_at ? "Done " : t.day < today ? "Left over from " : ""}${dayWords(t.day, today)}`;
  return (
    <Card>
      <CardHeader title={title} hint={hint} action={addFor ? <AddTaskButton goalId={addFor}>Add</AddTaskButton> : undefined} />
      {tasks.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="-mx-1 sm:-mx-2">
          {tasks.map((t) => (
            <TaskRow key={t.id} task={t} goal={tags.get(t.id)} canPin={false} carried={!t.done_at && t.day < today} today={today} when={when(t)} />
          ))}
        </ul>
      )}
    </Card>
  );
}

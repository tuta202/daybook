import Link from "next/link";
import { DayScroll } from "@/components/day-scroll";
import { Icon } from "@/components/icons";
import { Chip } from "@/components/ui";
import { cn } from "@/lib/cn";
import { longDay, shortDay } from "@/lib/dates";
import { doneOnOtherDay, sortDayTasks } from "@/lib/review";
import type { Goal, Habit, HabitLog, Task } from "@/lib/types";

function GoalName({ task, goals }: { task: Task; goals: Map<string, Goal> }) {
  const goal = task.goal_id ? goals.get(task.goal_id) : undefined;
  if (!goal) return null;
  return (
    <Link href={`/goals/${goal.id}`} className="-my-2 shrink-0 py-2 text-xs font-medium text-faint transition-colors hover:text-accent">
      {goal.title}
    </Link>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-faint">{children}</h4>;
}

/**
 * What one day of the week held: what got finished (first, and the most visible), the habits ticked, then what was planned and not
 * finished. Everything is grouped by the day a task was planned for, the same way as the bars above it; a task finished on another day
 * says so. It only shows: nothing here changes a task.
 */
export function DayDetail({ day, today, tz, tasks, goals, habits, logs }: { day: string; today: string; tz: string; tasks: Task[]; goals: Goal[]; habits: Habit[]; logs: HabitLog[] }) {
  const byGoal = new Map(goals.map((g) => [g.id, g]));
  const mine = tasks.filter((t) => t.day === day);
  const { done, open } = sortDayTasks(mine);
  const future = day > today;
  const ticked = habits.filter((h) => logs.some((l) => l.habit_id === h.id && l.day === day));

  const summary = mine.length === 0 ? "Nothing planned" : future ? `${mine.length} planned` : `${done.length} of ${mine.length} done`;

  return (
    <div id="day-detail" className="mt-6 border-t border-line pt-5" aria-labelledby="day-detail-title">
      <DayScroll day={day} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 id="day-detail-title" className="flex flex-wrap items-center gap-2 text-lg font-semibold">
          {longDay(day)}
          {day === today && <Chip tone="accent">Today</Chip>}
        </h3>
        <p className="text-sm font-medium text-muted">{summary}</p>
      </div>

      <div className="space-y-5">
        {done.length > 0 && (
          <section>
            <Label>{future ? "Done" : "Finished"} · {done.length}</Label>
            <ul className="space-y-1">
              {done.map((t) => {
                const late = doneOnOtherDay(t, tz);
                return (
                  <li key={t.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-moss text-on-accent" aria-hidden>
                      <Icon name="check" size={14} strokeWidth={3} />
                    </span>
                    <span className="min-w-0 flex-1 break-words font-medium">
                      {t.title}
                      {t.is_focus && (
                        <>
                          <Icon name="star" size={14} className="ml-1.5 inline-block -translate-y-px text-accent" />
                          <span className="sr-only"> (one of the 3 that mattered)</span>
                        </>
                      )}
                    </span>
                    {late && <span className="shrink-0 text-xs text-faint">done {shortDay(late)}</span>}
                    <GoalName task={t} goals={byGoal} />
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {!future && mine.length > 0 && done.length === 0 && <p className="text-sm text-muted">Nothing was finished this day.</p>}

        {ticked.length > 0 && (
          <section>
            <Label>Habits · {ticked.length}</Label>
            <ul className="space-y-1">
              {ticked.map((h) => (
                <li key={h.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-moss-soft text-moss" aria-hidden>
                    <Icon name="repeat" size={14} />
                  </span>
                  <span className="min-w-0 flex-1 break-words font-medium">{h.title}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {open.length > 0 && (
          <section>
            <Label>{future ? "Planned" : "Not finished"} · {open.length}</Label>
            <ul className="space-y-1">
              {open.map((t) => (
                <li key={t.id} className={cn("flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm", !future && "text-muted")}>
                  <span className="size-6 shrink-0 p-[5px]" aria-hidden>
                    <span className="block size-full rounded-full border-2 border-line-strong" />
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    {t.title}
                    {t.is_focus && (
                      <>
                        <Icon name="star" size={13} className="ml-1.5 inline-block -translate-y-px text-faint" />
                        <span className="sr-only"> (one of the 3 that mattered)</span>
                      </>
                    )}
                  </span>
                  <GoalName task={t} goals={byGoal} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {mine.length === 0 && ticked.length === 0 && (
          <p className="text-sm text-muted">{future ? "Nothing planned for this day yet." : "Nothing was planned or ticked on this day."}</p>
        )}
      </div>
    </div>
  );
}

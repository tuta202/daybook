import { todayIn } from "@/lib/dates";

/**
 * The day of the week the "Look back" page shows in detail: the one asked for (when it is in this week), else today (when this is the
 * current week), else the last day that had something planned, else the first day.
 */
export function pickDay({ days, requested, today, planned }: { days: readonly string[]; requested?: string | null; today: string; planned: (day: string) => number }): string {
  if (requested && days.includes(requested)) return requested;
  if (days.includes(today)) return today;
  for (let i = days.length - 1; i >= 0; i--) if (planned(days[i]) > 0) return days[i];
  return days[0];
}

/**
 * The calendar day (in the person's own time zone) a task was finished on, when that is not the day it was planned for; else null.
 * Everything on the page is grouped by the planned day, so a task done late is shown where it was planned, with this day beside it.
 */
export function doneOnOtherDay(task: { day: string; done_at: string | null }, tz: string): string | null {
  if (!task.done_at) return null;
  const finished = todayIn(tz, new Date(task.done_at));
  return finished === task.day ? null : finished;
}

/** Finished first (in the order they were finished), then the rest in the order they came (the database's order of the day). */
export function sortDayTasks<T extends { done_at: string | null }>(tasks: readonly T[]): { done: T[]; open: T[] } {
  const done = tasks.filter((t) => t.done_at).sort((a, b) => (a.done_at as string).localeCompare(b.done_at as string));
  const open = tasks.filter((t) => !t.done_at);
  return { done, open };
}

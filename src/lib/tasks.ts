import { PLAN_AHEAD_DAYS, addDays, daysBetween, shortDay, weekdayShort } from "@/lib/dates";

/** How many tasks can be pinned ("the 3 that matter") on one day. The database trigger `daybook_limit_focus` enforces the same number. */
export const FOCUS_LIMIT = 3;

/** A day as people say it: "today", "tomorrow", or "Fri 12 Dec". */
export function dayWords(day: string, todayDay: string): string {
  if (day === todayDay) return "today";
  if (day === addDays(todayDay, 1)) return "tomorrow";
  return `${weekdayShort(day)} ${shortDay(day)}`;
}

/** Where a left-over task comes from and how long it has waited: "From yesterday", "From Sat 5 Dec · 4 days ago". */
export function leftOverWords(day: string, todayDay: string): string {
  const ago = daysBetween(day, todayDay);
  if (ago <= 1) return "From yesterday";
  return `From ${weekdayShort(day)} ${shortDay(day)} · ${ago} days ago`;
}

export type MovePlan = { ok: false; message: string } | { ok: true; same: true; message: string } | { ok: true; same: false; keepPin: boolean; message: string };

/** A done task stays on the day it was done (the week strip and the review count it there). A pin is kept only when the new day has room. */
export function planMove({ task, to, today, pinnedThere }: { task: { day: string; is_focus: boolean; done_at: string | null } | null; to: string; today: string; pinnedThere: number }): MovePlan {
  if (to < today) return { ok: false, message: "That day has already passed." };
  if (to > addDays(today, PLAN_AHEAD_DAYS)) return { ok: false, message: "You can plan up to two weeks ahead." };
  if (!task) return { ok: false, message: "That task is gone." };
  if (task.done_at) return { ok: false, message: "A finished task stays on the day it was done." };
  const where = dayWords(to, today);
  if (task.day === to) return { ok: true, same: true, message: `Already planned for ${where}.` };
  const keepPin = task.is_focus && pinnedThere < FOCUS_LIMIT;
  const dropped = task.is_focus && !keepPin;
  return { ok: true, same: false, keepPin, message: `Moved to ${where}${dropped ? ` · unpinned, ${where} already has ${FOCUS_LIMIT} that matter` : ""}` };
}

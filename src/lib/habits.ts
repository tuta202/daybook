import { isoWeekday, weekDays } from "./dates";
import type { Habit, HabitLog } from "./types";

export const WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function describeCadence(h: Pick<Habit, "per_week" | "days">): string {
  const all = h.days.length === 7;
  const set = [...h.days].sort().join(",");
  if (h.per_week === 7 && all) return "Every day";
  if (set === "1,2,3,4,5" && h.per_week === 5) return "Weekdays";
  if (all) return `${h.per_week}× a week`;
  const names = [...h.days].sort().map((d) => WEEKDAY_NAMES[d - 1]).join(", ");
  return h.per_week >= h.days.length ? names : `${h.per_week}× a week · ${names}`;
}

export type HabitToday = {
  habit: Habit;
  doneToday: boolean;
  doneThisWeek: number;
  /** Not on an allowed weekday (or the week's target is already met and it is not logged today): shown quietly. */
  state: "open" | "done" | "rest" | "met";
};

export function habitsFor(day: string, habits: Habit[], logs: HabitLog[]): HabitToday[] {
  const week = new Set(weekDays(day));
  return habits
    .filter((h) => !h.archived_at)
    .map((habit) => {
      const mine = logs.filter((l) => l.habit_id === habit.id && week.has(l.day));
      const doneToday = mine.some((l) => l.day === day);
      const doneThisWeek = mine.length;
      const allowed = habit.days.includes(isoWeekday(day));
      const state: HabitToday["state"] = doneToday ? "done" : !allowed ? "rest" : doneThisWeek >= habit.per_week ? "met" : "open";
      return { habit, doneToday, doneThisWeek, state };
    });
}

/** Week summary of one habit: how many times it was done against how many were wanted. */
export function weekScore(habit: Habit, logs: HabitLog[], day: string) {
  const week = new Set(weekDays(day));
  const done = logs.filter((l) => l.habit_id === habit.id && week.has(l.day)).length;
  return { done, wanted: habit.per_week, ratio: Math.min(1, done / habit.per_week) };
}

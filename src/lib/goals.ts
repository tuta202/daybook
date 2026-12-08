import { addDays, toIso, weekStart } from "./dates";
import type { Goal, Horizon } from "./types";

export const HORIZON_LABEL: Record<Horizon, string> = { year: "Year", quarter: "Quarter", month: "Month", week: "Week" };
/** What a goal of this horizon may hang under. */
export const PARENT_HORIZON: Record<Horizon, Horizon | null> = { year: null, quarter: "year", month: "quarter", week: "month" };
/** The level below a horizon (what "+ Sub-goal" creates); null at the bottom. */
export const CHILD_HORIZON: Record<Horizon, Horizon | null> = { year: "quarter", quarter: "month", month: "week", week: null };
export const HORIZON_ORDER: Record<Horizon, number> = { year: 0, quarter: 1, month: 2, week: 3 };

/** Sunday of the week that contains `day`: where a week goal ends unless you choose otherwise. */
export const weekEnd = (day: string) => addDays(weekStart(day), 6);

/** Last day of the month, quarter or year that contains `day`. */
export function periodEnd(day: string, unit: "month" | "quarter" | "year"): string {
  const [y, m] = day.split("-").map(Number);
  const lastMonth = unit === "month" ? m : unit === "quarter" ? Math.ceil(m / 3) * 3 : 12;
  return toIso(new Date(Date.UTC(y, lastMonth, 0))); // day 0 of the next month is the last day of this one
}

/**
 * The week goals to look at in the week of `day`: active ones that end this week or earlier (an unfinished one from last week stays
 * until you finish or set it aside), and ones without a date. Later weeks stay out of the way until their week comes.
 */
export function goalsForWeek(goals: Goal[], day: string): Goal[] {
  const end = weekEnd(day);
  return goals
    .filter((g) => g.horizon === "week" && g.status === "active" && (!g.due_date || g.due_date <= end))
    .sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9") || a.title.localeCompare(b.title));
}

/** Week goals that belong to the week starting `start` (by their end date), whatever their state: what a weekly review looks at. */
export function weekGoalsOf(goals: Goal[], start: string): Goal[] {
  const end = addDays(start, 6);
  return goals.filter((g) => g.horizon === "week" && g.status !== "dropped" && g.due_date !== null && g.due_date >= start && g.due_date <= end);
}

/** Progress 0..1 of every goal. A number to reach wins; otherwise the average of the goals below it (dropped ones ignored). */
export function goalProgress(goals: Goal[]): Map<string, number> {
  const kids = new Map<string, Goal[]>();
  for (const g of goals) if (g.parent_id) kids.set(g.parent_id, [...(kids.get(g.parent_id) ?? []), g]);
  const out = new Map<string, number>();
  const seen = new Set<string>();
  const calc = (g: Goal): number => {
    const known = out.get(g.id);
    if (known !== undefined) return known;
    if (seen.has(g.id)) return 0; // a loop in the data: stop instead of recursing forever
    seen.add(g.id);
    let p: number;
    if (g.status === "done") p = 1;
    else if (g.target_value && g.target_value > 0) p = Math.min(1, g.current_value / g.target_value);
    else {
      const live = (kids.get(g.id) ?? []).filter((k) => k.status !== "dropped");
      p = live.length ? live.reduce((s, k) => s + calc(k), 0) / live.length : 0;
    }
    out.set(g.id, p);
    return p;
  };
  for (const g of goals) calc(g);
  return out;
}

export const percent = (p: number) => `${Math.round(p * 100)}%`;

/** The goal and everything above it, nearest first: "Read 12 books › Q1 …". */
export function ancestry(goal: Goal, byId: Map<string, Goal>): Goal[] {
  const chain: Goal[] = [];
  let cur: Goal | undefined = goal;
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    chain.push(cur);
    cur = cur.parent_id ? byId.get(cur.parent_id) : undefined;
  }
  return chain;
}

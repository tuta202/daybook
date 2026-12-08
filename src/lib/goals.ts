import { addDays, addMonths, shortDay, toIso, weekStart } from "./dates";
import type { Goal, Horizon } from "./types";

export const HORIZON_LABEL: Record<Horizon, string> = { year: "Year", quarter: "Quarter", month: "Month", week: "Week" };
/** What a goal of this horizon may hang under. */
export const PARENT_HORIZON: Record<Horizon, Horizon | null> = { year: null, quarter: "year", month: "quarter", week: "month" };
/** The level below a horizon (what "+ Sub-goal" creates); null at the bottom. */
export const CHILD_HORIZON: Record<Horizon, Horizon | null> = { year: "quarter", quarter: "month", month: "week", week: null };
export const HORIZON_ORDER: Record<Horizon, number> = { year: 0, quarter: 1, month: 2, week: 3 };

/** Year goals first, then quarters, months, weeks; inside a level the earlier period first, then by title. */
export const compareGoals = (a: Pick<Goal, "horizon" | "due_date" | "title">, b: Pick<Goal, "horizon" | "due_date" | "title">) =>
  HORIZON_ORDER[a.horizon] - HORIZON_ORDER[b.horizon] || (a.due_date ?? "9").localeCompare(b.due_date ?? "9") || a.title.localeCompare(b.title);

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

// ─────────────────────────────── periods ───────────────────────────────
// A goal's `due_date` is the last day of the period it belongs to: a year goal due 2026-12-31 is "2026", a quarter goal due
// 2026-12-31 is "Q4 2026", a month goal "Dec 2026", a week goal the week (Monday to Sunday) that contains the date. There is no
// separate column: the period follows from the horizon and that date, so older goals with any date inside a period still resolve.

const pad = (n: number) => String(n).padStart(2, "0");
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** First day of the period of this horizon that contains `day`. */
export function periodStartOf(h: Horizon, day: string): string {
  const y = day.slice(0, 4);
  const m = Number(day.slice(5, 7));
  if (h === "year") return `${y}-01-01`;
  if (h === "quarter") return `${y}-${pad(Math.floor((m - 1) / 3) * 3 + 1)}-01`;
  if (h === "month") return `${day.slice(0, 7)}-01`;
  return weekStart(day);
}

/** Last day of the period of this horizon that contains `day`. */
export function periodEndOf(h: Horizon, day: string): string {
  if (h === "year") return periodEnd(day, "year");
  if (h === "quarter") return periodEnd(day, "quarter");
  if (h === "month") return periodEnd(day, "month");
  return weekEnd(day);
}

/** "2026", "Q4 2026", "Dec 2026", "7 Dec – 13 Dec"; null when the goal has no date. */
export function periodLabel(h: Horizon, due: string | null): string | null {
  if (!due) return null;
  const y = due.slice(0, 4);
  const m = Number(due.slice(5, 7));
  if (h === "year") return y;
  if (h === "quarter") return `Q${Math.ceil(m / 3)} ${y}`;
  if (h === "month") return `${MONTH_SHORT[m - 1]} ${y}`;
  return `${shortDay(weekStart(due))} – ${shortDay(weekEnd(due))}`;
}

/** What to show next to a goal's title where there is room for one short label: its period, or its level when it has none. */
export const goalWhen = (g: Pick<Goal, "horizon" | "due_date">) => periodLabel(g.horizon, g.due_date) ?? HORIZON_LABEL[g.horizon];

/** Does the parent's period hold this day? A parent without a date holds anything. */
export function periodContains(parent: Pick<Goal, "horizon" | "due_date">, day: string): boolean {
  if (!parent.due_date) return true;
  return periodStartOf(parent.horizon, parent.due_date) <= day && day <= periodEndOf(parent.horizon, parent.due_date);
}

/** The periods to pick from, starting with the current one. `value` is the period's last day. */
export function periodOptions(h: "year" | "quarter" | "month" | "week", today: string, count?: number): { value: string; label: string; meta?: string }[] {
  const n = count ?? { year: 4, quarter: 6, month: 12, week: 8 }[h];
  return Array.from({ length: n }, (_, k) => {
    const anchor = h === "year" ? `${Number(today.slice(0, 4)) + k}-06-15` : h === "quarter" ? addMonths(today, 3 * k) : h === "month" ? addMonths(today.slice(0, 7) + "-01", k) : addDays(today, 7 * k);
    const end = periodEndOf(h, anchor);
    const start = periodStartOf(h, anchor);
    const range = h === "quarter" ? `${MONTH_SHORT[Number(start.slice(5, 7)) - 1]} – ${MONTH_SHORT[Number(end.slice(5, 7)) - 1]}` : undefined;
    const label = h === "week" ? `${k === 0 ? "This week" : k === 1 ? "Next week" : "Week of " + shortDay(start)}` : h === "month" ? `${new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long" }).format(new Date(`${start}T00:00:00Z`))} ${start.slice(0, 4)}` : periodLabel(h, end)!;
    return { value: end, label, meta: h === "week" ? `${shortDay(start)} – ${shortDay(end)}` : range };
  });
}

/** Where a goal's period stands today: over, under way, not begun, or unknown (no date). */
export function periodState(g: Pick<Goal, "horizon" | "due_date">, today: string): "past" | "current" | "future" | "none" {
  if (!g.due_date) return "none";
  if (periodEndOf(g.horizon, g.due_date) < today) return "past";
  if (periodStartOf(g.horizon, g.due_date) > today) return "future";
  return "current";
}

/** Does the goal's period touch the days from `start` to `end`? A goal without a date always does. */
export function periodOverlaps(g: Pick<Goal, "horizon" | "due_date">, start: string, end: string): boolean {
  if (!g.due_date) return true;
  return periodStartOf(g.horizon, g.due_date) <= end && periodEndOf(g.horizon, g.due_date) >= start;
}

/** A number to reach, and it has been reached. */
export const reachedTarget = (g: { target_value: number | null; current_value: number }) => Boolean(g.target_value && g.target_value > 0 && g.current_value >= g.target_value);

// Calendar days are plain "YYYY-MM-DD" strings in the person's own time zone. Arithmetic goes through UTC dates so it never
// shifts with daylight saving or the server's zone.

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDay(s: unknown): s is string {
  if (typeof s !== "string" || !DAY_RE.test(s)) return false;
  return toIso(fromIso(s)) === s;
}

export const fromIso = (s: string) => new Date(`${s}T00:00:00Z`);
export const toIso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(day: string, n: number): string {
  const d = fromIso(day);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
}

/** The same day-of-month `n` months on, clamped to the length of that month (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return toIso(new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))));
}

/** 1 = Monday … 7 = Sunday (ISO). */
export function isoWeekday(day: string): number {
  const w = fromIso(day).getUTCDay();
  return w === 0 ? 7 : w;
}

export const weekStart = (day: string) => addDays(day, 1 - isoWeekday(day));
export const weekDays = (day: string) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));

/** How many days ahead a task can be planned: far enough for next week, near enough that "Coming up" stays a short list. */
export const PLAN_AHEAD_DAYS = 14;

export function isTimeZone(tz: string | undefined): tz is string {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The calendar day it is right now in `tz`. */
export function todayIn(tz: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((fromIso(to).getTime() - fromIso(from).getTime()) / 86_400_000);
}

const fmt = (opts: Intl.DateTimeFormatOptions, day: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts }).format(fromIso(day));
export const longDay = (day: string) => fmt({ weekday: "long", day: "numeric", month: "long" }, day);
export const shortDay = (day: string) => fmt({ day: "numeric", month: "short" }, day);
export const weekdayShort = (day: string) => fmt({ weekday: "short" }, day);

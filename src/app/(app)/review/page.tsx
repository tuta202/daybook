import type { Metadata } from "next";
import Link from "next/link";
import { Card, Chip, EmptyState, PageTitle, ProgressBar } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { addDays, isDay, shortDay, weekDays, weekStart, weekdayShort } from "@/lib/dates";
import { ancestry, goalProgress, percent, weekGoalsOf } from "@/lib/goals";
import { weekScore } from "@/lib/habits";
import { today } from "@/lib/tz";
import { GOAL_COLUMNS, HABIT_COLUMNS, type Goal, type Habit, type HabitLog, type Task } from "@/lib/types";

export const metadata: Metadata = { title: "Review" };

export default async function ReviewPage({ searchParams }: PageProps<"/review">) {
  const { supabase } = await requireUser();
  const { day: todayDay } = await today();
  const q = await searchParams;
  const asked = typeof q.week === "string" && isDay(q.week) ? q.week : todayDay;
  const start = weekStart(asked);
  const days = weekDays(start);
  const end = days[6];
  const isThisWeek = start === weekStart(todayDay);

  const [tasksRes, goalsRes, habitsRes, logsRes] = await Promise.all([
    supabase.from("daybook_tasks").select("id,goal_id,title,day,is_focus,done_at").gte("day", start).lte("day", end),
    supabase.from("daybook_goals").select(GOAL_COLUMNS),
    supabase.from("daybook_habits").select(HABIT_COLUMNS).is("archived_at", null).order("created_at"),
    supabase.from("daybook_habit_logs").select("habit_id,day").gte("day", start).lte("day", end),
  ]);
  const tasks = (tasksRes.data ?? []) as Task[];
  const goals = (goalsRes.data ?? []) as Goal[];
  const habits = (habitsRes.data ?? []) as Habit[];
  const logs = (logsRes.data ?? []) as HabitLog[];

  const perDay = days.map((d) => {
    const mine = tasks.filter((t) => t.day === d);
    return { day: d, planned: mine.length, done: mine.filter((t) => t.done_at).length };
  });
  const maxPlanned = Math.max(1, ...perDay.map((x) => x.planned));
  const focus = tasks.filter((t) => t.is_focus);
  const focusDone = focus.filter((t) => t.done_at).length;
  const doneAll = tasks.filter((t) => t.done_at).length;

  const progress = goalProgress(goals);
  const active = goals.filter((g) => g.status === "active");
  // Which goals the week's finished tasks pushed forward.
  const touched = new Map<string, number>();
  for (const t of tasks) if (t.done_at && t.goal_id) touched.set(t.goal_id, (touched.get(t.goal_id) ?? 0) + 1);
  const weekGoals = weekGoalsOf(goals, start);
  const weekReached = weekGoals.filter((g) => g.status === "done").length;
  // A goal also "moved" when a week goal under it was reached this week, however far down it sits.
  const moved = new Set(touched.keys());
  const byId = new Map(goals.map((g) => [g.id, g]));
  for (const g of weekGoals) if (g.status === "done") for (const a of ancestry(g, byId)) moved.add(a.id);
  const forgotten = active.filter((g) => g.horizon !== "year" && g.horizon !== "week" && !moved.has(g.id));

  return (
    <>
      <PageTitle title="Look back" kicker={`${shortDay(start)} – ${shortDay(end)}`}>
        <nav aria-label="Week" className="flex gap-2 text-sm">
          <Link href={`/review?week=${addDays(start, -7)}`} className="inline-flex min-h-11 items-center rounded-lg border border-line-strong px-3 hover:bg-accent-soft lg:min-h-9">
            ← Earlier
          </Link>
          {!isThisWeek && (
            <Link href={`/review?week=${addDays(start, 7)}`} className="inline-flex min-h-11 items-center rounded-lg border border-line-strong px-3 hover:bg-accent-soft lg:min-h-9">
              Later →
            </Link>
          )}
        </nav>
      </PageTitle>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <h2 className="mb-1 text-xl">
            {doneAll} {doneAll === 1 ? "task" : "tasks"} done
            {focus.length > 0 && <span className="text-muted"> · {focusDone} of {focus.length} focus</span>}
          </h2>
          <div className="mt-4 grid grid-cols-7 items-end gap-2" role="img" aria-label={perDay.map((d) => `${weekdayShort(d.day)}: ${d.done} of ${d.planned} done`).join(", ")}>
            {perDay.map((d) => (
              <div key={d.day} className="flex flex-col items-center gap-1">
                <div className="flex h-24 w-full flex-col justify-end overflow-hidden rounded-lg bg-line/50">
                  <div className="bg-line-strong" style={{ height: `${((d.planned - d.done) / maxPlanned) * 100}%` }} />
                  <div className="bg-moss" style={{ height: `${(d.done / maxPlanned) * 100}%` }} />
                </div>
                <span className="text-xs text-muted">{weekdayShort(d.day)}</span>
                <span className="text-xs tabular-nums text-faint">{d.done}/{d.planned}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-faint">Green is done, grey was planned and not finished.</p>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-1 text-xl">
            Week goals
            {weekGoals.length > 0 && <span className="text-muted"> · {weekReached} of {weekGoals.length} reached</span>}
          </h2>
          {weekGoals.length === 0 ? (
            <EmptyState title="No week goals for this week">
              Set one on <Link href="/goals/new?horizon=week" className="text-accent underline">Goals</Link> and it shows up here.
            </EmptyState>
          ) : (
            <ul className="mt-2 space-y-3">
              {weekGoals.map((g) => (
                <li key={g.id}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <Link href={`/goals/${g.id}`} className="min-w-0 break-words hover:text-accent">{g.title}</Link>
                    <span className="flex items-center gap-2">
                      <Chip tone={g.status === "done" ? "moss" : "neutral"}>{g.status === "done" ? "Reached" : "Not yet"}</Chip>
                      <span className="tabular-nums text-muted">{percent(progress.get(g.id) ?? 0)}</span>
                    </span>
                  </div>
                  <ProgressBar value={progress.get(g.id) ?? 0} label={g.title} tone={g.status === "done" ? "moss" : "accent"} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-2 text-xl">Habits</h2>
          {habits.length === 0 ? (
            <EmptyState title="No habits to show" />
          ) : (
            <ul className="space-y-3">
              {habits.map((h) => {
                const s = weekScore(h, logs, start);
                return (
                  <li key={h.id}>
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate">{h.title}</span>
                      <span className="tabular-nums text-muted">{s.done}/{s.wanted}</span>
                    </div>
                    <ProgressBar value={s.ratio} label={h.title} tone={s.ratio >= 1 ? "moss" : "accent"} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-2 text-xl">Goals</h2>
          {active.length === 0 ? (
            <EmptyState title="No goals yet" />
          ) : (
            <ul className="space-y-3">
              {active.filter((g) => g.horizon === "year" || g.horizon === "quarter" || moved.has(g.id)).sort((a, b) => (touched.get(b.id) ?? 0) - (touched.get(a.id) ?? 0)).slice(0, 8).map((g) => (
                <li key={g.id}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <Link href={`/goals/${g.id}`} className="min-w-0 truncate hover:text-accent">{g.title}</Link>
                    <span className="flex items-center gap-2">
                      {touched.has(g.id) && <Chip tone="moss">{touched.get(g.id)} done</Chip>}
                      <span className="tabular-nums text-muted">{percent(progress.get(g.id) ?? 0)}</span>
                    </span>
                  </div>
                  <ProgressBar value={progress.get(g.id) ?? 0} label={g.title} />
                </li>
              ))}
            </ul>
          )}
          {forgotten.length > 0 && (
            <p className="mt-4 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
              Nothing moved this week for: {forgotten.slice(0, 3).map((g) => g.title).join(", ")}
              {forgotten.length > 3 ? ` and ${forgotten.length - 3} more` : ""}.
            </p>
          )}
        </Card>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <p>
          Your data is yours: <a href="/api/export" className="text-accent underline">download everything as JSON</a>.
        </p>
        {/* The side rail with its own sign-out is desktop only; this is the way out on a phone. */}
        <form action="/auth/signout" method="post">
          <button type="submit" className="min-h-11 rounded-lg border border-line-strong px-4 hover:bg-accent-soft lg:hidden">
            Sign out
          </button>
        </form>
      </div>
    </>
  );
}

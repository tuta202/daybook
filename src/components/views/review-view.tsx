import Link from "next/link";
import { Icon } from "@/components/icons";
import { DayDetail } from "@/components/day-detail";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card, CardHeader, Chip, EmptyState, HORIZON_STYLE, ProgressBar, PageTitle } from "@/components/ui";
import { cn } from "@/lib/cn";
import { addDays, shortDay, weekDays, weekStart, weekdayShort } from "@/lib/dates";
import { ancestry, goalProgress, goalWhen, percent, periodOverlaps, weekGoalsOf } from "@/lib/goals";
import { weekScore } from "@/lib/habits";
import { pickDay } from "@/lib/review";
import type { Goal, Habit, HabitLog, Task } from "@/lib/types";

export type ReviewData = {
  start: string;
  today: string;
  /** The person's time zone (to tell the day a task was finished on). */
  tz: string;
  /** The day asked for in the address, if any; the page picks one when it is missing or outside the week. */
  picked: string | null;
  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  logs: HabitLog[];
};

function Stat({ label, value, of, sub }: { label: string; value: string | number; of?: string | number; sub?: string }) {
  return (
    <div className="rounded-3xl bg-card p-4 shadow-card sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">{label}</p>
      <p className="mt-2 font-serif text-4xl font-semibold leading-none tabular-nums tracking-tight" style={{ fontVariationSettings: '"opsz" 72, "SOFT" 50' }}>
        {value}
        {of !== undefined && <span className="text-xl font-medium text-faint"> / {of}</span>}
      </p>
      {sub && <p className="mt-2 text-xs text-muted">{sub}</p>}
    </div>
  );
}

function WeekNav({ start, isThisWeek }: { start: string; isThisWeek: boolean }) {
  const step = "flex size-11 items-center justify-center rounded-xl text-muted transition-colors hover:bg-ink/5 hover:text-ink active:scale-95 lg:size-9";
  return (
    <nav aria-label="Week" className="flex items-center gap-0.5 rounded-2xl bg-card p-1 shadow-card">
      <Link href={`/review?week=${addDays(start, -7)}`} className={step} aria-label="Earlier week">
        <Icon name="chevronLeft" size={20} />
      </Link>
      {isThisWeek ? (
        <span className="px-3 text-sm font-semibold">This week</span>
      ) : (
        <Link href="/review" className="rounded-xl px-3 py-2 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft">
          Back to this week
        </Link>
      )}
      {isThisWeek ? (
        <span className={cn(step, "opacity-30")} aria-disabled="true">
          <Icon name="chevronRight" size={20} />
        </span>
      ) : (
        <Link href={`/review?week=${addDays(start, 7)}`} className={step} aria-label="Later week">
          <Icon name="chevronRight" size={20} />
        </Link>
      )}
    </nav>
  );
}

export function ReviewView({ data }: { data: ReviewData }) {
  const { tasks, goals, habits, logs } = data;
  const start = weekStart(data.start);
  const days = weekDays(start);
  const end = days[6];
  const isThisWeek = start === weekStart(data.today);

  const perDay = days.map((d) => {
    const mine = tasks.filter((t) => t.day === d);
    return { day: d, planned: mine.length, done: mine.filter((t) => t.done_at).length };
  });
  const maxPlanned = Math.max(1, ...perDay.map((x) => x.planned));
  const selected = pickDay({ days, requested: data.picked, today: data.today, planned: (d) => perDay.find((x) => x.day === d)?.planned ?? 0 });
  const focus = tasks.filter((t) => t.is_focus);
  const focusDone = focus.filter((t) => t.done_at).length;
  const doneAll = tasks.filter((t) => t.done_at).length;

  const progress = goalProgress(goals);
  const active = goals.filter((g) => g.status === "active");
  const touched = new Map<string, number>();
  for (const t of tasks) if (t.done_at && t.goal_id) touched.set(t.goal_id, (touched.get(t.goal_id) ?? 0) + 1);
  const weekGoals = weekGoalsOf(goals, start);
  const weekReached = weekGoals.filter((g) => g.status === "done").length;
  // A goal also "moved" when a week goal under it was reached this week, however far down it sits.
  const moved = new Set(touched.keys());
  const byId = new Map(goals.map((g) => [g.id, g]));
  for (const g of weekGoals) if (g.status === "done") for (const a of ancestry(g, byId)) moved.add(a.id);
  // Only goals whose period includes this week can be "forgotten": a goal for next quarter or one that ended long ago is not behind.
  const inPlay = active.filter((g) => periodOverlaps(g, start, end));
  const forgotten = inPlay.filter((g) => g.horizon !== "year" && g.horizon !== "week" && !moved.has(g.id));

  const scores = habits.map((h) => ({ habit: h, score: weekScore(h, logs, start) }));
  const habitDone = scores.reduce((s, x) => s + Math.min(x.score.done, x.score.wanted), 0);
  const habitWanted = scores.reduce((s, x) => s + x.score.wanted, 0);

  return (
    <div className="animate-rise">
      <PageTitle title="Look back" kicker={`${shortDay(start)} – ${shortDay(end)}`}>
        <WeekNav start={start} isThisWeek={isThisWeek} />
      </PageTitle>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Tasks done" value={doneAll} of={tasks.length} sub={tasks.length ? `${percent(doneAll / tasks.length)} of what you planned` : "Nothing planned"} />
        <Stat label="Focus" value={focusDone} of={focus.length} sub={focus.length ? (focusDone === focus.length ? "Every one done" : "The 3 that mattered") : "No focus tasks"} />
        <Stat label="Week goals" value={weekReached} of={weekGoals.length} sub={weekGoals.length ? "Reached by Sunday" : "None set"} />
        <Stat label="Habits" value={habitWanted ? percent(habitDone / habitWanted) : "–"} sub={habitWanted ? `${habitDone} of ${habitWanted} times` : "No habits"} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Day by day"
            hint="Tasks planned for each day and how many got done. Pick a day to see which."
            action={
              <ul className="flex shrink-0 flex-col items-end gap-1 text-xs font-medium text-muted sm:flex-row sm:items-center sm:gap-4" aria-label="Legend">
                <li className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px] bg-moss" /> Done
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px] bg-line-strong" /> Planned, not finished
                </li>
              </ul>
            }
          />
          {tasks.length === 0 ? (
            <EmptyState title="No tasks this week" icon="inbox">
              Tasks you plan for these days show up here, with how many got done.
            </EmptyState>
          ) : (
          <div className="mt-5 grid grid-cols-7 gap-2 sm:gap-4">
            {perDay.map((d, i) => {
              const undone = d.planned - d.done;
              const label = `${weekdayShort(d.day)} ${shortDay(d.day)}: ${d.done} of ${d.planned} done`;
              const on = d.day === selected;
              return (
                <Link
                  key={d.day}
                  href={`/review?week=${start}&day=${d.day}`}
                  scroll={false}
                  aria-label={`${label}. Show this day`}
                  aria-current={on ? "true" : undefined}
                  className={cn("group relative flex flex-col items-center gap-2 rounded-xl px-0.5 py-2 outline-offset-2 transition-colors sm:px-1", on ? "bg-accent-soft" : "hover:bg-ink/5")}
                >
                  <div className="flex h-32 w-full max-w-11 flex-col justify-end gap-0.5 sm:h-40" aria-hidden>
                    {d.planned === 0 ? (
                      <div className="h-0.5 rounded-full bg-line-strong" />
                    ) : (
                      <>
                        {undone > 0 && <div className="min-h-1 rounded-t-[5px] rounded-b-[2px] bg-line-strong transition-opacity group-hover:opacity-80" style={{ height: `${(undone / maxPlanned) * 100}%` }} />}
                        {d.done > 0 && <div className={cn("min-h-1 rounded-b-[2px] bg-moss transition-opacity group-hover:opacity-90", undone === 0 ? "rounded-t-[5px]" : "rounded-t-[2px]")} style={{ height: `${(d.done / maxPlanned) * 100}%` }} />}
                      </>
                    )}
                  </div>
                  <span className={cn("text-xs font-semibold", d.day === data.today ? "text-accent" : "text-muted")}>{weekdayShort(d.day)}</span>
                  <span className="-mt-1.5 text-xs tabular-nums text-faint">
                    {d.done}/{d.planned}
                  </span>
                  <span
                    role="tooltip"
                    // display:none, not just see-through: an invisible tooltip at the right edge would still make the page scroll sideways on a phone.
                    className={cn(
                      "pointer-events-none absolute -top-2 z-10 hidden w-max max-w-[14rem] -translate-y-full rounded-xl bg-ink px-3 py-1.5 text-xs font-medium text-paper shadow-pop group-hover:block group-focus-visible:block",
                      i < 2 ? "left-0" : i > 4 ? "right-0" : "left-1/2 -translate-x-1/2",
                    )}
                  >
                    {label}
                  </span>
                </Link>
              );
            })}
          </div>
          )}
          {tasks.length > 0 && <DayDetail day={selected} today={data.today} tz={data.tz} tasks={tasks} goals={goals} habits={habits} logs={logs} />}
          <table className="sr-only">
            <caption>Tasks per day</caption>
            <thead>
              <tr>
                <th>Day</th>
                <th>Done</th>
                <th>Planned</th>
              </tr>
            </thead>
            <tbody>
              {perDay.map((d) => (
                <tr key={d.day}>
                  <td>{weekdayShort(d.day)}</td>
                  <td>{d.done}</td>
                  <td>{d.planned}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Week goals" hint={weekGoals.length > 0 ? `${weekReached} of ${weekGoals.length} reached` : undefined} />
          {weekGoals.length === 0 ? (
            <EmptyState title="No week goals for this week" icon="flag">
              Set one on{" "}
              <Link href="/goals/new?horizon=week" className="font-semibold text-accent underline underline-offset-2">
                Goals
              </Link>{" "}
              and it shows up here.
            </EmptyState>
          ) : (
            <ul className="space-y-4">
              {weekGoals.map((g) => (
                <li key={g.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <Link href={`/goals/${g.id}`} className="-my-2 min-w-0 break-words py-2 font-medium transition-colors hover:text-accent">
                      {g.title}
                    </Link>
                    <span className="flex shrink-0 items-center gap-2">
                      <Chip tone={g.status === "done" ? "moss" : "neutral"}>
                        {g.status === "done" && <Icon name="check" size={12} strokeWidth={3} />}
                        {g.status === "done" ? "Reached" : "Not yet"}
                      </Chip>
                      <span className="w-9 text-right font-semibold tabular-nums text-muted">{percent(progress.get(g.id) ?? 0)}</span>
                    </span>
                  </div>
                  <ProgressBar value={progress.get(g.id) ?? 0} label={g.title} tone={g.status === "done" ? "moss" : "week"} size="sm" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Habits" hint={habitWanted ? `${habitDone} of ${habitWanted} times this week` : undefined} />
          {habits.length === 0 ? (
            <EmptyState title="No habits to show" icon="repeat" />
          ) : (
            <ul className="space-y-4">
              {scores.map(({ habit: h, score: s }) => (
                <li key={h.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-medium">{h.title}</span>
                    <span className="flex items-center gap-1.5 font-semibold tabular-nums text-muted">
                      {s.ratio >= 1 && <Icon name="check" size={14} strokeWidth={3} className="text-moss" />}
                      {s.done}/{s.wanted}
                    </span>
                  </div>
                  <ProgressBar value={s.ratio} label={h.title} tone={s.ratio >= 1 ? "moss" : "accent"} size="sm" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Goals" hint="What moved this week" />
          {active.length === 0 ? (
            <EmptyState title="No goals yet" icon="target" />
          ) : (
            <ul className="space-y-4">
              {active
                .filter((g) => moved.has(g.id) || (periodOverlaps(g, start, end) && (g.horizon === "year" || g.horizon === "quarter")))
                .sort((a, b) => (touched.get(b.id) ?? 0) - (touched.get(a.id) ?? 0))
                .slice(0, 8)
                .map((g) => (
                  <li key={g.id}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <Link href={`/goals/${g.id}`} className="-my-2 flex min-w-0 items-center gap-2 py-2 font-medium transition-colors hover:text-accent">
                        <span className={cn("size-2 shrink-0 rounded-full", HORIZON_STYLE[g.horizon].dot)} />
                        <span className="truncate">{g.title}</span>
                        <span className="shrink-0 text-xs font-medium text-faint">{goalWhen(g)}</span>
                      </Link>
                      <span className="flex shrink-0 items-center gap-2">
                        {touched.has(g.id) && <Chip tone="moss">{touched.get(g.id)} done</Chip>}
                        <span className="w-9 text-right font-semibold tabular-nums text-muted">{percent(progress.get(g.id) ?? 0)}</span>
                      </span>
                    </div>
                    <ProgressBar value={progress.get(g.id) ?? 0} label={g.title} tone={g.horizon} size="sm" />
                  </li>
                ))}
            </ul>
          )}
          {forgotten.length > 0 && (
            <p className="mt-5 flex gap-2.5 rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent">
              <Icon name="sparkle" size={18} className="mt-0.5 shrink-0" />
              <span>
                Nothing moved this week for: {forgotten.slice(0, 3).map((g) => g.title).join(", ")}
                {forgotten.length > 3 ? ` and ${forgotten.length - 3} more` : ""}.
              </span>
            </p>
          )}
        </Card>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-sm text-muted">
        <p className="flex items-center gap-2">
          <Icon name="download" size={17} className="text-faint" />
          <span>
            Your data is yours:{" "}
            <a href="/api/export" className="font-semibold text-accent underline underline-offset-2">
              download everything as JSON
            </a>
            .
          </span>
        </p>
        {/* The sidebar has the theme choice and sign-out on a desktop; on a phone they are here. */}
        <ThemeToggle className="w-full max-w-48 lg:hidden" />
        <form action="/auth/signout" method="post" className="lg:hidden">
          <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-card px-4 font-semibold text-ink shadow-card transition-colors hover:bg-sunken active:scale-[0.97]">
            <Icon name="logout" size={18} />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

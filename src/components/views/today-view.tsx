import Link from "next/link";
import { bumpGoal, setGoalStatus } from "@/app/actions/goals";
import { CelebrateOnSubmit, FocusCelebration } from "@/components/celebrate";
import { AddTaskButton, EmptySlot } from "@/components/empty-slot";
import { HabitRow } from "@/components/habit-row";
import { Icon } from "@/components/icons";
import { PendingTasks } from "@/components/offline";
import { SubmitButton } from "@/components/submit-button";
import { SortableTasks, type SortableItem } from "@/components/sortable-tasks";
import { TaskRow } from "@/components/task-row";
import { Card, CardHeader, Chip, EmptyState, HORIZON_STYLE, Kbd, ProgressBar, ProgressRing, iconButtonClass, pillButtonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { FOCUS_LIMIT, leftOverWords } from "@/lib/tasks";
import { addDays, longDay, shortDay, weekDays, weekStart, weekdayShort } from "@/lib/dates";
import { goalProgress, goalsForWeek, percent } from "@/lib/goals";
import { habitsFor } from "@/lib/habits";
import type { Goal, Habit, HabitLog, Task } from "@/lib/types";

export type TodayData = {
  day: string;
  hour: number;
  tasks: Task[];
  behind: Task[];
  goals: Goal[];
  habits: Habit[];
  /** Habit logs of this week. */
  logs: HabitLog[];
  upcoming: Task[];
  weekTasks: Pick<Task, "day" | "done_at">[];
};

const greeting = (hour: number) => (hour < 5 ? "Still up?" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");

function WeekStrip({ day, weekTasks }: { day: string; weekTasks: TodayData["weekTasks"] }) {
  const days = weekDays(day);
  return (
    <ol aria-label="This week" className="mb-6 grid grid-cols-7 gap-1.5 sm:gap-2.5">
      {days.map((d) => {
        const mine = weekTasks.filter((t) => t.day === d);
        const done = mine.filter((t) => t.done_at).length;
        const isToday = d === day;
        const future = d > day;
        const complete = mine.length > 0 && done === mine.length;
        return (
          <li
            key={d}
            aria-current={isToday ? "date" : undefined}
            className={cn(
              "flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 transition-colors sm:py-3",
              isToday ? "bg-accent text-on-accent shadow-button" : "bg-card shadow-card",
            )}
          >
            <span className={cn("text-[0.6875rem] font-semibold uppercase tracking-wide", isToday ? "text-on-accent/90" : "text-faint")}>{weekdayShort(d)}</span>
            <span className={cn("text-lg font-semibold leading-none tabular-nums sm:text-xl", future && "text-muted")}>{Number(d.slice(8))}</span>
            <span className="mt-0.5 flex h-4 items-center justify-center" aria-label={mine.length ? `${done} of ${mine.length} done` : "No tasks"}>
              {mine.length === 0 ? (
                <span className={cn("size-1 rounded-full", isToday ? "bg-on-accent/40" : "bg-ink/15")} />
              ) : complete ? (
                <span className={cn("flex size-4 items-center justify-center rounded-full", isToday ? "bg-on-accent/25 text-on-accent" : "bg-moss text-card")}>
                  <Icon name="check" size={10} strokeWidth={3.4} />
                </span>
              ) : (
                <span className={cn("text-[0.6875rem] font-semibold tabular-nums", isToday ? "text-on-accent/90" : "text-muted")}>
                  {done}/{mine.length}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function TodayView({ data }: { data: TodayData }) {
  const { day, tasks, behind, goals, upcoming } = data;
  const habits = habitsFor(day, data.habits, data.logs);
  const goalById = new Map(goals.map((g) => [g.id, g]));
  const progress = goalProgress(goals);
  const goalOf = (t: Task) => {
    const g = t.goal_id ? goalById.get(t.goal_id) : undefined;
    return g ? { title: g.title, horizon: g.horizon } : undefined;
  };
  const itemsOf = (list: Task[], canPin: boolean): SortableItem[] => list.map((t) => ({ task: t, goal: goalOf(t), canPin }));

  const focus = tasks.filter((t) => t.is_focus);
  const others = tasks.filter((t) => !t.is_focus);
  const canPin = focus.length < FOCUS_LIMIT;
  const focusDone = focus.filter((t) => t.done_at).length;
  const serves = [...new Set(tasks.map((t) => t.goal_id).filter((id): id is string => Boolean(id)))].map((id) => goalById.get(id)).filter((g): g is Goal => Boolean(g));
  const habitsOpen = habits.filter((h) => h.state === "open").length;
  const weekGoals = goalsForWeek(goals, day);
  const thisWeekStart = weekStart(day);
  const tasksDone = tasks.filter((t) => t.done_at).length;
  const allDone = tasks.length > 0 && tasksDone === tasks.length;
  // Planned days, soonest first; each keeps its own limit of three pinned tasks.
  const ahead = [...new Set(upcoming.map((t) => t.day))].sort().map((d) => {
    const mine = upcoming.filter((t) => t.day === d);
    return { day: d, label: d === addDays(day, 1) ? "Tomorrow" : `${weekdayShort(d)} ${shortDay(d)}`, tasks: mine, canPin: mine.filter((t) => t.is_focus).length < FOCUS_LIMIT };
  });
  const tomorrowCount = ahead.find((a) => a.day === addDays(day, 1))?.tasks.length ?? 0;

  return (
    <div className="animate-rise">
      <header className="mb-6 flex items-center justify-between gap-4 sm:mb-8">
        <div className="min-w-0">
          <p className="mb-1 text-sm font-medium text-faint">{greeting(data.hour)}</p>
          <h1 className="text-[2rem] leading-[1.1] sm:text-[2.5rem]">{longDay(day)}</h1>
        </div>
        {/* One number, said the same way everywhere: how many of today's tasks are done (the week strip below counts the same). */}
        <div className="flex shrink-0 items-center gap-2.5 rounded-2xl bg-card py-2 pl-2 pr-3.5 shadow-card sm:gap-3 sm:pr-4">
          <ProgressRing value={tasks.length ? tasksDone / tasks.length : 0} size={48} stroke={5} tone={allDone ? "moss" : "accent"} label={`${tasksDone} of ${tasks.length} tasks done today`}>
            {allDone ? <Icon name="check" size={20} strokeWidth={3} className="animate-pop text-moss" /> : <span key={tasksDone} className="animate-count text-sm font-bold tabular-nums">{tasksDone}</span>}
          </ProgressRing>
          <div className="text-sm leading-tight">
            <p key={`${tasksDone}/${tasks.length}`} className="animate-count whitespace-nowrap font-semibold">{tasks.length === 0 ? "No tasks yet" : allDone ? "All done" : `${tasksDone} of ${tasks.length} done`}</p>
            <p className="hidden text-xs text-muted sm:block">{tasks.length === 0 ? "Plan your day" : focus.length ? `${focusDone} of ${focus.length} that matter` : "Nothing pinned"}</p>
          </div>
        </div>
      </header>

      <WeekStrip day={day} weekTasks={data.weekTasks} />

      {/* On a phone the cards run in one column in the order of the `order-*` classes; on a desktop the two wrappers become columns. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_21.5rem] lg:items-start lg:gap-6">
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          <Card className="relative order-1 bg-gradient-to-br from-accent-soft/60 via-card to-card">
            <FocusCelebration day={day} ids={focus.map((t) => t.id)} doneIds={focus.filter((t) => t.done_at).map((t) => t.id)} />
            <CardHeader
              title={`The ${FOCUS_LIMIT} that matter`}
              hint="What would make today a good day?"
              action={
                focus.length > 0 && (
                  <Chip key={`${focusDone}/${focus.length}`} tone={focusDone === focus.length ? "moss" : "accent"} className="mt-0.5 shrink-0 animate-count whitespace-nowrap tabular-nums">
                    {focusDone === focus.length ? "All done" : `${focusDone} of ${focus.length} done`}
                  </Chip>
                )
              }
            />
            <SortableTasks day={day} today={day} items={itemsOf(focus, false)}>
              {Array.from({ length: Math.max(0, FOCUS_LIMIT - focus.length) }, (_, i) => (
                <EmptySlot key={i} n={focus.length + i + 1} />
              ))}
            </SortableTasks>
          </Card>

          <Card className="order-2">
            <CardHeader title="Also today" hint={others.length ? `${others.filter((t) => t.done_at).length} of ${others.length} done` : undefined} action={<AddTaskButton />} />
            {others.length === 0 ? (
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-2xl bg-sunken px-4 py-5 text-sm text-muted">
                Nothing else planned. Press <Kbd>N</Kbd> or tap <span className="font-semibold text-accent">+</span> to add a task.
              </p>
            ) : (
              <SortableTasks day={day} today={day} items={itemsOf(others, canPin)} />
            )}
            <PendingTasks day={day} />
          </Card>

          {behind.length > 0 && (
            <Card className="order-3">
              <CardHeader title="Left over from earlier" hint="Bring back what still matters. The rest can go." />
              <ul className="-mx-1 sm:-mx-2">
                {behind.map((t) => (
                  <TaskRow key={t.id} task={t} goal={goalOf(t)} canPin={false} carried today={day} when={leftOverWords(t.day, day)} />
                ))}
              </ul>
            </Card>
          )}

          <Card className="order-4 p-0 sm:p-0">
            {/* Open by default in the evening, when most people plan the next day. */}
            <details open={data.hour >= 18 || undefined} className="group">
              <summary className="flex min-h-16 cursor-pointer items-center gap-3 rounded-3xl px-4 py-3 transition-colors hover:bg-sunken sm:px-6 sm:py-4">
                <span className="min-w-0 flex-1">
                  <h2 className="text-xl leading-tight sm:text-[1.375rem]">Coming up</h2>
                  <span className="mt-0.5 block text-sm text-muted">
                    {upcoming.length === 0
                      ? "Nothing planned yet"
                      : `${upcoming.length} planned${tomorrowCount ? ` · ${tomorrowCount} for tomorrow` : ""}`}
                  </span>
                </span>
                <Icon name="chevronDown" size={20} className="shrink-0 text-faint transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="px-4 pb-4 sm:px-6 sm:pb-6">
                {ahead.length === 0 ? (
                  <p className="rounded-2xl bg-sunken px-4 py-5 text-sm text-muted">
                    Plan tomorrow tonight, or park something for later this week. Tasks you add for another day show up here.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {ahead.map((a) => (
                      <section key={a.day} aria-label={a.label}>
                        <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-faint sm:px-2">{a.label}</p>
                        <SortableTasks day={a.day} today={day} items={itemsOf(a.tasks, a.canPin)} />
                      </section>
                    ))}
                  </div>
                )}
                <div className="mt-3">
                  <AddTaskButton when="tomorrow">Add for tomorrow</AddTaskButton>
                </div>
              </div>
            </details>
          </Card>
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-6">
          <Card className="order-5">
            <CardHeader
              title="Habits"
              hint={habits.length === 0 ? undefined : habitsOpen === 0 ? "Nothing left for today." : `${habitsOpen} to do today`}
              action={
                <Link href="/habits/new" aria-label="New habit" className={iconButtonClass}>
                  <Icon name="plus" size={18} />
                </Link>
              }
            />
            {habits.length === 0 ? (
              <EmptyState title="No habits yet" icon="repeat">
                <Link href="/habits/new" className="font-semibold text-accent underline underline-offset-2">
                  Add one
                </Link>{" "}
                like &ldquo;walk 3× a week&rdquo;.
              </EmptyState>
            ) : (
              <ul className="-mx-1">
                {habits.map((h) => (
                  <HabitRow key={h.habit.id} item={h} day={day} />
                ))}
              </ul>
            )}
          </Card>

          <Card className="order-6">
            <CardHeader
              title="This week"
              hint={weekGoals.length ? `${weekGoals.length} ${weekGoals.length === 1 ? "goal" : "goals"}` : undefined}
              action={
                <Link href="/goals/new?horizon=week" aria-label="New week goal" className={iconButtonClass}>
                  <Icon name="plus" size={18} />
                </Link>
              }
            />
            {weekGoals.length === 0 ? (
              <p className="rounded-2xl bg-sunken px-4 py-5 text-sm text-muted">No goal for this week yet. A week goal is one thing you want done by Sunday.</p>
            ) : (
              <ul className="space-y-4">
                {weekGoals.map((g) => {
                  const p = progress.get(g.id) ?? 0;
                  const late = g.due_date !== null && g.due_date < thisWeekStart;
                  return (
                    <li key={g.id}>
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1 pt-1">
                          <Link href={`/goals/${g.id}`} className="-my-1 inline-block break-words py-1 text-[0.9375rem] font-semibold leading-snug transition-colors hover:text-accent">
                            {g.title}
                          </Link>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-faint">
                            {g.target_value ? (
                              <span className="font-medium tabular-nums text-muted">
                                {Number(g.current_value)} / {Number(g.target_value)}
                                {g.unit ? ` ${g.unit}` : ""}
                              </span>
                            ) : null}
                            {g.due_date && <span>by {shortDay(g.due_date)}</span>}
                            {late && <Chip tone="accent">from an earlier week</Chip>}
                          </p>
                        </div>
                        {g.target_value ? (
                          <CelebrateOnSubmit finishes={Number(g.current_value) + 1 >= Number(g.target_value)}>
                            <form action={bumpGoal.bind(null, g.id, 1)}>
                              <SubmitButton raw aria-label={`Add one to ${g.title}`} className={pillButtonClass}>
                                +1
                              </SubmitButton>
                            </form>
                          </CelebrateOnSubmit>
                        ) : null}
                        <CelebrateOnSubmit finishes>
                        <form action={setGoalStatus.bind(null, g.id, "done")}>
                          <button type="submit" aria-label={`Mark done: ${g.title}`} title="Mark done" className="group/tick flex size-11 items-center justify-center rounded-xl lg:size-9">
                            <span className="flex size-6 items-center justify-center rounded-full border-2 border-line-strong text-transparent transition-colors group-hover/tick:border-moss group-hover/tick:bg-moss-soft group-hover/tick:text-moss">
                              <Icon name="check" size={13} strokeWidth={3.2} />
                            </span>
                          </button>
                        </form>
                        </CelebrateOnSubmit>
                      </div>
                      <div className="mt-2 flex items-center gap-2.5">
                        <div className="flex-1">
                          <ProgressBar value={p} label={g.title} tone="week" size="sm" />
                        </div>
                        <span className="w-9 text-right text-xs font-semibold tabular-nums text-muted">{percent(p)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {serves.length > 0 && (
            <Card className="order-7">
              <CardHeader title="What today moves forward" />
              <ul className="space-y-4">
                {serves.map((g) => (
                  <li key={g.id}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <Link href={`/goals/${g.id}`} className="-my-2 flex min-w-0 items-center gap-2 py-2 font-medium transition-colors hover:text-accent">
                        <span className={cn("size-2 shrink-0 rounded-full", HORIZON_STYLE[g.horizon].dot)} />
                        <span className="truncate">{g.title}</span>
                      </Link>
                      <span className="text-xs font-semibold tabular-nums text-muted">{percent(progress.get(g.id) ?? 0)}</span>
                    </div>
                    <ProgressBar value={progress.get(g.id) ?? 0} label={g.title} tone={g.horizon} size="sm" />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

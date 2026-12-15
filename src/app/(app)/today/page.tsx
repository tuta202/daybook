import type { Metadata } from "next";
import { TodayView } from "@/components/views/today-view";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/read";
import { PLAN_AHEAD_DAYS, addDays, weekDays } from "@/lib/dates";
import { today } from "@/lib/tz";
import { GOAL_COLUMNS, HABIT_COLUMNS, TASK_COLUMNS, type Goal, type Habit, type HabitLog, type Task } from "@/lib/types";
import { PageTransition } from "@/components/page-transition";

export const metadata: Metadata = { title: "Today" };

const hourIn = (tz: string) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(new Date()));

export default async function TodayPage() {
  const { supabase } = await requireUser();
  const { day, tz } = await today();
  const week = weekDays(day);

  const [tasks, behind, goals, habits, logs, weekTasks, upcoming] = await Promise.all([
    read(supabase.from("daybook_tasks").select(TASK_COLUMNS).eq("day", day).order("position").order("created_at")),
    // What was left undone in the last week: offered back, never moved on its own.
    read(supabase.from("daybook_tasks").select(TASK_COLUMNS).lt("day", day).gte("day", addDays(day, -7)).is("done_at", null).order("day", { ascending: false }).limit(20)),
    read(supabase.from("daybook_goals").select(GOAL_COLUMNS)),
    read(supabase.from("daybook_habits").select(HABIT_COLUMNS).is("archived_at", null).order("created_at")),
    read(supabase.from("daybook_habit_logs").select("habit_id,day").gte("day", week[0]).lte("day", week[6])),
    read(supabase.from("daybook_tasks").select("day,done_at").gte("day", week[0]).lte("day", week[6])),
    read(supabase.from("daybook_tasks").select(TASK_COLUMNS).gt("day", day).lte("day", addDays(day, PLAN_AHEAD_DAYS)).order("day").order("position").order("created_at")),
  ]);

  return (
    <PageTransition>
      <TodayView
        data={{
          day,
          hour: hourIn(tz),
          tasks: tasks as Task[],
          behind: behind as Task[],
          goals: goals as Goal[],
          habits: habits as Habit[],
          logs: logs as HabitLog[],
          upcoming: upcoming as Task[],
          weekTasks: weekTasks as Pick<Task, "day" | "done_at">[],
        }}
      />
    </PageTransition>
  );
}

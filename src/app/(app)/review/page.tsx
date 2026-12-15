import type { Metadata } from "next";
import { ReviewView } from "@/components/views/review-view";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/read";
import { addDays, isDay, weekStart } from "@/lib/dates";
import { today } from "@/lib/tz";
import { GOAL_COLUMNS, HABIT_COLUMNS, type Goal, type Habit, type HabitLog, type Task } from "@/lib/types";
import { PageTransition } from "@/components/page-transition";

export const metadata: Metadata = { title: "Review" };

export default async function ReviewPage({ searchParams }: PageProps<"/review">) {
  const { supabase } = await requireUser();
  const { day: todayDay, tz } = await today();
  const q = await searchParams;
  const asked = typeof q.week === "string" && isDay(q.week) ? q.week : todayDay;
  const start = weekStart(asked);
  const end = addDays(start, 6);
  const picked = typeof q.day === "string" && isDay(q.day) ? q.day : null;

  const [tasks, goals, habits, logs] = await Promise.all([
    read(supabase.from("daybook_tasks").select("id,goal_id,title,day,is_focus,done_at").gte("day", start).lte("day", end).order("day").order("position").order("created_at")),
    read(supabase.from("daybook_goals").select(GOAL_COLUMNS)),
    read(supabase.from("daybook_habits").select(HABIT_COLUMNS).is("archived_at", null).order("created_at")),
    read(supabase.from("daybook_habit_logs").select("habit_id,day").gte("day", start).lte("day", end)),
  ]);

  return (
    <PageTransition>
      <ReviewView
        data={{
          start,
          today: todayDay,
          tz,
          picked,
          tasks: tasks as Task[],
          goals: goals as Goal[],
          habits: habits as Habit[],
          logs: logs as HabitLog[],
        }}
      />
    </PageTransition>
  );
}

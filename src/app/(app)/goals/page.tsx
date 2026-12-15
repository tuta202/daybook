import type { Metadata } from "next";
import { GoalsView } from "@/components/views/goals-view";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/read";
import { today } from "@/lib/tz";
import { GOAL_COLUMNS, HABIT_COLUMNS, type Goal, type Habit } from "@/lib/types";
import { PageTransition } from "@/components/page-transition";

export const metadata: Metadata = { title: "Goals" };

export default async function GoalsPage() {
  const { supabase } = await requireUser();
  const { day } = await today();
  const [goalRows, habitRows] = await Promise.all([
    read(supabase.from("daybook_goals").select(GOAL_COLUMNS)),
    read(supabase.from("daybook_habits").select(HABIT_COLUMNS).is("archived_at", null).order("created_at")),
  ]);
  return (
    <PageTransition>
      <GoalsView goals={(goalRows ?? []) as Goal[]} habits={(habitRows ?? []) as Habit[]} today={day} />
    </PageTransition>
  );
}

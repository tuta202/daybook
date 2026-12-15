import type { Metadata } from "next";
import { HabitForm } from "@/components/habit-form";
import { Card, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/read";
import type { Goal } from "@/lib/types";

export const metadata: Metadata = { title: "New habit" };

export default async function NewHabitPage() {
  const { supabase } = await requireUser();
  const data = await read(supabase.from("daybook_goals").select("id,title,horizon,due_date").eq("status", "active").order("title"));
  return (
    <div className="mx-auto max-w-xl animate-rise">
      <PageTitle title="New habit" back={{ href: "/goals", label: "Goals" }} />
      <Card>
        <HabitForm id={null} goals={(data ?? []) as Goal[]} initial={{ title: "", goal_id: null, per_week: 7, days: [1, 2, 3, 4, 5, 6, 7] }} />
      </Card>
    </div>
  );
}

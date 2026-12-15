import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { archiveHabit } from "@/app/actions/habits";
import { HabitForm } from "@/components/habit-form";
import { ConfirmAction } from "@/components/confirm-action";
import { Card, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/read";
import { HABIT_COLUMNS, type Goal, type Habit } from "@/lib/types";

export const metadata: Metadata = { title: "Edit habit" };

export default async function EditHabitPage({ params }: PageProps<"/habits/[id]">) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { supabase } = await requireUser();
  const [habit, goals] = await Promise.all([
    read(supabase.from("daybook_habits").select(HABIT_COLUMNS).eq("id", id).is("archived_at", null).maybeSingle()),
    read(supabase.from("daybook_goals").select("id,title,horizon,due_date").eq("status", "active").order("title")),
  ]);
  if (!habit) notFound();
  const h = habit as Habit;
  return (
    <div className="mx-auto max-w-xl animate-rise space-y-5">
      <PageTitle title="Edit habit" back={{ href: "/goals", label: "Goals" }} />
      <Card>
        <HabitForm id={h.id} goals={(goals ?? []) as Goal[]} initial={{ title: h.title, goal_id: h.goal_id, per_week: h.per_week, days: h.days }} />
      </Card>
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg">Stop this habit</h2>
          <p className="mt-0.5 text-sm text-muted">It is hidden from your days, and what you logged is kept.</p>
        </div>
        <ConfirmAction action={archiveHabit.bind(null, h.id)} label="Stop this habit" title="Stop this habit?" confirmLabel="Stop habit">
          <p>&ldquo;{h.title}&rdquo; is hidden from your days. What you logged is kept.</p>
        </ConfirmAction>
      </Card>
    </div>
  );
}

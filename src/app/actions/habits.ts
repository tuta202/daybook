"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { blankToNull, firstIssue, refresh, text, uuid } from "@/lib/action-kit";
import type { FormState } from "@/lib/action-types";
import { requireUser } from "@/lib/auth";
import { isDay } from "@/lib/dates";

export async function toggleHabit(habitId: string, day: string, done: boolean): Promise<void> {
  if (!uuid.safeParse(habitId).success || !isDay(day)) return;
  const { supabase, userId } = await requireUser();
  if (done) await supabase.from("daybook_habit_logs").upsert({ habit_id: habitId, user_id: userId, day }, { onConflict: "habit_id,day", ignoreDuplicates: true });
  else await supabase.from("daybook_habit_logs").delete().eq("habit_id", habitId).eq("day", day);
  refresh();
}

const habitSchema = z.object({
  title: text(200),
  goal_id: z.string().uuid().nullable(),
  per_week: z.coerce.number().int().min(1, "Pick 1 to 7 times a week.").max(7, "Pick 1 to 7 times a week."),
  days: z.array(z.coerce.number().int().min(1).max(7)).min(1, "Pick at least one weekday."),
});

export async function saveHabit(id: string | null, _prev: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const parsed = habitSchema.safeParse({
    title: form.get("title"),
    goal_id: blankToNull(form.get("goal_id")),
    per_week: form.get("per_week"),
    days: form.getAll("days"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const days = [...new Set(parsed.data.days)].sort();
  // Asking for more days a week than the allowed weekdays would make the target impossible.
  const per_week = Math.min(parsed.data.per_week, days.length);
  const row = { title: parsed.data.title, goal_id: parsed.data.goal_id, per_week, days };
  const { error } = id ? await supabase.from("daybook_habits").update(row).eq("id", id) : await supabase.from("daybook_habits").insert(row);
  if (error) return { error: "That did not save. Please try again." };
  refresh();
  redirect("/goals");
}

export async function archiveHabit(id: string): Promise<void> {
  if (!uuid.safeParse(id).success) return;
  const { supabase } = await requireUser();
  await supabase.from("daybook_habits").update({ archived_at: new Date().toISOString() }).eq("id", id);
  refresh();
  redirect("/goals");
}

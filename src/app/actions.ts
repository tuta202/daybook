"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { isDay } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/tz";
import { HORIZONS } from "@/lib/types";
import { PARENT_HORIZON } from "@/lib/goals";

export type FormState = { error?: string; ok?: boolean } | null;

const uuid = z.string().uuid();
const text = (max: number) => z.string().trim().min(1, "Please write something.").max(max, `Keep it under ${max} characters.`);
const blankToNull = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Something is not right.";

function friendly(message: string): string {
  if (message.includes("at most 3 focus")) return "You already have 3 focus tasks today. Finish or unpin one first.";
  return "That did not save. Please try again.";
}

/** Refreshes every screen that shows tasks, goals or habits. */
function refresh() {
  revalidatePath("/today");
  revalidatePath("/goals");
  revalidatePath("/review");
}

// ─────────────────────────────── sign in ───────────────────────────────
// No sign-up here: accounts are shared with CloudCert Prep and are created by its admin (or in the Supabase dashboard).
export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email: z.string().trim().email("Enter a valid email."), password: z.string().min(1, "Enter your password.") }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Email or password is wrong." };
  redirect("/today");
}

// ─────────────────────────────── tasks ───────────────────────────────
export async function addTask(_prev: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const title = text(200).safeParse(form.get("title"));
  if (!title.success) return { error: firstIssue(title.error) };
  const goalRaw = blankToNull(form.get("goal_id"));
  if (goalRaw && !uuid.safeParse(goalRaw).success) return { error: "That goal does not exist." };
  const dayRaw = form.get("day");
  const day = typeof dayRaw === "string" && isDay(dayRaw) ? dayRaw : (await today()).day;
  const { error } = await supabase.from("daybook_tasks").insert({ title: title.data, goal_id: goalRaw, day, is_focus: form.get("is_focus") === "on" });
  if (error) return { error: friendly(error.message) };
  refresh();
  return { ok: true };
}

export async function toggleTask(id: string, done: boolean): Promise<void> {
  if (!uuid.safeParse(id).success) return;
  const { supabase } = await requireUser();
  await supabase.from("daybook_tasks").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id);
  refresh();
}

/** Pins or unpins a task. The screen only offers "pin" while fewer than 3 are pinned; the database enforces the limit anyway. */
export async function setFocus(id: string, focus: boolean): Promise<void> {
  if (!uuid.safeParse(id).success) return;
  const { supabase } = await requireUser();
  await supabase.from("daybook_tasks").update({ is_focus: focus }).eq("id", id);
  refresh();
}

export async function moveToToday(id: string): Promise<void> {
  if (!uuid.safeParse(id).success) return;
  const { supabase } = await requireUser();
  // is_focus is cleared so a carried-over task never trips the 3-a-day limit.
  await supabase.from("daybook_tasks").update({ day: (await today()).day, is_focus: false }).eq("id", id);
  refresh();
}

export async function deleteTask(id: string): Promise<void> {
  if (!uuid.safeParse(id).success) return;
  const { supabase } = await requireUser();
  await supabase.from("daybook_tasks").delete().eq("id", id);
  refresh();
}

// ─────────────────────────────── check-in ───────────────────────────────
export async function saveCheckin(_prev: FormState, form: FormData): Promise<FormState> {
  const { supabase, userId } = await requireUser();
  const dayRaw = form.get("day");
  const day = typeof dayRaw === "string" && isDay(dayRaw) ? dayRaw : (await today()).day;
  const row: { user_id: string; day: string; intention?: string; reflection?: string; mood?: number | null } = { user_id: userId, day };
  const intention = form.get("intention");
  const reflection = form.get("reflection");
  if (typeof intention === "string") {
    if (intention.length > 500) return { error: "Keep it under 500 characters." };
    row.intention = intention.trim();
  }
  if (typeof reflection === "string") {
    if (reflection.length > 1000) return { error: "Keep it under 1000 characters." };
    row.reflection = reflection.trim();
  }
  const mood = form.get("mood");
  if (typeof mood === "string" && mood !== "") {
    const m = Number(mood);
    if (!Number.isInteger(m) || m < 1 || m > 5) return { error: "Pick a mood from 1 to 5." };
    row.mood = m;
  }
  const { error } = await supabase.from("daybook_checkins").upsert(row, { onConflict: "user_id,day" });
  if (error) return { error: "That did not save. Please try again." };
  refresh();
  return { ok: true };
}

// ─────────────────────────────── habits ───────────────────────────────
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

// ─────────────────────────────── goals ───────────────────────────────
const goalSchema = z.object({
  title: text(200),
  note: z.string().trim().max(2000, "Keep the note under 2000 characters."),
  horizon: z.enum(HORIZONS),
  parent_id: z.string().uuid().nullable(),
  target_value: z.coerce.number().positive("The target must be above 0.").nullable(),
  current_value: z.coerce.number().min(0, "Progress cannot be negative."),
  unit: z.string().trim().max(24, "The unit is too long."),
  due_date: z.string().refine(isDay, "Pick a valid date.").nullable(),
});

export async function saveGoal(id: string | null, _prev: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const parsed = goalSchema.safeParse({
    title: form.get("title"),
    note: form.get("note") ?? "",
    horizon: form.get("horizon"),
    parent_id: blankToNull(form.get("parent_id")),
    target_value: blankToNull(form.get("target_value")),
    current_value: blankToNull(form.get("current_value")) ?? 0,
    unit: form.get("unit") ?? "",
    due_date: blankToNull(form.get("due_date")),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const g = parsed.data;

  if (g.parent_id) {
    const { data: parent } = await supabase.from("daybook_goals").select("id,horizon,parent_id").eq("id", g.parent_id).maybeSingle();
    if (!parent) return { error: "That parent goal does not exist." };
    if (PARENT_HORIZON[g.horizon] !== parent.horizon) return { error: `A ${g.horizon} goal can only sit under a ${PARENT_HORIZON[g.horizon] ?? "…"} goal.` };
    if (id && parent.id === id) return { error: "A goal cannot sit under itself." };
  }
  const row = { ...g, target_value: g.target_value };
  const { error } = id ? await supabase.from("daybook_goals").update(row).eq("id", id) : await supabase.from("daybook_goals").insert(row);
  if (error) return { error: "That did not save. Please try again." };
  refresh();
  redirect("/goals");
}

export async function bumpGoal(id: string, delta: number): Promise<void> {
  if (!uuid.safeParse(id).success || !Number.isFinite(delta)) return;
  const { supabase } = await requireUser();
  const { data } = await supabase.from("daybook_goals").select("current_value").eq("id", id).maybeSingle();
  if (!data) return;
  await supabase.from("daybook_goals").update({ current_value: Math.max(0, Number(data.current_value) + delta) }).eq("id", id);
  refresh();
}

export async function setGoalStatus(id: string, status: "active" | "done" | "dropped"): Promise<void> {
  if (!uuid.safeParse(id).success || !["active", "done", "dropped"].includes(status)) return;
  const { supabase } = await requireUser();
  await supabase.from("daybook_goals").update({ status }).eq("id", id);
  refresh();
}

export async function deleteGoal(id: string): Promise<void> {
  if (!uuid.safeParse(id).success) return;
  const { supabase } = await requireUser();
  await supabase.from("daybook_goals").delete().eq("id", id);
  refresh();
  redirect("/goals");
}

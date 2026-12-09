"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { PLAN_AHEAD_DAYS, addDays, isDay } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/tz";
import { HORIZONS } from "@/lib/types";
import { PARENT_HORIZON, periodContains, periodLabel, reachedTarget } from "@/lib/goals";
import { dayWords, planMove } from "@/lib/tasks";

/** `message` is a short confirmation worth showing after the form closes; `at` makes each answer a new object so it can be shown again. */
export type FormState = { error?: string; ok?: boolean; message?: string; at?: number } | null;

const uuid = z.string().uuid();
const text = (max: number) => z.string().trim().min(1, "Please write something.").max(max, `Keep it under ${max} characters.`);
const blankToNull = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Something is not right.";

function friendly(message: string, when = "today"): string {
  if (message.includes("at most 3 focus")) return `You already have 3 focus tasks ${when}. Finish or unpin one first.`;
  return "That did not save. Please try again.";
}

/** Only the Today screen shows the order of tasks, so a reorder refreshes just that. */
function refreshToday() {
  revalidatePath("/today");
}

/** Refreshes every screen that shows tasks, goals or habits. */
function refresh() {
  refreshToday();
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
  // No day means today. A day that is given must be a real one, not earlier than today and within the planning window.
  const { day: todayDay } = await today();
  const dayRaw = blankToNull(form.get("day"));
  if (dayRaw !== null && !isDay(dayRaw)) return { error: "Pick a valid date." };
  const day = dayRaw ?? todayDay;
  if (day < todayDay) return { error: "That day has already passed." };
  if (day > addDays(todayDay, PLAN_AHEAD_DAYS)) return { error: "You can plan up to two weeks ahead." };
  // The sheet makes the id itself, so sending the same task twice (a retry after a lost answer, or after being offline) adds it once.
  const idRaw = blankToNull(form.get("id"));
  if (idRaw && !uuid.safeParse(idRaw).success) return { error: "That did not save. Please try again." };
  const { error } = await supabase.from("daybook_tasks").insert({ ...(idRaw ? { id: idRaw } : {}), title: title.data, goal_id: goalRaw, day, is_focus: form.get("is_focus") === "on" });
  if (error && !(idRaw && error.code === "23505")) return { error: friendly(error.message, day === todayDay ? "today" : "for that day") };
  refresh();
  return { ok: true, at: Date.now(), message: day === todayDay ? undefined : `Added for ${dayWords(day, todayDay)}` };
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

/** What it takes to put a task back the way it was: shown as "Undo" after a move or a delete. */
export type UndoInfo =
  | { kind: "move"; id: string; day: string; is_focus: boolean; position: number }
  | { kind: "delete"; task: { id: string; title: string; day: string; is_focus: boolean; goal_id: string | null; done_at: string | null; created_at: string; position: number } };

export type TaskResult = { ok: boolean; message: string; undo?: UndoInfo };

const SNAPSHOT_COLUMNS = "id,title,day,is_focus,goal_id,done_at,created_at,position";

/**
 * Plans an open task for another day: today, tomorrow or anything inside the planning window (the rules are in `planMove`).
 * It lands at the end of that day's list.
 */
export async function moveTask(id: string, day: string): Promise<TaskResult> {
  if (!uuid.safeParse(id).success || !isDay(day)) return { ok: false, message: "Pick a valid day." };
  const { supabase } = await requireUser();
  // None of these needs another's answer.
  const [{ day: todayDay }, { data: task }, { count }] = await Promise.all([
    today(),
    supabase.from("daybook_tasks").select("day,is_focus,done_at,position").eq("id", id).maybeSingle(),
    supabase.from("daybook_tasks").select("id", { count: "exact", head: true }).eq("day", day).eq("is_focus", true).neq("id", id),
  ]);
  const plan = planMove({ task, to: day, today: todayDay, pinnedThere: count ?? 0 });
  if (!plan.ok || plan.same || !task) return plan;
  const { error } = await supabase.from("daybook_tasks").update({ day, is_focus: plan.keepPin }).eq("id", id);
  if (error) return { ok: false, message: friendly(error.message, dayWords(day, todayDay)) };
  refresh();
  return { ok: true, message: plan.message, undo: { kind: "move", id, day: task.day, is_focus: task.is_focus, position: task.position } };
}

/**
 * Saves a new order for the tasks of one day. `ids` is the list as it now looks on screen (the pinned ones, or the rest); they swap
 * places among themselves and the tasks that are not in the list keep theirs. Ids that are not the person's are ignored by the database.
 */
export async function reorderTasks(day: string, ids: string[]): Promise<TaskResult> {
  const list = [...new Set(ids)];
  if (!isDay(day) || list.length < 2 || list.length > 100 || !list.every((id) => uuid.safeParse(id).success)) return { ok: false, message: "That did not save." };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("daybook_reorder_tasks", { p_day: day, p_ids: list });
  if (error) return { ok: false, message: "The new order did not save. Please try again." };
  refreshToday();
  return { ok: true, message: "" };
}

export async function deleteTask(id: string): Promise<TaskResult> {
  if (!uuid.safeParse(id).success) return { ok: false, message: "That task is gone." };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("daybook_tasks").delete().eq("id", id).select(SNAPSHOT_COLUMNS);
  if (error) return { ok: false, message: "That did not delete. Please try again." };
  refresh();
  const gone = data[0];
  if (!gone) return { ok: false, message: "That task is already gone." };
  return { ok: true, message: "Task deleted", undo: { kind: "delete", task: gone } };
}

const undoSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("move"), id: uuid, day: z.string().refine(isDay), is_focus: z.boolean(), position: z.number().int().min(0).max(100_000) }),
  z.object({
    kind: z.literal("delete"),
    task: z.object({
      id: uuid,
      title: text(200),
      day: z.string().refine(isDay),
      is_focus: z.boolean(),
      goal_id: uuid.nullable(),
      done_at: z.iso.datetime({ offset: true }).nullable(),
      created_at: z.iso.datetime({ offset: true }),
      position: z.number().int().min(0).max(100_000),
    }),
  }),
]);

/**
 * Puts a task back after a move or a delete. It never fails for something that changed in between: a pin the old day has no room for
 * is dropped, a goal that is gone is left out. The task goes back to the place it held in its day.
 */
export async function undoTask(info: UndoInfo): Promise<TaskResult> {
  const parsed = undoSchema.safeParse(info);
  if (!parsed.success) return { ok: false, message: "That cannot be undone any more." };
  const { supabase } = await requireUser();
  const { day: todayDay } = await today();
  const undo = parsed.data;

  if (undo.kind === "move") {
    const { data: now } = await supabase.from("daybook_tasks").select("done_at").eq("id", undo.id).maybeSingle();
    if (!now) return { ok: false, message: "That task is gone." };
    if (now.done_at) return { ok: false, message: "A finished task stays where it is." };
    let pinned = undo.is_focus;
    let { error } = await supabase.from("daybook_tasks").update({ day: undo.day, is_focus: pinned }).eq("id", undo.id);
    if (error && pinned) {
      pinned = false; // the day filled up with other pinned tasks in the meantime
      ({ error } = await supabase.from("daybook_tasks").update({ day: undo.day, is_focus: false }).eq("id", undo.id));
    }
    if (error) return { ok: false, message: "That did not go back. Please try again." };
    await supabase.from("daybook_tasks").update({ position: undo.position }).eq("id", undo.id);
    refresh();
    return { ok: true, message: `Back on ${dayWords(undo.day, todayDay)}${undo.is_focus && !pinned ? " · unpinned" : ""}` };
  }

  const t = undo.task;
  const row = { id: t.id, title: t.title, day: t.day, is_focus: t.is_focus, goal_id: t.goal_id, done_at: t.done_at, created_at: t.created_at };
  let { error } = await supabase.from("daybook_tasks").insert(row);
  if (error?.code === "23503") {
    row.goal_id = null; // its goal was deleted too
    ({ error } = await supabase.from("daybook_tasks").insert(row));
  }
  if (error && error.code !== "23505" && row.is_focus) {
    row.is_focus = false; // the day filled up with other pinned tasks in the meantime
    ({ error } = await supabase.from("daybook_tasks").insert(row));
  }
  if (error) return { ok: false, message: error.code === "23505" ? "That task is already back." : "That did not come back. Please try again." };
  await supabase.from("daybook_tasks").update({ position: t.position }).eq("id", t.id);
  refresh();
  return { ok: true, message: `Task is back on ${dayWords(t.day, todayDay)}` };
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
    const { data: parent } = await supabase.from("daybook_goals").select("id,horizon,parent_id,due_date").eq("id", g.parent_id).maybeSingle();
    if (!parent) return { error: "That parent goal does not exist." };
    if (PARENT_HORIZON[g.horizon] !== parent.horizon) return { error: `A ${g.horizon} goal can only sit under a ${PARENT_HORIZON[g.horizon] ?? "…"} goal.` };
    if (id && parent.id === id) return { error: "A goal cannot sit under itself." };
    // A Q1 goal does not belong under the goal for another year: when both have a period, the parent's must cover the child's.
    if (g.due_date && parent.due_date && !periodContains(parent, g.due_date)) {
      return { error: `That ${parent.horizon} goal is for ${periodLabel(parent.horizon, parent.due_date)}, not ${periodLabel(g.horizon, g.due_date)}. Pick the one that covers it.` };
    }
  }

  let existing: { horizon: string; status: string } | null = null;
  if (id) {
    const [{ data: me }, { data: kids }] = await Promise.all([
      supabase.from("daybook_goals").select("horizon,status").eq("id", id).maybeSingle(),
      supabase.from("daybook_goals").select("horizon,due_date").eq("parent_id", id),
    ]);
    if (!me) return { error: "That goal does not exist." };
    existing = me;
    const children = kids ?? [];
    // The levels stack (year > quarter > month > week): a goal that has goals under it cannot move to another level, or be dated
    // so that they fall outside its period.
    if (children.length > 0 && me.horizon !== g.horizon) {
      return { error: "This goal has sub-goals, so its level cannot change. Move or delete them first." };
    }
    const outside = g.due_date ? children.filter((c) => c.due_date && !periodContains({ horizon: g.horizon, due_date: g.due_date }, c.due_date)) : [];
    if (outside.length > 0) {
      return { error: `${outside.length === 1 ? "A sub-goal falls" : `${outside.length} sub-goals fall`} outside ${periodLabel(g.horizon, g.due_date)}. Change ${outside.length === 1 ? "its" : "their"} period first.` };
    }
  }

  // A number to reach that has been reached means the goal is done: nobody should have to say it twice.
  const finish = reachedTarget(g) && (existing ? existing.status === "active" : true);
  const row = { ...g, ...(finish ? { status: "done" } : {}) };
  const { error } = id ? await supabase.from("daybook_goals").update(row).eq("id", id) : await supabase.from("daybook_goals").insert(row);
  if (error) return { error: "That did not save. Please try again." };
  refresh();
  redirect(id ? `/goals/${id}` : "/goals"); // after editing, back to the goal; after creating, to the list
}

export async function bumpGoal(id: string, delta: number): Promise<void> {
  if (!uuid.safeParse(id).success || !Number.isFinite(delta)) return;
  const { supabase } = await requireUser();
  const { data } = await supabase.from("daybook_goals").select("current_value,target_value,status").eq("id", id).maybeSingle();
  if (!data) return;
  const current_value = Math.max(0, Number(data.current_value) + delta);
  // Reaching the number finishes the goal (see saveGoal); taking one off is only offered on goals that are still open.
  const finish = data.status === "active" && delta > 0 && reachedTarget({ target_value: data.target_value === null ? null : Number(data.target_value), current_value });
  await supabase.from("daybook_goals").update({ current_value, ...(finish ? { status: "done" } : {}) }).eq("id", id);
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

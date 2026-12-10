"use server";

import { z } from "zod";
import { blankToNull, firstIssue, friendly, refresh, refreshToday, text, uuid } from "@/lib/action-kit";
import type { FormState, TaskResult, UndoInfo } from "@/lib/action-types";
import { requireUser } from "@/lib/auth";
import { PLAN_AHEAD_DAYS, addDays, isDay } from "@/lib/dates";
import { dayWords, planMove } from "@/lib/tasks";
import { today } from "@/lib/tz";

export async function addTask(_prev: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const title = text(200).safeParse(form.get("title"));
  if (!title.success) return { error: firstIssue(title.error) };
  const goalRaw = blankToNull(form.get("goal_id"));
  if (goalRaw && !uuid.safeParse(goalRaw).success) return { error: "That goal does not exist." };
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

/** The database enforces the limit of 3; the screen only offers "pin" while there is room. */
export async function setFocus(id: string, focus: boolean): Promise<void> {
  if (!uuid.safeParse(id).success) return;
  const { supabase } = await requireUser();
  await supabase.from("daybook_tasks").update({ is_focus: focus }).eq("id", id);
  refresh();
}

/** Any task can change its goal, a finished one too. `goalId` null (or blank) takes the goal off. */
export async function setTaskGoal(id: string, goalId: string | null): Promise<TaskResult> {
  if (!uuid.safeParse(id).success || (goalId && !uuid.safeParse(goalId).success)) return { ok: false, message: "That goal does not exist." };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("daybook_tasks").update({ goal_id: goalId || null }).eq("id", id).select("id");
  if (error) return { ok: false, message: error.code === "42501" || error.code === "23503" ? "That goal does not exist any more." : "That did not save. Please try again." };
  if (!data.length) return { ok: false, message: "That task is gone." };
  refresh();
  return { ok: true, message: goalId ? "Goal changed" : "Goal taken off" };
}

const SNAPSHOT_COLUMNS = "id,title,day,is_focus,goal_id,done_at,created_at,position";

/** The rules live in `planMove`; the database trigger puts the task at the end of the new day. */
export async function moveTask(id: string, day: string): Promise<TaskResult> {
  if (!uuid.safeParse(id).success || !isDay(day)) return { ok: false, message: "Pick a valid day." };
  const { supabase } = await requireUser();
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

/** `ids` is one list as shown (the pinned tasks or the rest): they swap places among themselves, other tasks keep theirs. */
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

/** Never fails for what changed in between: a pin with no room left is dropped, a deleted goal is left out. */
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

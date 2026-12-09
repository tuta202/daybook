"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { blankToNull, firstIssue, refresh, text, uuid } from "@/lib/action-kit";
import type { FormState } from "@/lib/action-types";
import { requireUser } from "@/lib/auth";
import { isDay } from "@/lib/dates";
import { PARENT_HORIZON, periodContains, periodLabel, reachedTarget } from "@/lib/goals";
import { HORIZONS } from "@/lib/types";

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
  redirect(id ? `/goals/${id}` : "/goals");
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

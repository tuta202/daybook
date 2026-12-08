import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteGoal, setGoalStatus } from "@/app/actions";
import { GoalForm } from "@/components/goal-form";
import { Button, Card, LinkButton, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { CHILD_HORIZON, weekEnd } from "@/lib/goals";
import { today } from "@/lib/tz";
import { GOAL_COLUMNS, type Goal } from "@/lib/types";
import { z } from "zod";

export const metadata: Metadata = { title: "Edit goal" };

export default async function GoalPage({ params }: PageProps<"/goals/[id]">) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { supabase } = await requireUser();
  const [{ data: goal }, { data: all }, { day }] = await Promise.all([
    supabase.from("daybook_goals").select(GOAL_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("daybook_goals").select(GOAL_COLUMNS).eq("status", "active"),
    today(),
  ]);
  if (!goal) notFound();
  const g = goal as Goal;

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageTitle title="Edit goal" kicker={g.status === "active" ? "Goals" : g.status === "done" ? "Finished" : "Set aside"}>
        {CHILD_HORIZON[g.horizon] && <LinkButton href={`/goals/new?parent=${g.id}`}>Add a sub-goal</LinkButton>}
      </PageTitle>
      <Card>
        <GoalForm id={g.id} candidates={(all ?? []) as Goal[]} initial={g} weekEnd={weekEnd(day)} />
      </Card>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {g.status !== "done" && (
            <form action={setGoalStatus.bind(null, g.id, "done")}>
              <Button type="submit" variant="secondary">Mark as done</Button>
            </form>
          )}
          {g.status === "active" && (
            <form action={setGoalStatus.bind(null, g.id, "dropped")}>
              <Button type="submit" variant="ghost">Set aside</Button>
            </form>
          )}
          {g.status !== "active" && (
            <form action={setGoalStatus.bind(null, g.id, "active")}>
              <Button type="submit" variant="secondary">Reopen</Button>
            </form>
          )}
        </div>
        <form action={deleteGoal.bind(null, g.id)}>
          <Button type="submit" variant="danger">Delete</Button>
        </form>
      </Card>
      <p className="text-xs text-faint">Deleting a goal keeps its sub-goals, tasks and habits; they simply lose the link.</p>
    </div>
  );
}

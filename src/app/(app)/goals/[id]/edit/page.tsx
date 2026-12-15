import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { deleteGoal, setGoalStatus } from "@/app/actions/goals";
import { GoalForm } from "@/components/goal-form";
import { Icon } from "@/components/icons";
import { ConfirmAction } from "@/components/confirm-action";
import { SubmitButton } from "@/components/submit-button";
import { Card, HorizonChip, LinkButton, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/read";
import { CHILD_HORIZON, goalWhen } from "@/lib/goals";
import { today } from "@/lib/tz";
import { GOAL_COLUMNS, type Goal } from "@/lib/types";

export const metadata: Metadata = { title: "Edit goal" };

export default async function GoalPage({ params }: PageProps<"/goals/[id]/edit">) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { supabase } = await requireUser();
  const [goal, all, { day }] = await Promise.all([
    read(supabase.from("daybook_goals").select(GOAL_COLUMNS).eq("id", id).maybeSingle()),
    read(supabase.from("daybook_goals").select(GOAL_COLUMNS).eq("status", "active")),
    today(),
  ]);
  if (!goal) notFound();
  const g = goal as Goal;

  return (
    <div className="mx-auto max-w-xl animate-rise space-y-5">
      <PageTitle
        title="Edit goal"
        back={{ href: `/goals/${g.id}`, label: g.title }}
        kicker={
          <span className="inline-flex items-center gap-2">
            <HorizonChip horizon={g.horizon} label={goalWhen(g)} />
            {g.status !== "active" && <span>{g.status === "done" ? "Finished" : "Set aside"}</span>}
          </span>
        }
      >
        {CHILD_HORIZON[g.horizon] && (
          <LinkButton href={`/goals/new?parent=${g.id}`}>
            <Icon name="plus" size={18} strokeWidth={2.4} />
            Add a sub-goal
          </LinkButton>
        )}
      </PageTitle>

      <Card>
        <GoalForm id={g.id} candidates={(all ?? []) as Goal[]} initial={g} today={day} />
      </Card>

      <Card className="space-y-4">
        <div>
          <h2 className="text-lg">Status</h2>
          <p className="mt-0.5 text-sm text-muted">Finish it, set it aside for later, or open it again.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {g.status !== "done" && (
            <form action={setGoalStatus.bind(null, g.id, "done")}>
              <SubmitButton variant="soft">
                <Icon name="check" size={18} strokeWidth={2.4} />
                Mark as done
              </SubmitButton>
            </form>
          )}
          {g.status === "active" && (
            <form action={setGoalStatus.bind(null, g.id, "dropped")}>
              <SubmitButton variant="secondary">Set aside</SubmitButton>
            </form>
          )}
          {g.status !== "active" && (
            <form action={setGoalStatus.bind(null, g.id, "active")}>
              <SubmitButton variant="secondary">Reopen</SubmitButton>
            </form>
          )}
        </div>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg">Delete this goal</h2>
          <p className="mt-0.5 text-sm text-muted">Its sub-goals, tasks and habits are kept; they simply lose the link.</p>
        </div>
        <ConfirmAction action={deleteGoal.bind(null, g.id)} label="Delete" icon="trash" title="Delete this goal?" confirmLabel="Delete goal">
          <p>
            &ldquo;{g.title}&rdquo; will be gone for good. Its sub-goals, tasks and habits are kept; they simply lose the link.
          </p>
        </ConfirmAction>
      </Card>
    </div>
  );
}

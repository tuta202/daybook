import type { Metadata } from "next";
import { GoalForm } from "@/components/goal-form";
import { Card, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/read";
import { CHILD_HORIZON } from "@/lib/goals";
import { today } from "@/lib/tz";
import { GOAL_COLUMNS, HORIZONS, type Goal, type Horizon } from "@/lib/types";

export const metadata: Metadata = { title: "New goal" };

export default async function NewGoalPage({ searchParams }: PageProps<"/goals/new">) {
  const { supabase } = await requireUser();
  const q = await searchParams;
  const parentId = typeof q.parent === "string" ? q.parent : null;
  const [data, { day }] = await Promise.all([read(supabase.from("daybook_goals").select(GOAL_COLUMNS).eq("status", "active")), today()]);
  const goals = (data ?? []) as Goal[];
  // "+ Sub-goal" on a goal opens this page with ?parent=<id>; a week goal has no level below it, so such a link is ignored.
  const found = parentId ? goals.find((g) => g.id === parentId) : undefined;
  const parent = found && CHILD_HORIZON[found.horizon] ? found : undefined;
  const asked = typeof q.horizon === "string" && (HORIZONS as readonly string[]).includes(q.horizon) ? (q.horizon as Horizon) : null;
  const horizon: Horizon = parent ? CHILD_HORIZON[parent.horizon]! : (asked ?? "year");

  return (
    <div className="mx-auto max-w-xl animate-rise">
      <PageTitle title={parent ? "New sub-goal" : "New goal"} kicker={parent ? `Under: ${parent.title}` : undefined} back={{ href: "/goals", label: "Goals" }} />
      <Card>
        <GoalForm
          id={null}
          candidates={goals}
          today={day}
          initial={{
            title: "",
            horizon,
            parent_id: parent?.id ?? null,
            target_value: null,
            current_value: 0,
            unit: "",
            due_date: null, // the form starts it in the current period, or the nearest one inside the parent
          }}
        />
      </Card>
    </div>
  );
}

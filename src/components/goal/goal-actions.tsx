import { setGoalStatus } from "@/app/actions/goals";
import { CelebrateOnSubmit } from "@/components/celebrate";
import { Icon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { LinkButton } from "@/components/ui";
import { CHILD_HORIZON } from "@/lib/goals";
import type { Goal } from "@/lib/types";

export function GoalActions({ goal }: { goal: Goal }) {
  const active = goal.status === "active";
  return (
    <span className="flex flex-wrap items-center gap-2">
      {active && CHILD_HORIZON[goal.horizon] && (
        <LinkButton href={`/goals/new?parent=${goal.id}`}>
          <Icon name="plus" size={18} strokeWidth={2.4} />
          Sub-goal
        </LinkButton>
      )}
      {active ? (
        <CelebrateOnSubmit finishes>
          <form action={setGoalStatus.bind(null, goal.id, "done")}>
            <SubmitButton variant="soft">
              <Icon name="check" size={18} strokeWidth={2.4} />
              Mark as done
            </SubmitButton>
          </form>
        </CelebrateOnSubmit>
      ) : (
        <form action={setGoalStatus.bind(null, goal.id, "active")}>
          <SubmitButton variant="secondary">Reopen</SubmitButton>
        </form>
      )}
      <LinkButton href={`/goals/${goal.id}/edit`}>
        <Icon name="edit" size={17} />
        Edit
      </LinkButton>
    </span>
  );
}

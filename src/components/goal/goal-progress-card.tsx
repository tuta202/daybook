import Link from "next/link";
import { bumpGoal } from "@/app/actions/goals";
import { CelebrateOnSubmit } from "@/components/celebrate";
import { AddTaskButton } from "@/components/empty-slot";
import { SubmitButton } from "@/components/submit-button";
import { Card, ProgressBar, ProgressRing, pillButtonClass } from "@/components/ui";
import { percent } from "@/lib/goals";
import type { Goal } from "@/lib/types";

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-0">
      <p className="font-serif text-2xl font-semibold tabular-nums leading-none">{value}</p>
      <p className="mt-1 text-xs font-medium text-muted">{label}</p>
    </div>
  );
}

function quietText(quietFor: number | null): string {
  if (quietFor === null) return "Nothing has been finished for this goal yet. A small first step is enough.";
  if (quietFor >= 14) return `Nothing finished for this goal in ${quietFor} days. Pick one small next step.`;
  return `Last task finished ${quietFor === 0 ? "today" : quietFor === 1 ? "yesterday" : `${quietFor} days ago`}.`;
}

export function GoalProgressCard({
  goal,
  progress,
  counts,
  quietFor,
}: {
  goal: Goal;
  progress: number;
  counts: { open: number; done: number; habits: number; children: number };
  quietFor: number | null;
}) {
  const isDone = goal.status === "done";
  const active = goal.status === "active";
  const label = `${percent(progress)} of ${goal.title}`;
  const metric = goal.target_value ? `${Number(goal.current_value)} / ${Number(goal.target_value)}${goal.unit ? ` ${goal.unit}` : ""}` : null;

  return (
    <Card className="space-y-5">
      <div className="flex items-center gap-4 sm:gap-6">
        <ProgressRing value={progress} size={84} stroke={7} tone={isDone ? "moss" : goal.horizon} label={label}>
          <span className="text-lg font-bold tabular-nums">
            {Math.round(progress * 100)}
            <span className="text-xs font-semibold text-faint">%</span>
          </span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          {metric ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="font-serif text-2xl font-semibold tabular-nums">{metric}</p>
              {active && (
                <span className="flex items-center gap-1">
                  {Number(goal.current_value) > 0 && (
                    <form action={bumpGoal.bind(null, goal.id, -1)}>
                      <SubmitButton raw className={pillButtonClass} aria-label={`Take one off ${goal.title}`}>
                        −1
                      </SubmitButton>
                    </form>
                  )}
                  <CelebrateOnSubmit finishes={goal.status === "active" && Number(goal.current_value) + 1 >= Number(goal.target_value)}>
                    <form action={bumpGoal.bind(null, goal.id, 1)}>
                      <SubmitButton raw className={pillButtonClass} aria-label={`Add one to ${goal.title}`}>
                        +1
                      </SubmitButton>
                    </form>
                  </CelebrateOnSubmit>
                </span>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">
              {counts.children > 0 ? `Progress is the average of the ${counts.children} ${counts.children === 1 ? "goal" : "goals"} below it.` : "No number to reach. "}
              {counts.children === 0 && (
                <Link href={`/goals/${goal.id}/edit`} className="font-semibold text-accent underline-offset-4 hover:underline">
                  Add one
                </Link>
              )}
            </p>
          )}
          <div className="mt-3">
            <ProgressBar value={progress} tone={isDone ? "moss" : goal.horizon} label={label} />
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-4 gap-3 border-t border-line pt-4">
        <Stat value={counts.open} label="Tasks open" />
        <Stat value={counts.done} label="Tasks done" />
        <Stat value={counts.habits} label={counts.habits === 1 ? "Habit" : "Habits"} />
        <Stat value={counts.children} label={counts.children === 1 ? "Sub-goal" : "Sub-goals"} />
      </dl>

      {active && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent-soft/60 px-4 py-3 text-sm">
          <p className="min-w-0 text-ink">{quietText(quietFor)}</p>
          <AddTaskButton goalId={goal.id}>Add a task</AddTaskButton>
        </div>
      )}
    </Card>
  );
}

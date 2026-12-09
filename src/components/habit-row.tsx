"use client";

import { useOptimistic } from "react";
import { tickHabit, useQueuedHabit } from "@/components/offline";
import { Tick } from "@/components/task-row";
import { cn } from "@/lib/cn";
import { describeCadence, type HabitToday } from "@/lib/habits";

/** One dot per time wanted this week, filled for each time done. */
function WeekDots({ done, total }: { done: number; total: number }) {
  return (
    <span className="flex items-center gap-1" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("size-1.5 rounded-full transition-colors", i < done ? "bg-moss" : "bg-ink/15")} />
      ))}
    </span>
  );
}

/** A habit due today: tick it (answers at once, the server catches up) and see how the week is going. */
export function HabitRow({ item, day }: { item: HabitToday; day: string }) {
  const { habit, state, doneThisWeek } = item;
  const queued = useQueuedHabit(habit.id, day);
  const [done, setDone] = useOptimistic(queued ?? state === "done");
  const quiet = !done && (state === "rest" || state === "met");
  // The week count moves with the tick, so the dots do not lag behind it.
  const shown = Math.max(0, doneThisWeek + (done ? 1 : 0) - (state === "done" ? 1 : 0));

  return (
    <li className="group flex items-center gap-1 rounded-2xl px-1 transition-colors hover:bg-sunken focus-within:bg-sunken">
      <form
        action={async () => {
          setDone(!done);
          await tickHabit(habit.id, day, !done);
        }}
      >
        <button type="submit" role="checkbox" aria-checked={done} aria-label={`${done ? "Undo" : "Log"}: ${habit.title}`} className="group/tick flex size-11 items-center justify-center rounded-xl lg:size-10">
          <Tick done={done} shape="square" muted={quiet} />
        </button>
      </form>
      <div className={cn("min-w-0 flex-1 py-2", quiet && "text-faint")}>
        <p className="break-words text-[0.9375rem] leading-snug">{habit.title}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-faint">
          <WeekDots done={shown} total={habit.per_week} />
          <span>
            {describeCadence(habit)}
            {state === "rest" && " · rest day"}
            {state === "met" && !done && " · week met"}
          </span>
        </p>
      </div>
    </li>
  );
}

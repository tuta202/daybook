"use client";

import { useOptimistic } from "react";
import { deleteTask, moveToToday, setFocus, toggleTask } from "@/app/actions";
import { Icon } from "@/components/icons";
import { HORIZON_STYLE, iconButtonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Horizon, Task } from "@/lib/types";

/** The round tick shared by tasks and habits: draws itself, pops, and answers at once without waiting for the server. */
export function Tick({ done, shape = "circle", muted }: { done: boolean; shape?: "circle" | "square"; muted?: boolean }) {
  return (
    <span
      className={cn(
        "flex size-6 items-center justify-center border-2 transition-[background-color,border-color,transform] duration-200",
        shape === "circle" ? "rounded-full" : "rounded-lg",
        done ? "animate-pop border-moss bg-moss text-card" : muted ? "border-line" : "border-line-strong group-hover/tick:border-moss",
      )}
    >
      {done && (
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="check-draw">
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      )}
    </span>
  );
}

/**
 * One task: tick it, pin it to today's three, or remove it. The tick answers immediately (optimistic) and the server catches up.
 * Pin, move and delete stay plain forms.
 */
export function TaskRow({ task, goal, canPin, carried, movable }: { task: Task; goal?: { title: string; horizon: Horizon }; canPin: boolean; carried?: boolean; movable?: boolean }) {
  const [done, setDone] = useOptimistic(Boolean(task.done_at));

  return (
    <li className="group relative flex items-center gap-1 rounded-2xl px-1 transition-colors hover:bg-sunken focus-within:bg-sunken sm:px-2">
      <form
        action={async () => {
          setDone(!done);
          await toggleTask(task.id, !done);
        }}
      >
        <button
          type="submit"
          role="checkbox"
          aria-checked={done}
          aria-label={`${done ? "Mark not done" : "Mark done"}: ${task.title}`}
          className="group/tick flex size-11 items-center justify-center rounded-xl lg:size-10"
        >
          <Tick done={done} />
        </button>
      </form>

      <div className="min-w-0 flex-1 py-2.5">
        <p className={cn("break-words text-[0.9375rem] leading-snug transition-colors sm:text-base", done ? "text-faint line-through decoration-faint/50" : "text-ink")}>{task.title}</p>
        {goal && (
          <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-muted">
            <span className={cn("size-1.5 shrink-0 rounded-full", HORIZON_STYLE[goal.horizon].dot)} />
            <span className="truncate">{goal.title}</span>
          </p>
        )}
      </div>

      {carried && (
        <form action={moveToToday.bind(null, task.id)}>
          <button type="submit" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent transition-colors hover:bg-accent/10 active:scale-95 lg:min-h-9">
            <Icon name="arrowUp" size={14} strokeWidth={2.2} />
            Move to today
          </button>
        </form>
      )}

      {/* Row actions: always there on a touch screen; on a desktop they appear on hover and keyboard focus, and a pinned star stays. */}
      <div className="flex items-center">
        {movable && !done && (
          <form action={moveToToday.bind(null, task.id)}>
            <button type="submit" className={cn(iconButtonClass, "lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100")} aria-label={`Move to today: ${task.title}`} title="Move to today">
              <Icon name="arrowUp" size={18} />
            </button>
          </form>
        )}
        {!carried && !done && (task.is_focus || canPin) && (
          <form action={setFocus.bind(null, task.id, !task.is_focus)}>
            <button
              type="submit"
              className={cn(iconButtonClass, task.is_focus ? "text-accent" : "lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100")}
              aria-label={task.is_focus ? "Unpin from the 3 that matter" : "Pin to the 3 that matter"}
              title={task.is_focus ? "Unpin" : "Pin to the 3 that matter"}
            >
              <svg viewBox="0 0 24 24" width="19" height="19" fill={task.is_focus ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
                <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
              </svg>
            </button>
          </form>
        )}
        <form action={deleteTask.bind(null, task.id)}>
          <button type="submit" className={cn(iconButtonClass, "hover:bg-danger-soft hover:text-danger lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100")} aria-label={`Delete: ${task.title}`} title="Delete">
            <Icon name="trash" size={18} />
          </button>
        </form>
      </div>
    </li>
  );
}

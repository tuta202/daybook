"use client";

import { useOptimistic, useTransition, type ButtonHTMLAttributes, type CSSProperties, type Ref } from "react";
import { moveTask, setFocus, toggleTask } from "@/app/actions";
import { Icon } from "@/components/icons";
import { TaskMenu } from "@/components/task-menu";
import { showToast } from "@/components/toaster";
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

/** What a sortable list hands to a row: the node and style to put on the <li>, and the handle's props. */
export type RowDrag = {
  setNodeRef: Ref<HTMLLIElement>;
  style: CSSProperties;
  dragging: boolean;
  handle: ButtonHTMLAttributes<HTMLButtonElement>;
};

/**
 * One task: tick it, pin it to the day's three, drag it into place, or open "⋯" to plan it for another day or delete it.
 * The tick answers immediately (optimistic) and the server catches up. `today` is today where the person is (the menu offers the other days).
 */
export function TaskRow({ task, goal, canPin, carried, today, drag }: { task: Task; goal?: { title: string; horizon: Horizon }; canPin: boolean; carried?: boolean; today: string; drag?: RowDrag }) {
  const [done, setDone] = useOptimistic(Boolean(task.done_at));
  const [moving, startMove] = useTransition();

  return (
    <li
      ref={drag?.setNodeRef}
      style={drag?.style}
      className={cn(
        "group relative flex items-center gap-0.5 rounded-2xl pr-1 transition-colors hover:bg-sunken focus-within:bg-sunken sm:gap-1 sm:pr-2",
        // The grip takes 1.5rem on the left; a row without one keeps the same room, so ticks line up across cards and when a list grows.
        drag ? "pl-0" : "pl-6",
        drag?.dragging && "z-30 bg-card shadow-pop",
      )}
    >
      {drag && (
        <button
          type="button"
          {...drag.handle}
          aria-label={`Reorder: ${task.title}`}
          title="Drag to reorder (or press Space, then the arrow keys)"
          className="flex h-11 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-faint/70 transition-colors hover:text-ink focus-visible:text-ink active:cursor-grabbing lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100"
        >
          <Icon name="grip" size={18} strokeWidth={3} />
        </button>
      )}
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
        {carried && (
          <button
            type="button"
            disabled={moving}
            onClick={() =>
              startMove(async () => {
                const r = await moveTask(task.id, today);
                showToast(r.message, r.ok ? "ok" : "error");
              })
            }
            className="mt-1.5 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent transition-colors hover:bg-accent/10 active:scale-95 disabled:opacity-60"
          >
            <Icon name="arrowUp" size={14} strokeWidth={2.2} />
            Move to today
          </button>
        )}
      </div>

      {/* Row actions: always there on a touch screen; on a desktop they appear on hover and keyboard focus, and a pinned star stays. */}
      <div className="flex items-center">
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
        <TaskMenu task={task} today={today} />
      </div>
    </li>
  );
}

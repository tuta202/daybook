"use client";

import { useOptimistic, useRef, useTransition, type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type Ref } from "react";
import { moveTask, setFocus } from "@/app/actions/tasks";
import { announceTick } from "@/components/celebrate";
import { Icon } from "@/components/icons";
import { tickTask, useQueuedTick } from "@/components/offline";
import { TaskMenu } from "@/components/task-menu";
import { toastResult } from "@/components/toaster";
import { HORIZON_STYLE, iconButtonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Horizon, Task } from "@/lib/types";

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

export type RowDrag = {
  setNodeRef: Ref<HTMLLIElement>;
  style: CSSProperties;
  dragging: boolean;
  handle: ButtonHTMLAttributes<HTMLButtonElement>;
  /** Lets a finger pick the row up by pressing and holding anywhere on it. */
  rowTouch: HTMLAttributes<HTMLLIElement>;
  up?: () => void;
  down?: () => void;
};

export function TaskRow({ task, goal, canPin, carried, today, drag, when }: { task: Task; goal?: { title: string; horizon: Horizon }; canPin: boolean; carried?: boolean; today: string; drag?: RowDrag; when?: string }) {
  // A tick that is still waiting to be sent (no network) wins over what the server last said.
  const queued = useQueuedTick(task.id);
  const [done, setDone] = useOptimistic(queued ?? Boolean(task.done_at));
  const [moving, startMove] = useTransition();
  const tick = useRef<HTMLButtonElement>(null);
  // While a move or delete is on its way to the server the row already folds away (it holds its height for the animation);
  // if the server refuses, this goes back to null and the row is simply there again.
  const [leavingFrom, setLeavingFrom] = useOptimistic<number | null>(null);
  const leave = (from: Element | null) => setLeavingFrom(from?.closest<HTMLLIElement>("li")?.offsetHeight ?? 0);
  const showPin = !carried && !done && (task.is_focus || canPin);

  return (
    <li
      ref={drag?.setNodeRef}
      style={leavingFrom === null ? drag?.style : ({ ...drag?.style, "--leave-h": `${leavingFrom}px` } as CSSProperties)}
      inert={leavingFrom !== null}
      {...drag?.rowTouch}
      className={cn(
        "group relative flex items-center gap-0.5 rounded-2xl pr-1 transition-colors hover:bg-sunken focus-within:bg-sunken sm:gap-1 sm:pr-2",
        // On a desktop the grip takes 1.5rem on the left; a row without one keeps the same room, so ticks line up across cards and when a list
        // grows. On a phone there is no grip (press and hold the row, or use the menu), so every row starts at the edge.
        drag ? "pl-0 pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]" : "pl-0 lg:pl-6",
        drag?.dragging && "z-30 bg-card shadow-pop",
        leavingFrom !== null && "animate-leave overflow-hidden",
      )}
    >
      {drag && (
        <button
          type="button"
          {...drag.handle}
          aria-label={`Reorder: ${task.title}`}
          title="Drag to reorder (or press Space, then the arrow keys)"
          className="hidden h-11 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-faint/70 transition-colors hover:text-ink focus-visible:text-ink active:cursor-grabbing lg:flex lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100"
        >
          <Icon name="grip" size={18} strokeWidth={3} />
        </button>
      )}
      <form
        action={async () => {
          setDone(!done);
          announceTick(task.id, !done, tick.current);
          await tickTask(task.id, !done);
        }}
      >
        <button
          ref={tick}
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
        <p className="break-words text-[0.9375rem] leading-snug sm:text-base">
          <span
            className={cn(
              "bg-no-repeat transition-[background-size,color] duration-300 ease-out [background-image:linear-gradient(currentColor,currentColor)] [background-position:0_55%] [box-decoration-break:clone] [-webkit-box-decoration-break:clone]",
              done ? "text-faint [background-size:100%_1.5px]" : "text-ink [background-size:0%_1.5px]",
            )}
          >
            {task.title}
          </span>
        </p>
        {when && <p className="mt-0.5 text-xs font-medium text-faint">{when}</p>}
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
            onClick={(e) => {
              const button = e.currentTarget;
              startMove(async () => {
                leave(button);
                toastResult(await moveTask(task.id, today));
              });
            }}
            className="mt-1.5 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent transition-colors hover:bg-accent/10 active:scale-95 disabled:opacity-60"
          >
            <Icon name="arrowUp" size={14} strokeWidth={2.2} />
            Move to today
          </button>
        )}
      </div>

      {/* Row actions: always there on a touch screen; on a desktop they appear on hover and keyboard focus, and a pinned star stays. */}
      <div className="flex items-center">
        {/* On a phone the star lives in the menu (the row has little room); a day planned ahead still shows that it is pinned. */}
        {task.is_focus && task.day !== today && !done && (
          <span className="mr-1 text-accent lg:hidden" title="Pinned to the 3 that matter">
            <Icon name="star" size={16} fill="currentColor" />
          </span>
        )}
        {showPin && (
          <form action={setFocus.bind(null, task.id, !task.is_focus)} className="hidden lg:block">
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
        <TaskMenu task={task} today={today} onLeave={leave} pin={showPin} moveUp={drag?.up} moveDown={drag?.down} />
      </div>
    </li>
  );
}

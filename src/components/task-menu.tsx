"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { deleteTask, moveTask, setFocus, setTaskGoal } from "@/app/actions/tasks";
import { ConfirmDialog } from "@/components/confirm-action";
import { DatePicker, Field, Select } from "@/components/controls";
import { useGoalChoices } from "@/components/goal-choices";
import { Icon, type IconName } from "@/components/icons";
import { toastResult } from "@/components/toaster";
import { Button, iconButtonClass } from "@/components/ui";
import { PLAN_AHEAD_DAYS, addDays } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { compareGoals, goalWhen } from "@/lib/goals";
import type { Task } from "@/lib/types";

const ITEM = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors hover:bg-sunken focus-visible:bg-sunken focus-visible:outline-none disabled:opacity-50";

function MenuItem({ icon, label, onClick, disabled, danger }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} disabled={disabled} className={cn(ITEM, danger && "text-danger hover:bg-danger-soft focus-visible:bg-danger-soft")}>
      <Icon name={icon} size={18} className={danger ? undefined : "text-faint"} />
      {label}
    </button>
  );
}

/** A finished task stays on the day it was done: it can change its goal or be deleted, nothing else. */
export function TaskMenu({ task, today, onLeave, pin, moveUp, moveDown }: { task: Task; today: string; onLeave: (from: Element | null) => void; pin?: boolean; moveUp?: () => void; moveDown?: () => void }) {
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const [picking, setPicking] = useState(false);
  const [choosingGoal, setChoosingGoal] = useState(false);
  const goals = useGoalChoices();
  const [pending, start] = useTransition();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const goalSheet = useRef<HTMLDialogElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const menuId = useId();
  const tomorrow = addDays(today, 1);
  const done = Boolean(task.done_at);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const items = () => Array.from(panel.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? []);

  const openMenu = (focusLast = false) => {
    const r = button.current?.getBoundingClientRect();
    if (r) setAbove(window.innerHeight - r.bottom < 240 && r.top > window.innerHeight - r.bottom);
    setOpen(true);
    // Wait for the panel to exist, then put the keyboard on its first (or last) item.
    requestAnimationFrame(() => {
      const list = items();
      (focusLast ? list[list.length - 1] : list[0])?.focus();
    });
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };

  const moveTo = (day: string) => {
    close(false);
    start(async () => {
      onLeave(root.current);
      toastResult(await moveTask(task.id, day));
    });
  };
  const askDelete = () => {
    close(false);
    confirm.current?.showModal();
  };
  const remove = async () => {
    confirm.current?.close();
    onLeave(root.current);
    toastResult(await deleteTask(task.id));
  };
  // Reordering and pinning stay in the list (no row leaves), so there is nothing to wait for or to say.
  const reorder = (run: () => void) => {
    close(false);
    run();
  };
  const togglePin = () => {
    close(false);
    start(async () => {
      await setFocus(task.id, !task.is_focus);
    });
  };
  const pickDate = () => {
    close(false);
    setPicking(true);
    sheet.current?.showModal();
  };

  const pickGoal = () => {
    close(false);
    setChoosingGoal(true);
    goalSheet.current?.showModal();
  };
  const changeGoal = (goalId: string) => {
    goalSheet.current?.close();
    if (goalId === (task.goal_id ?? "")) return;
    start(async () => {
      toastResult(await setTaskGoal(task.id, goalId || null));
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = e.key === "ArrowDown" ? (at + 1) % list.length : (at - 1 + list.length) % list.length;
      list[next]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      list[e.key === "Home" ? 0 : list.length - 1]?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`More for: ${task.title}`}
        title="Move to another day, change the goal, or delete"
        disabled={pending}
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            openMenu();
          } else if (e.key === "ArrowUp" && !open) {
            e.preventDefault();
            openMenu(true);
          }
        }}
        className={cn(iconButtonClass, open ? "bg-ink/5 text-ink" : "lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100", pending && "opacity-50")}
      >
        <Icon name="more" size={20} strokeWidth={2.6} />
      </button>

      {open && (
        <div
          ref={panel}
          id={menuId}
          role="menu"
          aria-label={`Actions for ${task.title}`}
          onKeyDown={onKeyDown}
          className={cn("absolute right-0 z-40 w-60 animate-menu rounded-2xl bg-card p-1.5 shadow-pop", above ? "bottom-full mb-1 origin-bottom-right" : "top-full mt-1 origin-top-right")}
        >
          {moveUp && <MenuItem icon="arrowUp" label="Move up" onClick={() => reorder(moveUp)} disabled={pending} />}
          {moveDown && <MenuItem icon="arrowDown" label="Move down" onClick={() => reorder(moveDown)} disabled={pending} />}
          {pin && <MenuItem icon="star" label={task.is_focus ? "Unpin from the 3 that matter" : "Pin to the 3 that matter"} onClick={togglePin} disabled={pending} />}
          {(moveUp || moveDown || pin) && !done && <div role="separator" className="mx-2 my-1 h-px bg-line" />}
          {!done && task.day !== today && <MenuItem icon="arrowUp" label="Move to today" onClick={() => moveTo(today)} disabled={pending} />}
          {!done && task.day !== tomorrow && <MenuItem icon="arrowRight" label="Push to tomorrow" onClick={() => moveTo(tomorrow)} disabled={pending} />}
          {!done && <MenuItem icon="calendar" label="Pick another day…" onClick={pickDate} disabled={pending} />}
          <MenuItem icon="target" label="Change goal…" onClick={pickGoal} disabled={pending} />
          <div role="separator" className="mx-2 my-1 h-px bg-line" />
          <MenuItem icon="trash" label="Delete task" onClick={askDelete} disabled={pending} danger />
        </div>
      )}

      <ConfirmDialog dialogRef={confirm} action={remove} title="Delete this task?" confirmLabel="Delete task">
        <p>
          &ldquo;{task.title}&rdquo; will be removed.{done ? " It also leaves the count for the day it was done." : ""}
        </p>
      </ConfirmDialog>

      <dialog
        ref={sheet}
        aria-label="Move to another day"
        onClose={() => setPicking(false)}
        onClick={(e) => {
          if (e.target === sheet.current) sheet.current?.close();
        }}
        className="sheet m-0 mt-auto w-full max-w-none overflow-visible rounded-t-[1.75rem] border-0 bg-card p-0 shadow-pop sm:m-auto sm:max-w-[24rem] sm:rounded-[1.75rem]"
      >
        <div className="space-y-4 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
          <div className="mx-auto -mt-1 h-1 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden />
          <div>
            <h2 className="text-2xl">Move to another day</h2>
            <p className="mt-1 truncate text-sm text-muted">{task.title}</p>
          </div>
          {picking && (
            <DatePicker
              name="day"
              ariaLabel="Day"
              inline
              value={task.day}
              today={today}
              min={today}
              max={addDays(today, PLAN_AHEAD_DAYS)}
              onChange={(d) => {
                sheet.current?.close();
                if (d && d !== task.day) moveTo(d);
              }}
            />
          )}
          <div className="flex justify-end">
            <Button type="button" variant="ghost" onClick={() => sheet.current?.close()}>
              Cancel
            </Button>
          </div>
        </div>
      </dialog>
      <dialog
        ref={goalSheet}
        aria-label="Change goal"
        onClose={() => setChoosingGoal(false)}
        onClick={(e) => {
          if (e.target === goalSheet.current) goalSheet.current?.close();
        }}
        className="sheet m-0 mt-auto w-full max-w-none overflow-visible rounded-t-[1.75rem] border-0 bg-card p-0 shadow-pop sm:m-auto sm:max-w-[24rem] sm:rounded-[1.75rem]"
      >
        <div className="space-y-4 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
          <div className="mx-auto -mt-1 h-1 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden />
          <div>
            <h2 className="text-2xl">Change goal</h2>
            <p className="mt-1 truncate text-sm text-muted">{task.title}</p>
          </div>
          {choosingGoal && (
            <Field label="Which goal does it serve?" custom>
              <Select
                name="goal_id"
                value={task.goal_id ?? ""}
                onChange={changeGoal}
                options={[{ value: "", label: "No goal" }, ...[...goals].sort(compareGoals).map((g) => ({ value: g.id, label: g.title, meta: goalWhen(g), tone: g.horizon }))]}
              />
            </Field>
          )}
          <div className="flex justify-end">
            <Button type="button" variant="ghost" onClick={() => goalSheet.current?.close()}>
              Cancel
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

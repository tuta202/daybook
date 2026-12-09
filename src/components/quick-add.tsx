"use client";

import { usePathname } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import type { FormState } from "@/app/actions";
import { DatePicker, Field, Segmented, Select, ToggleRow } from "@/components/controls";
import { Icon } from "@/components/icons";
import { submitTask } from "@/components/offline";
import { Button, Kbd, inputClass } from "@/components/ui";
import { PLAN_AHEAD_DAYS, addDays } from "@/lib/dates";
import { compareGoals, goalWhen } from "@/lib/goals";
import { cn } from "@/lib/cn";
import type { Goal } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

export const QUICK_ADD_EVENT = "daybook:quick-add";

export type When = "today" | "tomorrow" | "date";

/** Opens the quick-add sheet from anywhere (the empty focus slots on Today use it); `when` picks the day it starts on. */
export function openQuickAdd(opts: { focus?: boolean; when?: Exclude<When, "date">; goalId?: string } = {}) {
  window.dispatchEvent(new CustomEvent(QUICK_ADD_EVENT, { detail: opts }));
}

/** A sheet that rises from the bottom on a phone and sits in the middle on a desktop; the N key opens it. */
export function QuickAdd({ goals, today }: { goals: Pick<Goal, "id" | "title" | "horizon" | "due_date">[]; today: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const focusRef = useRef<HTMLInputElement>(null);
  const idRef = useRef<HTMLInputElement>(null);
  // `submitTask` sends it now, or keeps it on the device when there is no network.
  const [state, action, pending] = useActionState<FormState, FormData>((_prev, form) => submitTask(form), null);
  const submit = useSubmit(action);
  const [when, setWhen] = useState<When>("today");
  const [date, setDate] = useState("");
  // A new `session` number makes the goal picker start over, on the goal the sheet was opened for (or none).
  const [pick, setPick] = useState({ session: 0, goalId: "" });
  const tomorrow = addDays(today, 1);
  // The round "+" floats over the three main screens; on a form it would sit on top of the form itself.
  const showFab = ["/today", "/goals", "/review"].includes(usePathname());

  useEffect(() => {
    const open = (focus: boolean, start: When = "today", goalId = "") => {
      if (!dialog.current || dialog.current.open) return;
      formRef.current?.reset();
      if (idRef.current) idRef.current.value = crypto.randomUUID(); // one id per sheet opening: a retry never adds the task twice
      setWhen(start);
      setDate("");
      setPick((p) => ({ session: p.session + 1, goalId }));
      if (focusRef.current) focusRef.current.checked = focus;
      dialog.current.showModal();
      titleRef.current?.focus();
    };
    const onEvent = (e: Event) => {
      const d = (e as CustomEvent<{ focus?: boolean; when?: When; goalId?: string }>).detail;
      open(Boolean(d?.focus), d?.when, d?.goalId);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(t.tagName))) return;
      e.preventDefault();
      open(false);
    };
    window.addEventListener(QUICK_ADD_EVENT, onEvent);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(QUICK_ADD_EVENT, onEvent);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (state?.ok) dialog.current?.close();
  }, [state]);

  const options = [
    { value: "", label: "No goal" },
    ...[...goals].sort(compareGoals).map((g) => ({ value: g.id, label: g.title, meta: goalWhen(g), tone: g.horizon })),
  ];

  return (
    <>
      {/* The sidebar has its own button on a desktop. */}
      {showFab && (
        <button
          type="button"
          onClick={() => openQuickAdd()}
          aria-label="Add a task"
          className="fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom))] right-4 z-20 flex size-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-button transition-[transform,background-color] hover:bg-accent-hover active:scale-90 lg:hidden"
        >
          <Icon name="plus" size={26} strokeWidth={2.4} />
        </button>
      )}

      <dialog
        ref={dialog}
        aria-labelledby="quick-add-title"
        onClick={(e) => {
          // A click on the backdrop lands on the dialog itself; the padding lives on the inner box so it never counts.
          if (e.target === dialog.current) dialog.current?.close();
        }}
        className="sheet m-0 mt-auto w-full max-w-none overflow-visible [@media(max-height:640px)]:overflow-y-auto rounded-t-[1.75rem] border-0 bg-card p-0 shadow-pop sm:m-auto sm:max-w-[28rem] sm:rounded-[1.75rem]"
      >
        <form ref={formRef} onSubmit={submit} className="space-y-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
          <div className="mx-auto -mt-1 h-1 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden />
          <div className="flex items-center justify-between gap-3">
            <h2 id="quick-add-title" className="text-2xl">
              Add a task
            </h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="-mr-2 flex size-10 items-center justify-center rounded-xl text-faint transition-colors hover:bg-ink/5 hover:text-ink">
              <Icon name="x" size={20} />
            </button>
          </div>

          <input ref={idRef} type="hidden" name="id" />
          <Field label="What needs doing?">
            <input ref={titleRef} name="title" required maxLength={200} autoComplete="off" placeholder="Call the dentist, outline chapter 2…" className={cn(inputClass, "min-h-14 text-lg lg:min-h-14 lg:text-lg")} />
          </Field>

          <Field label="When?" custom>
            <Segmented
              name="when"
              value={when}
              onChange={setWhen}
              options={[
                { value: "today", label: "Today" },
                { value: "tomorrow", label: "Tomorrow" },
                { value: "date", label: "Pick a date" },
              ]}
            />
          </Field>
          {when === "date" ? (
            <div className="-mt-2">
              <DatePicker name="day" ariaLabel="Day" value={date} onChange={setDate} today={today} min={today} max={addDays(today, PLAN_AHEAD_DAYS)} />
            </div>
          ) : (
            <input type="hidden" name="day" value={when === "tomorrow" ? tomorrow : today} />
          )}

          <Field label="Which goal does it serve?" hint="Optional, but it is what keeps the day pointed somewhere." custom>
            <Select key={pick.session} name="goal_id" options={options} defaultValue={pick.goalId} />
          </Field>

          <ToggleRow inputRef={focusRef} name="is_focus" icon="star" label="One of the 3 that matter" hint={when === "today" ? "Pinned to the top of your day" : "Pinned to the top of that day"} />

          {state?.error && (
            <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">
              {state.error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <span className="mr-auto hidden items-center gap-1.5 text-xs text-faint sm:flex">
              <Kbd>Esc</Kbd> to close
            </span>
            <Button type="button" variant="ghost" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || (when === "date" && !date)} className="min-w-24">
              {pending ? "Adding…" : "Add task"}
            </Button>
          </div>
        </form>
      </dialog>

      {/* A task added for another day leaves the sheet and nothing on screen changes, so say where it went. */}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 lg:bottom-8">
        {state?.message && (
          <p key={state.at} className="flex animate-toast items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-paper shadow-pop">
            <Icon name="check" size={16} strokeWidth={2.8} className="text-moss-soft" />
            {state.message}
          </p>
        )}
      </div>
    </>
  );
}

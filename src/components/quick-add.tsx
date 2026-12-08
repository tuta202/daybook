"use client";

import { useActionState, useEffect, useRef } from "react";
import { addTask, type FormState } from "@/app/actions";
import { Field, Select, ToggleRow } from "@/components/controls";
import { Icon } from "@/components/icons";
import { Button, Kbd, inputClass } from "@/components/ui";
import { HORIZON_LABEL } from "@/lib/goals";
import { cn } from "@/lib/cn";
import type { Goal } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

export const QUICK_ADD_EVENT = "daybook:quick-add";

/** Opens the quick-add sheet from anywhere (the empty focus slots on Today use it). */
export function openQuickAdd(opts: { focus?: boolean } = {}) {
  window.dispatchEvent(new CustomEvent(QUICK_ADD_EVENT, { detail: opts }));
}

/** A sheet that rises from the bottom on a phone and sits in the middle on a desktop; the N key opens it. */
export function QuickAdd({ goals }: { goals: Pick<Goal, "id" | "title" | "horizon">[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const focusRef = useRef<HTMLInputElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(addTask, null);
  const submit = useSubmit(action);

  useEffect(() => {
    const open = (focus: boolean) => {
      if (!dialog.current || dialog.current.open) return;
      formRef.current?.reset();
      if (focusRef.current) focusRef.current.checked = focus;
      dialog.current.showModal();
      titleRef.current?.focus();
    };
    const onEvent = (e: Event) => open(Boolean((e as CustomEvent<{ focus?: boolean }>).detail?.focus));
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
    ...goals.map((g) => ({ value: g.id, label: g.title, meta: HORIZON_LABEL[g.horizon], tone: g.horizon })),
  ];

  return (
    <>
      {/* The sidebar has its own button on a desktop. */}
      <button
        type="button"
        onClick={() => openQuickAdd()}
        aria-label="Add a task for today"
        className="fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom))] right-4 z-20 flex size-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-button transition-[transform,background-color] hover:bg-accent-hover active:scale-90 lg:hidden"
      >
        <Icon name="plus" size={26} strokeWidth={2.4} />
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="quick-add-title"
        onClick={(e) => {
          // A click on the backdrop lands on the dialog itself; the padding lives on the inner box so it never counts.
          if (e.target === dialog.current) dialog.current?.close();
        }}
        className="sheet m-0 mt-auto w-full max-w-none overflow-visible rounded-t-[1.75rem] border-0 bg-card p-0 shadow-pop sm:m-auto sm:max-w-[28rem] sm:rounded-[1.75rem]"
      >
        <form ref={formRef} onSubmit={submit} className="space-y-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
          <div className="mx-auto -mt-1 h-1 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden />
          <div className="flex items-center justify-between gap-3">
            <h2 id="quick-add-title" className="text-2xl">
              Add to today
            </h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="-mr-2 flex size-10 items-center justify-center rounded-xl text-faint transition-colors hover:bg-ink/5 hover:text-ink">
              <Icon name="x" size={20} />
            </button>
          </div>

          <Field label="What needs doing?">
            <input ref={titleRef} name="title" required maxLength={200} autoComplete="off" placeholder="Call the dentist, outline chapter 2…" className={cn(inputClass, "min-h-14 text-lg lg:min-h-14 lg:text-lg")} />
          </Field>

          <Field label="Which goal does it serve?" hint="Optional, but it is what keeps the day pointed somewhere." custom>
            <Select name="goal_id" options={options} defaultValue="" />
          </Field>

          <ToggleRow inputRef={focusRef} name="is_focus" icon="star" label="One of today's 3 that matter" hint="Pinned to the top of your day" />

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
            <Button type="submit" disabled={pending} className="min-w-24">
              {pending ? "Adding…" : "Add task"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

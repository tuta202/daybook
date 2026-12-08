"use client";

import { useActionState, useEffect, useRef } from "react";
import { addTask, type FormState } from "@/app/actions";
import { Button, Field, inputClass } from "@/components/ui";
import type { Goal } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

export const QUICK_ADD_EVENT = "daybook:quick-add";

/** Opens the quick-add sheet from anywhere (the empty focus slots on Today use it). */
export function openQuickAdd(opts: { focus?: boolean } = {}) {
  window.dispatchEvent(new CustomEvent(QUICK_ADD_EVENT, { detail: opts }));
}

/** A paper sheet that slides up on a phone and sits in the middle on a desktop; the N key opens it. */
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
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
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

  return (
    <>
      <button
        type="button"
        onClick={() => openQuickAdd()}
        aria-label="Add a task for today"
        className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-20 flex size-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-paper hover:bg-accent-hover lg:bottom-8 lg:right-8"
      >
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="quick-add-title"
        className="m-0 mt-auto w-full max-w-none rounded-t-3xl border border-line bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-paper sm:m-auto sm:max-w-md sm:rounded-3xl"
      >
        <form ref={formRef} onSubmit={submit} className="space-y-4">
          <h2 id="quick-add-title" className="text-xl">
            Add to today
          </h2>
          <Field label="What needs doing?">
            <input ref={titleRef} name="title" required maxLength={200} autoComplete="off" className={inputClass} />
          </Field>
          <Field label="Which goal does it serve?" hint="Optional, but it is what keeps the day pointed somewhere.">
            <select name="goal_id" defaultValue="" className={inputClass}>
              <option value="">No goal</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.horizon})
                </option>
              ))}
            </select>
          </Field>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input ref={focusRef} type="checkbox" name="is_focus" className="size-5 accent-[var(--accent)]" />
            One of today&apos;s 3 things that matter most
          </label>
          {state?.error && (
            <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              {state.error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Adding…" : "Add"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

"use client";

import { useEffect, useState } from "react";
import { undoTask, type TaskResult } from "@/app/actions";
import { Icon } from "@/components/icons";

const TOAST_EVENT = "daybook:toast";

type Tone = "ok" | "error";
/** A button on the toast ("Undo"); the toast stays a little longer so there is time to use it. */
type ToastAction = { label: string; run: () => void | Promise<void> };
type ToastState = { message: string; tone: Tone; action?: ToastAction; at: number };

/** Says something short at the bottom of the screen (a task moved, a change that did not save). Shown by <Toaster />. */
export function showToast(message: string, tone: Tone = "ok", action?: ToastAction) {
  if (message) window.dispatchEvent(new CustomEvent<Omit<ToastState, "at">>(TOAST_EVENT, { detail: { message, tone, action } }));
}

/** Shows what a task action answered; when it can be taken back, the toast offers "Undo". */
export function toastResult(r: TaskResult) {
  const { undo } = r;
  showToast(
    r.message,
    r.ok ? "ok" : "error",
    undo && {
      label: "Undo",
      run: async () => {
        const back = await undoTask(undo);
        showToast(back.message, back.ok ? "ok" : "error");
      },
    },
  );
}

export function Toaster() {
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    const on = (e: Event) => setToast({ ...(e as CustomEvent<Omit<ToastState, "at">>).detail, at: Date.now() });
    window.addEventListener(TOAST_EVENT, on);
    return () => window.removeEventListener(TOAST_EVENT, on);
  }, []);

  // The animation fades it out at the end (about 3.6 s, or 6.5 s with a button); drop it from the page just after that.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 6600 : 3700);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 lg:bottom-8">
      {toast && (
        <p
          key={toast.at}
          style={toast.action ? { animationDuration: "6.5s" } : undefined}
          className="flex max-w-md animate-toast items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-paper shadow-pop"
        >
          <Icon name={toast.tone === "error" ? "x" : "check"} size={16} strokeWidth={2.8} className={toast.tone === "error" ? "shrink-0 text-danger-soft" : "shrink-0 text-moss-soft"} />
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                const { run } = toast.action!;
                setToast(null);
                void run();
              }}
              className="pointer-events-auto -my-1 -mr-2 ml-1 min-h-9 shrink-0 rounded-xl px-3 font-bold text-accent-soft underline-offset-4 transition-colors hover:underline focus-visible:underline"
            >
              {toast.action.label}
            </button>
          )}
        </p>
      )}
    </div>
  );
}

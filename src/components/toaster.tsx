"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";

const TOAST_EVENT = "daybook:toast";

/** Says something short at the bottom of the screen (a task moved, a change that did not save). Shown by <Toaster />. */
export function showToast(message: string, tone: "ok" | "error" = "ok") {
  if (message) window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { message, tone } }));
}

export function Toaster() {
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "error"; at: number } | null>(null);

  useEffect(() => {
    const on = (e: Event) => setToast({ ...(e as CustomEvent<{ message: string; tone: "ok" | "error" }>).detail, at: Date.now() });
    window.addEventListener(TOAST_EVENT, on);
    return () => window.removeEventListener(TOAST_EVENT, on);
  }, []);

  // The animation fades it out after about 3.6 seconds; drop it from the page after that.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3700);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 lg:bottom-8">
      {toast && (
        <p key={toast.at} className="flex max-w-md animate-toast items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-paper shadow-pop">
          <Icon name={toast.tone === "error" ? "x" : "check"} size={16} strokeWidth={2.8} className={toast.tone === "error" ? "shrink-0 text-danger-soft" : "shrink-0 text-moss-soft"} />
          {toast.message}
        </p>
      )}
    </div>
  );
}

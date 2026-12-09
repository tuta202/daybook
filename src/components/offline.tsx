"use client";

import { useEffect, useSyncExternalStore } from "react";
import { addTask, toggleHabit, toggleTask, type FormState } from "@/app/actions";
import { Icon } from "@/components/icons";
import { showToast } from "@/components/toaster";
import { isNetworkError, type NewOp, type QueuedOp } from "@/lib/offline-queue";
import { EMPTY, clearQueue, dequeue, enqueue, getQueue, subscribeQueue } from "@/lib/offline-store";

// Ticking a task or a habit, and adding a task, keep working without a network: the change is written to this device, shown at once,
// and sent as soon as the connection is back (and again if the first try fails halfway). Nothing else is queued.

const subscribeOnline = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};
const useOnline = () =>
  useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

/** The changes still waiting to be sent. */
export const useQueue = () => useSyncExternalStore(subscribeQueue, getQueue, () => EMPTY);

/** The newest waiting answer for a task (done or not), or undefined when nothing is waiting for it. */
export function useQueuedTick(taskId: string): boolean | undefined {
  const queue = useQueue();
  for (let i = queue.length - 1; i >= 0; i--) {
    const op = queue[i];
    if (op.kind === "toggleTask" && op.taskId === taskId) return op.done;
  }
  return undefined;
}

export function useQueuedHabit(habitId: string, day: string): boolean | undefined {
  const queue = useQueue();
  for (let i = queue.length - 1; i >= 0; i--) {
    const op = queue[i];
    if (op.kind === "toggleHabit" && op.habitId === habitId && op.day === day) return op.done;
  }
  return undefined;
}

type Outcome = "ok" | "retry" | "dropped";

async function send(op: QueuedOp): Promise<Outcome> {
  try {
    if (op.kind === "toggleTask") await toggleTask(op.taskId, op.done);
    else if (op.kind === "toggleHabit") await toggleHabit(op.habitId, op.day, op.done);
    else {
      const form = new FormData();
      for (const [k, v] of Object.entries(op.fields)) form.set(k, v);
      const r = await addTask(null, form);
      if (r?.error) {
        showToast(`“${op.fields.title}” was not added: ${r.error}`, "error");
        return "dropped";
      }
    }
    return "ok";
  } catch (e) {
    if (isNetworkError(e)) return "retry";
    showToast("A change made while offline could not be saved.", "error"); // do not let one bad change block the ones behind it
    return "dropped";
  }
}

let flushing: Promise<void> | null = null;

/** Sends what is waiting, oldest first, and stops at the first change that fails for lack of a network. */
export function flush(): Promise<void> {
  if (flushing) return flushing.then(() => flush()); // a change added meanwhile is picked up by the next round
  if (!navigator.onLine || getQueue().length === 0) return Promise.resolve();
  flushing = (async () => {
    for (const op of [...getQueue()]) {
      if (!getQueue().some((o) => o.id === op.id)) continue; // replaced by a newer change while waiting
      const outcome = await send(op);
      if (outcome === "retry") break;
      dequeue(op.id);
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/**
 * Before signing out: send what is waiting (up to a few seconds), then forget the rest, so that nothing made by this person is ever
 * sent into someone else's account on the same browser.
 */
export async function settleBeforeSignOut() {
  await Promise.race([flush(), new Promise((resolve) => setTimeout(resolve, 4000))]);
  clearQueue();
}

/** Tick a task: written to the queue first, then sent; the screen follows the queue until the server has it. */
export async function tickTask(taskId: string, done: boolean) {
  enqueue({ kind: "toggleTask", taskId, done });
  await flush();
}

export async function tickHabit(habitId: string, day: string, done: boolean) {
  enqueue({ kind: "toggleHabit", habitId, day, done });
  await flush();
}

const SAVED_HERE = "Saved on this device. It will be added when you are back online.";

/**
 * Adds a task from the sheet. Online it goes straight to the server (so a mistake is answered on the spot); with no network it waits
 * in the queue. The `id` field, made by the sheet, keeps a retry from adding the same task twice.
 */
export async function submitTask(form: FormData): Promise<FormState> {
  const queue = (): FormState => {
    const fields: Record<string, string> = {};
    for (const [k, v] of form.entries()) if (typeof v === "string") fields[k] = v;
    const op: NewOp = { kind: "addTask", fields };
    enqueue(op);
    return { ok: true, at: Date.now(), message: SAVED_HERE };
  };
  if (!navigator.onLine) return queue();
  try {
    return await addTask(null, form);
  } catch (e) {
    if (isNetworkError(e)) return queue();
    throw e;
  }
}

/** Tasks added while offline for this day, shown in the list until they are sent. */
export function PendingTasks({ day }: { day: string }) {
  const mine = useQueue().filter((o): o is Extract<QueuedOp, { kind: "addTask" }> => o.kind === "addTask" && o.fields.day === day);
  if (mine.length === 0) return null;
  return (
    <ul className="mt-1" aria-label="Waiting to be sent">
      {mine.map((o) => (
        <li key={o.id} className="flex items-center gap-3 rounded-2xl px-1 py-2 opacity-80 sm:px-2">
          <span className="flex size-11 items-center justify-center lg:size-10">
            <span className="size-6 rounded-full border-2 border-dashed border-line-strong" />
          </span>
          <span className="min-w-0 flex-1 break-words text-[0.9375rem] leading-snug sm:text-base">{o.fields.title}</span>
          <span className="shrink-0 rounded-full bg-sunken px-2.5 py-1 text-xs font-semibold text-muted">Waiting to be sent</span>
        </li>
      ))}
    </ul>
  );
}

/** Starts the sending (when the page opens, the connection returns, the app comes back to the front) and says when changes are waiting. */
export function OfflineSync() {
  const online = useOnline();
  const waiting = useQueue().length;

  useEffect(() => {
    const go = () => void flush();
    const onVisible = () => {
      if (document.visibilityState === "visible") go();
    };
    go();
    window.addEventListener("online", go);
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(() => {
      if (getQueue().length > 0) go();
    }, 15_000);
    return () => {
      window.removeEventListener("online", go);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, []);

  if (online && waiting === 0) return null;
  const text = !online ? (waiting ? `Offline. ${waiting} ${waiting === 1 ? "change is" : "changes are"} kept on this device.` : "Offline. Ticks and new tasks are kept on this device.") : `Sending ${waiting} ${waiting === 1 ? "change" : "changes"}…`;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex justify-center px-4">
      <p className="flex max-w-md animate-fade items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper shadow-pop sm:text-sm">
        <Icon name={online ? "check" : "wifiOff"} size={15} strokeWidth={2.4} className="shrink-0" />
        {text}
      </p>
    </div>
  );
}

import { parseQueue, withOp, type NewOp, type QueuedOp } from "@/lib/offline-queue";

// The queue lives in localStorage (it survives a reload and a closed tab) and is read through useSyncExternalStore, so every part
// of the screen that cares (a ticked row, the banner) follows it. Browser only: nothing here runs on the server.

const KEY = "daybook:queue:v1";
export const EMPTY: QueuedOp[] = [];

let cache: QueuedOp[] | null = null;
const listeners = new Set<() => void>();

function load(): QueuedOp[] {
  try {
    return parseQueue(window.localStorage.getItem(KEY));
  } catch {
    return []; // storage blocked (private window): the queue then only lives until the page closes
  }
}

/** The same array until the queue changes, as useSyncExternalStore needs. */
export function getQueue(): QueuedOp[] {
  if (cache === null) cache = load();
  return cache;
}

function set(next: QueuedOp[]) {
  cache = next.length ? next : EMPTY;
  try {
    if (next.length) window.localStorage.setItem(KEY, JSON.stringify(next));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* kept in memory only */
  }
  listeners.forEach((l) => l());
}

export function enqueue(op: NewOp) {
  set(withOp(getQueue(), { ...op, id: crypto.randomUUID() } as QueuedOp));
}

export function dequeue(id: string) {
  set(getQueue().filter((o) => o.id !== id));
}

/** Forgets everything waiting (when the person signs out: it must not be sent into the next person's account). */
export function clearQueue() {
  set([]);
}

export function subscribeQueue(onChange: () => void) {
  listeners.add(onChange);
  // Another tab changed the queue: read it again.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = load();
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

// The changes made while there was no network, kept on the device until they can be sent. Only three kinds of change wait: ticking a
// task, ticking a habit and adding a task, the things done on the go. Everything else needs a connection and says so.
//
// The pure parts live here (what the queue holds, how a new change replaces an older one, what counts as "no network"), so they can be
// tested; the browser storage and the sending are in `offline-store.ts` and `components/offline.tsx`.

export type QueuedOp =
  | { id: string; kind: "toggleTask"; taskId: string; done: boolean }
  | { id: string; kind: "toggleHabit"; habitId: string; day: string; done: boolean }
  /** `fields` are the form fields of the "Add a task" sheet as text (including the client-made `id`, so sending twice adds it once). */
  | { id: string; kind: "addTask"; fields: Record<string, string> };

export type NewOp = QueuedOp extends infer O ? (O extends QueuedOp ? Omit<O, "id"> : never) : never;

/** What a change is about: a newer change about the same thing replaces the older one (ticks are absolute: done or not done). */
export function subjectOf(op: NewOp | QueuedOp): string {
  if (op.kind === "toggleTask") return `task:${op.taskId}`;
  if (op.kind === "toggleHabit") return `habit:${op.habitId}:${op.day}`;
  return `add:${op.fields.id ?? op.fields.title}`;
}

/** The queue after adding `op`: the same subject is dropped from where it was and goes to the end. */
export function withOp(queue: QueuedOp[], op: QueuedOp): QueuedOp[] {
  const subject = subjectOf(op);
  return [...queue.filter((o) => subjectOf(o) !== subject), op];
}

const isText = (v: unknown): v is string => typeof v === "string";

/** Reads the stored queue; anything that does not look right is left out instead of breaking the app. */
export function parseQueue(raw: string | null): QueuedOp[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: QueuedOp[] = [];
  for (const o of data) {
    if (!o || typeof o !== "object" || !isText((o as { id?: unknown }).id)) continue;
    const op = o as Record<string, unknown>;
    if (op.kind === "toggleTask" && isText(op.taskId) && typeof op.done === "boolean") out.push(op as QueuedOp);
    else if (op.kind === "toggleHabit" && isText(op.habitId) && isText(op.day) && typeof op.done === "boolean") out.push(op as QueuedOp);
    else if (op.kind === "addTask" && op.fields && typeof op.fields === "object" && Object.values(op.fields).every(isText)) out.push(op as QueuedOp);
  }
  return out;
}

/** Did a call fail because the network is not there (as opposed to the server answering "no")? */
export function isNetworkError(e: unknown): boolean {
  if (e instanceof TypeError) return true; // what fetch throws when it cannot connect
  const message = e instanceof Error ? e.message : String(e);
  return /failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(message);
}

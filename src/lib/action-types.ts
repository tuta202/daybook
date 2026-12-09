/** `at` makes each answer a new object, so the same message can show again. */
export type FormState = { error?: string; ok?: boolean; message?: string; at?: number } | null;

export type UndoInfo =
  | { kind: "move"; id: string; day: string; is_focus: boolean; position: number }
  | { kind: "delete"; task: { id: string; title: string; day: string; is_focus: boolean; goal_id: string | null; done_at: string | null; created_at: string; position: number } };

export type TaskResult = { ok: boolean; message: string; undo?: UndoInfo };

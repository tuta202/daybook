"use client";

import { useActionState } from "react";
import { saveCheckin, type FormState } from "@/app/actions";
import { Button, Field } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useSubmit } from "@/lib/use-submit";

const MOODS = [
  { v: 1, label: "Rough" },
  { v: 2, label: "Low" },
  { v: 3, label: "Okay" },
  { v: 4, label: "Good" },
  { v: 5, label: "Great" },
] as const;

function Status({ state, pending }: { state: FormState; pending: boolean }) {
  return (
    <span role="status" className="text-sm text-faint">
      {pending ? "Saving…" : state?.error ? <span className="text-danger">{state.error}</span> : state?.ok ? "Saved" : ""}
    </span>
  );
}

export function IntentionForm({ day, intention }: { day: string; intention: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCheckin, null);
  const submit = useSubmit(action);
  return (
    <form onSubmit={submit} className="space-y-2">
      <input type="hidden" name="day" value={day} />
      <Field label="What would make today a good day?">
        <textarea name="intention" defaultValue={intention} rows={2} maxLength={500} className="ruled w-full resize-none rounded-lg border border-line-strong bg-card px-3 text-base lg:text-sm" />
      </Field>
      <div className="flex items-center justify-between">
        <Status state={state} pending={pending} />
        <Button type="submit" variant="secondary" disabled={pending}>
          Save
        </Button>
      </div>
    </form>
  );
}

export function ReflectionForm({ day, reflection, mood }: { day: string; reflection: string; mood: number | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCheckin, null);
  const submit = useSubmit(action);
  return (
    <form onSubmit={submit} className="space-y-3">
      <input type="hidden" name="day" value={day} />
      <Field label="How did today go? What carries over to tomorrow?">
        <textarea name="reflection" defaultValue={reflection} rows={3} maxLength={1000} className="ruled w-full resize-none rounded-lg border border-line-strong bg-card px-3 text-base lg:text-sm" />
      </Field>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Mood</legend>
        <div className="flex flex-wrap gap-2">
          {MOODS.map((m) => (
            <label key={m.v} className="cursor-pointer">
              <input type="radio" name="mood" value={m.v} defaultChecked={mood === m.v} className="peer sr-only" />
              <span className={cn("inline-flex min-h-11 items-center rounded-lg border border-line-strong px-3 text-sm text-muted lg:min-h-9", "peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent")}>
                {m.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center justify-between">
        <Status state={state} pending={pending} />
        <Button type="submit" variant="secondary" disabled={pending}>
          Save
        </Button>
      </div>
    </form>
  );
}

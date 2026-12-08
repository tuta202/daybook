"use client";

import { useActionState, useRef, useState } from "react";
import { saveGoal, type FormState } from "@/app/actions";
import { Button, Field, LinkButton, inputClass } from "@/components/ui";
import { HORIZON_LABEL, PARENT_HORIZON } from "@/lib/goals";
import { HORIZONS, type Goal, type Horizon } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

type Initial = Pick<Goal, "title" | "horizon" | "parent_id" | "target_value" | "current_value" | "unit" | "due_date">;

export function GoalForm({ id, initial, candidates, weekEnd }: { id: string | null; initial: Initial; candidates: Pick<Goal, "id" | "title" | "horizon">[]; weekEnd: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveGoal.bind(null, id), null);
  const submit = useSubmit(action);
  const [horizon, setHorizon] = useState<Horizon>(initial.horizon);
  const dueRef = useRef<HTMLInputElement>(null);
  const wanted = PARENT_HORIZON[horizon];
  const parents = candidates.filter((c) => c.horizon === wanted && c.id !== id);

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Goal">
        <input name="title" required maxLength={200} defaultValue={initial.title} className={inputClass} placeholder="Read 12 books, run a 10k, ship the side project…" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="How far ahead?" hint="Years hold quarters, quarters hold months, months hold weeks.">
          <select name="horizon" value={horizon} onChange={(e) => {
              const next = e.target.value as Horizon;
              setHorizon(next);
              // A week goal ends this Sunday unless you pick another day; only fill the date when it is still empty.
              if (next === "week" && dueRef.current && !dueRef.current.value) dueRef.current.value = weekEnd;
            }} className={inputClass}>
            {HORIZONS.map((h) => (
              <option key={h} value={h}>
                {HORIZON_LABEL[h]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Part of" hint={wanted ? `A ${horizon} goal can sit under a ${wanted} goal.` : "Year goals are the top level."}>
          {/* key: switching the horizon swaps the options, so the old selection must not linger */}
          <select key={horizon} name="parent_id" defaultValue={initial.horizon === horizon ? (initial.parent_id ?? "") : ""} disabled={!wanted} className={inputClass}>
            <option value="">{wanted ? "Nothing yet" : "—"}</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset className="rounded-xl border border-line p-3">
        <legend className="px-1 text-sm font-medium">A number to reach (optional)</legend>
        <p className="mb-3 text-xs text-faint">Give it a number and progress follows it. Leave it empty and progress comes from the goals underneath.</p>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Target">
            <input name="target_value" type="number" min="0" step="any" inputMode="decimal" defaultValue={initial.target_value ?? ""} className={inputClass} placeholder="12" />
          </Field>
          <Field label="So far">
            <input name="current_value" type="number" min="0" step="any" inputMode="decimal" defaultValue={initial.current_value} className={inputClass} />
          </Field>
          <Field label="Unit">
            <input name="unit" maxLength={24} defaultValue={initial.unit} className={inputClass} placeholder="books" />
          </Field>
        </div>
      </fieldset>

      <Field label="Aim to finish by" hint={horizon === "week" ? "A week goal shows on Today until this date." : undefined}>
        <input ref={dueRef} name="due_date" type="date" defaultValue={initial.due_date ?? ""} className={inputClass} />
      </Field>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <LinkButton href="/goals" variant="ghost">
          Cancel
        </LinkButton>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save goal"}
        </Button>
      </div>
    </form>
  );
}

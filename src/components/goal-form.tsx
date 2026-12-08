"use client";

import { useActionState, useState } from "react";
import { saveGoal, type FormState } from "@/app/actions";
import { DatePicker, Field, Segmented, Select } from "@/components/controls";
import { Icon } from "@/components/icons";
import { Button, LinkButton, inputClass } from "@/components/ui";
import { HORIZON_LABEL, PARENT_HORIZON, periodEnd, weekEnd } from "@/lib/goals";
import { cn } from "@/lib/cn";
import { HORIZONS, type Goal, type Horizon } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

type Initial = Pick<Goal, "title" | "horizon" | "parent_id" | "target_value" | "current_value" | "unit" | "due_date">;

export function GoalForm({ id, initial, candidates, today }: { id: string | null; initial: Initial; candidates: Pick<Goal, "id" | "title" | "horizon">[]; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveGoal.bind(null, id), null);
  const submit = useSubmit(action);
  const [horizon, setHorizon] = useState<Horizon>(initial.horizon);
  const [due, setDue] = useState(initial.due_date ?? "");
  const wanted = PARENT_HORIZON[horizon];
  const parents = candidates.filter((c) => c.horizon === wanted && c.id !== id);

  // "End of month", "quarter" and "year" can be the same day (in December they all are): one chip then, named for all of them.
  const ends = (["month", "quarter", "year"] as const).map((u) => ({ unit: u, day: periodEnd(today, u) }));
  const shortcuts = [
    { label: "This Sunday", day: weekEnd(today) },
    ...[...new Set(ends.map((e) => e.day))].map((day) => ({
      label: `End of ${new Intl.ListFormat("en", { type: "conjunction" }).format(ends.filter((e) => e.day === day).map((e) => e.unit))}`,
      day,
    })),
  ];

  return (
    <form onSubmit={submit} className="space-y-6">
      <Field label="What do you want to achieve?">
        <input name="title" required maxLength={200} autoFocus={id === null} defaultValue={initial.title} className={cn(inputClass, "min-h-14 text-lg lg:min-h-14 lg:text-lg")} placeholder="Read 12 books, run a 10k, ship the side project…" />
      </Field>

      <Field
        custom
        label="How far ahead?"
        hint="Years hold quarters, quarters hold months, months hold weeks."
      >
        <Segmented
          name="horizon"
          value={horizon}
          onChange={(next) => {
            setHorizon(next);
            // A week goal ends this Sunday unless you pick another day; only fill the date when it is still empty.
            if (next === "week" && !due) setDue(weekEnd(today));
          }}
          options={HORIZONS.map((h) => ({ value: h, label: HORIZON_LABEL[h], tone: h }))}
        />
      </Field>

      <Field custom label="Part of" hint={wanted ? `A ${horizon} goal can sit under a ${wanted} goal.` : "Year goals are the top level."}>
        {/* key: switching the horizon swaps the options, so the old selection must not linger */}
        <Select
          key={horizon}
          name="parent_id"
          defaultValue={initial.horizon === horizon ? (initial.parent_id ?? "") : ""}
          disabled={!wanted}
          options={[
            { value: "", label: wanted ? "Nothing yet" : "Top level" },
            ...parents.map((p) => ({ value: p.id, label: p.title, meta: HORIZON_LABEL[p.horizon], tone: p.horizon })),
          ]}
        />
      </Field>

      <fieldset className="rounded-2xl bg-sunken p-4 shadow-[inset_0_0_0_1px_var(--line)]">
        <legend className="sr-only">A number to reach</legend>
        <p className="text-sm font-semibold">A number to reach <span className="font-normal text-faint">· optional</span></p>
        <p className="mb-3.5 mt-0.5 text-xs leading-relaxed text-faint">Give it a number and progress follows it. Leave it empty and progress comes from the goals underneath.</p>
        <div className="grid grid-cols-[1fr_1fr_1.1fr] gap-3">
          <Field label="Target">
            <input name="target_value" type="number" min="0" step="any" inputMode="decimal" defaultValue={initial.target_value ?? ""} className={cn(inputClass, "no-spin bg-card")} placeholder="12" />
          </Field>
          <Field label="So far">
            <input name="current_value" type="number" min="0" step="any" inputMode="decimal" defaultValue={initial.current_value} className={cn(inputClass, "no-spin bg-card")} />
          </Field>
          <Field label="Unit">
            <input name="unit" maxLength={24} defaultValue={initial.unit} className={cn(inputClass, "bg-card")} placeholder="books" />
          </Field>
        </div>
      </fieldset>

      <Field custom label="Aim to finish by" hint={horizon === "week" ? "A week goal shows on Today until this date." : undefined}>
        <DatePicker name="due_date" value={due} onChange={setDue} today={today} clearable placeholder="No date" />
      </Field>
      <div className="-mt-3 flex flex-wrap gap-1.5" aria-label="Quick dates">
        {shortcuts.map((s) => {
          const on = due === s.day;
          return (
            <button
              key={s.label}
              type="button"
              aria-pressed={on}
              onClick={() => setDue(on ? "" : s.day)}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors active:scale-95",
                on ? "bg-accent-soft text-accent shadow-[inset_0_0_0_1px_var(--accent)]" : "bg-ink/[0.06] text-muted hover:bg-ink/10 hover:text-ink",
              )}
            >
              {on && <Icon name="check" size={13} strokeWidth={2.6} />}
              {s.label}
            </button>
          );
        })}
      </div>

      {state?.error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">
          {state.error}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t border-line pt-5">
        <LinkButton href="/goals" variant="ghost">
          Cancel
        </LinkButton>
        <Button type="submit" disabled={pending} className="min-w-28">
          {pending ? "Saving…" : "Save goal"}
        </Button>
      </div>
    </form>
  );
}

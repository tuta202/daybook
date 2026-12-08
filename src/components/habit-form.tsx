"use client";

import { useActionState, useState } from "react";
import { saveHabit, type FormState } from "@/app/actions";
import { Button, Field, LinkButton, inputClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { WEEKDAY_NAMES } from "@/lib/habits";
import type { Goal } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

type Initial = { title: string; goal_id: string | null; per_week: number; days: number[] };
const PRESETS = [
  { label: "Every day", per_week: 7, days: [1, 2, 3, 4, 5, 6, 7] },
  { label: "Weekdays", per_week: 5, days: [1, 2, 3, 4, 5] },
  { label: "3× a week", per_week: 3, days: [1, 2, 3, 4, 5, 6, 7] },
] as const;

export function HabitForm({ id, initial, goals }: { id: string | null; initial: Initial; goals: Pick<Goal, "id" | "title" | "horizon">[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveHabit.bind(null, id), null);
  const submit = useSubmit(action);
  const [perWeek, setPerWeek] = useState(initial.per_week);
  const [days, setDays] = useState<number[]>(initial.days);

  const toggleDay = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  // More times a week than allowed days is impossible: the server trims it too, this just shows it.
  const effective = Math.min(perWeek, Math.max(days.length, 1));

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Habit">
        <input name="title" required maxLength={200} defaultValue={initial.title} className={inputClass} placeholder="Walk for 30 minutes" />
      </Field>
      <Field label="Which goal does it serve? (optional)">
        <select name="goal_id" defaultValue={initial.goal_id ?? ""} className={inputClass}>
          <option value="">No goal</option>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title} ({g.horizon})
            </option>
          ))}
        </select>
      </Field>

      <fieldset>
        <legend className="mb-1 text-sm font-medium">How often?</legend>
        <div className="mb-3 flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const on = perWeek === p.per_week && days.length === p.days.length && p.days.every((d) => days.includes(d));
            return (
              <button
                key={p.label}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setPerWeek(p.per_week);
                  setDays([...p.days]);
                }}
                className={cn("min-h-11 rounded-lg border px-3 text-sm lg:min-h-9", on ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-muted hover:bg-accent-soft/60")}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
          <Field label="Times a week">
            <input name="per_week" type="number" min={1} max={7} value={perWeek} onChange={(e) => setPerWeek(Number(e.target.value) || 1)} className={inputClass} />
          </Field>
          <div>
            <span className="mb-1 block text-sm font-medium">On these days</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_NAMES.map((n, i) => {
                const d = i + 1;
                const on = days.includes(d);
                return (
                  <label key={n} className="cursor-pointer">
                    <input type="checkbox" name="days" value={d} checked={on} onChange={() => toggleDay(d)} className="peer sr-only" />
                    <span className={cn("inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border px-2 text-sm lg:min-h-9 lg:min-w-10", on ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-muted", "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent")}>
                      {n}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
        <p className="mt-2 text-xs text-faint">
          {days.length === 0 ? "Pick at least one day." : `Aim for ${effective} ${effective === 1 ? "time" : "times"} a week, on any of the days you picked.`}
        </p>
      </fieldset>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <LinkButton href="/goals" variant="ghost">
          Cancel
        </LinkButton>
        <Button type="submit" disabled={pending || days.length === 0}>
          {pending ? "Saving…" : "Save habit"}
        </Button>
      </div>
    </form>
  );
}

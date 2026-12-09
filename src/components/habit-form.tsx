"use client";

import { useActionState, useState } from "react";
import { saveHabit } from "@/app/actions/habits";
import type { FormState } from "@/lib/action-types";
import { Field, Select, Stepper } from "@/components/controls";
import { Icon } from "@/components/icons";
import { Button, LinkButton, inputClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { compareGoals, goalWhen } from "@/lib/goals";
import { WEEKDAY_NAMES } from "@/lib/habits";
import type { Goal } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

type Initial = { title: string; goal_id: string | null; per_week: number; days: number[] };
const PRESETS = [
  { label: "Every day", per_week: 7, days: [1, 2, 3, 4, 5, 6, 7] },
  { label: "Weekdays", per_week: 5, days: [1, 2, 3, 4, 5] },
  { label: "3× a week", per_week: 3, days: [1, 2, 3, 4, 5, 6, 7] },
] as const;

export function HabitForm({ id, initial, goals }: { id: string | null; initial: Initial; goals: Pick<Goal, "id" | "title" | "horizon" | "due_date">[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveHabit.bind(null, id), null);
  const submit = useSubmit(action);
  const [perWeek, setPerWeek] = useState(initial.per_week);
  const [days, setDays] = useState<number[]>(initial.days);

  const toggleDay = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  // More times a week than allowed days is impossible: the server trims it too, this just shows it.
  const effective = Math.min(perWeek, Math.max(days.length, 1));

  return (
    <form method="post" onSubmit={submit} className="space-y-6">
      <Field label="What will you do?">
        <input name="title" required maxLength={200} autoFocus={id === null} defaultValue={initial.title} className={cn(inputClass, "min-h-14 text-lg lg:min-h-14 lg:text-lg")} placeholder="Walk for 30 minutes" />
      </Field>

      <Field custom label="Which goal does it serve?" hint="Optional. Habits that point at a goal are easier to keep.">
        <Select
          name="goal_id"
          defaultValue={initial.goal_id ?? ""}
          options={[{ value: "", label: "No goal" }, ...[...goals].sort(compareGoals).map((g) => ({ value: g.id, label: g.title, meta: goalWhen(g), tone: g.horizon }))]}
        />
      </Field>

      <fieldset className="space-y-4 rounded-2xl bg-sunken p-4 shadow-[inset_0_0_0_1px_var(--line)]">
        <legend className="sr-only">How often</legend>
        <div>
          <p className="mb-2 text-sm font-semibold">How often?</p>
          <div className="flex flex-wrap gap-1.5">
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
                  className={cn(
                    "inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-[background-color,color,box-shadow] active:scale-95",
                    on ? "bg-accent text-on-accent shadow-button" : "bg-card text-muted shadow-card hover:text-ink",
                  )}
                >
                  {on && <Icon name="check" size={14} strokeWidth={2.6} />}
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-[11rem_1fr]">
          <Field custom label="Times a week">
            <Stepper name="per_week" value={perWeek} onChange={setPerWeek} min={1} max={7} unit="×" />
          </Field>
          <div>
            <span className="mb-1.5 block text-sm font-semibold">On these days</span>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAY_NAMES.map((n, i) => {
                const d = i + 1;
                const on = days.includes(d);
                return (
                  <label key={n} className="cursor-pointer">
                    <input type="checkbox" name="days" value={d} checked={on} onChange={() => toggleDay(d)} className="peer sr-only" />
                    <span
                      className={cn(
                        "flex min-h-12 items-center justify-center rounded-xl text-[0.8125rem] font-semibold transition-[background-color,color,box-shadow,transform] active:scale-90 lg:min-h-11",
                        on ? "bg-accent-soft text-accent shadow-[inset_0_0_0_2px_var(--accent)]" : "bg-card text-muted shadow-card hover:text-ink",
                        "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent",
                      )}
                    >
                      {n}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
        <p className={cn("text-sm", days.length === 0 ? "font-medium text-danger" : "text-muted")}>
          {days.length === 0 ? "Pick at least one day." : `Aim for ${effective} ${effective === 1 ? "time" : "times"} a week, on any of the days you picked.`}
        </p>
      </fieldset>

      {state?.error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">
          {state.error}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t border-line pt-5">
        <LinkButton href="/goals" variant="ghost">
          Cancel
        </LinkButton>
        <Button type="submit" disabled={pending || days.length === 0} className="min-w-28">
          {pending ? "Saving…" : "Save habit"}
        </Button>
      </div>
    </form>
  );
}

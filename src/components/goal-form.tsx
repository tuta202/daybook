"use client";

import { useActionState, useState } from "react";
import { saveGoal, type FormState } from "@/app/actions";
import { DatePicker, Field, Segmented, Select } from "@/components/controls";
import { Icon } from "@/components/icons";
import { Button, LinkButton, inputClass } from "@/components/ui";
import { HORIZON_LABEL, PARENT_HORIZON, compareGoals, goalWhen, periodContains, periodEndOf, periodLabel, periodOptions, periodStartOf, weekEnd } from "@/lib/goals";
import { cn } from "@/lib/cn";
import { addDays } from "@/lib/dates";
import { HORIZONS, type Goal, type Horizon } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

type Initial = Pick<Goal, "title" | "horizon" | "parent_id" | "target_value" | "current_value" | "unit" | "due_date">;
type Candidate = Pick<Goal, "id" | "title" | "horizon" | "due_date">;

const PERIOD_ASK = { year: "Which year?", quarter: "Which quarter?", month: "Which month?", week: "Which week ends on?" } as const;

export function GoalForm({ id, initial, candidates, today }: { id: string | null; initial: Initial; candidates: Candidate[]; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveGoal.bind(null, id), null);
  const submit = useSubmit(action);
  const [horizon, setHorizon] = useState<Horizon>(initial.horizon);
  // A new goal starts in the current period (or, under a parent that is for another period, in the nearest period inside it);
  // an older goal that never had a date keeps having none until one is picked.
  const [due, setDue] = useState(() => {
    if (initial.due_date || id !== null) return initial.due_date ?? "";
    const parent = candidates.find((c) => c.id === initial.parent_id);
    let anchor = today;
    if (parent?.due_date && !periodContains(parent, today)) {
      const start = periodStartOf(parent.horizon, parent.due_date);
      anchor = today < start ? start : periodEndOf(parent.horizon, parent.due_date);
    }
    return periodEndOf(initial.horizon, anchor);
  });
  const [parentId, setParentId] = useState(initial.parent_id ?? "");
  const wanted = PARENT_HORIZON[horizon];

  /** The goals this one could sit under: the next level up, and only those whose year/quarter/month covers this goal's period. */
  const parentsFor = (h: Horizon, d: string) => {
    const up = PARENT_HORIZON[h];
    return candidates.filter((c) => up !== null && c.horizon === up && c.id !== id && (d ? periodContains(c, d) : true));
  };
  const parents = parentsFor(horizon, due);
  // Keep a parent chosen earlier visible even when it no longer fits, so saving never drops it unnoticed.
  const current = parentId && !parents.some((p) => p.id === parentId) ? candidates.find((c) => c.id === parentId) : undefined;

  const change = (h: Horizon, d: string) => {
    setHorizon(h);
    setDue(d);
    // The old parent only stays when it still covers the new period.
    if (parentId && !parentsFor(h, d).some((p) => p.id === parentId)) setParentId("");
  };

  const periodKey = due ? periodEndOf(horizon, due) : "";
  const options = periodOptions(horizon, today);
  if (horizon !== "week") {
    // An older goal whose period is already over, or that has no date, still has to show what it is.
    if (!due) options.unshift({ value: "", label: "No period", meta: undefined });
    else if (!options.some((o) => o.value === periodKey)) options.unshift({ value: periodKey, label: periodLabel(horizon, due) ?? periodKey, meta: "Past" });
  }
  const shortcuts = [
    { label: "This Sunday", day: weekEnd(today) },
    { label: "Next Sunday", day: weekEnd(addDays(today, 7)) },
  ];
  const when = periodLabel(horizon, due);

  return (
    <form onSubmit={submit} className="space-y-6">
      <Field label="What do you want to achieve?">
        <input name="title" required maxLength={200} autoFocus={id === null} defaultValue={initial.title} className={cn(inputClass, "min-h-14 text-lg lg:min-h-14 lg:text-lg")} placeholder="Read 12 books, run a 10k, ship the side project…" />
      </Field>

      <Field custom label="How far ahead?" hint="Years hold quarters, quarters hold months, months hold weeks.">
        <Segmented
          name="horizon"
          value={horizon}
          // Another level means another kind of period: start it at the current one.
          onChange={(next) => change(next, periodEndOf(next, today))}
          options={HORIZONS.map((h) => ({ value: h, label: HORIZON_LABEL[h], tone: h }))}
        />
      </Field>

      {horizon === "week" ? (
        <div className="space-y-2">
          <Field custom label={PERIOD_ASK.week} hint={when ? `The week of ${when}. A week goal shows on Today until this date.` : "A week goal shows on Today until this date."}>
            <DatePicker name="due_date" value={due} onChange={(d) => change(horizon, d)} today={today} clearable placeholder="No date" />
          </Field>
          <div className="flex flex-wrap gap-1.5" aria-label="Quick dates">
            {shortcuts.map((x) => {
              const on = due === x.day;
              return (
                <button
                  key={x.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => change(horizon, on ? "" : x.day)}
                  className={cn(
                    "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors active:scale-95",
                    on ? "bg-accent-soft text-accent shadow-[inset_0_0_0_1px_var(--accent)]" : "bg-ink/[0.06] text-muted hover:bg-ink/10 hover:text-ink",
                  )}
                >
                  {on && <Icon name="check" size={13} strokeWidth={2.6} />}
                  {x.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <Field custom label={PERIOD_ASK[horizon]} hint={when ? `${HORIZON_LABEL[horizon]} goal for ${when}.` : "This goal has no period yet."}>
          {/* The date the form sends is the last day of the chosen period; the select only chooses it. */}
          <input type="hidden" name="due_date" value={due} />
          <Select name="period" value={periodKey} onChange={(v) => change(horizon, v)} options={options} />
        </Field>
      )}

      <Field custom label="Part of" hint={wanted ? (parents.length === 0 && !current ? `No ${wanted} goal covers ${when ?? "this period"} yet. Create one first, then come back.` : `Only ${wanted} goals that cover ${when ?? "this period"} are listed.`) : "Year goals are the top level."}>
        <Select
          name="parent_id"
          value={parentId}
          onChange={setParentId}
          disabled={!wanted}
          options={[
            { value: "", label: wanted ? "Nothing yet" : "Top level" },
            ...[...(current ? [current] : []), ...[...parents].sort(compareGoals)].map((p) => ({ value: p.id, label: p.title, meta: goalWhen(p), tone: p.horizon })),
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

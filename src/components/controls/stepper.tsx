"use client";

import { useContext } from "react";
import { Icon } from "@/components/icons";
import { FieldContext } from "./field";

export function Stepper({ name, value, onChange, min, max, unit }: { name: string; value: number; onChange: (n: number) => void; min: number; max: number; unit?: string }) {
  const { labelId } = useContext(FieldContext);
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  const btn = "flex size-11 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-ink/5 hover:text-ink active:scale-90 disabled:opacity-30 disabled:hover:bg-transparent lg:size-9";
  return (
    <div className="flex min-h-12 items-center gap-1 rounded-xl border border-line-strong bg-sunken p-0.5 shadow-[inset_0_1px_2px_rgb(72_48_16/0.05)] transition-[border-color,box-shadow] focus-within:border-accent focus-within:shadow-[0_0_0_4px_var(--accent-ring)] lg:min-h-11">
      <button type="button" className={btn} onClick={() => set(value - 1)} disabled={value <= min} aria-label="One fewer">
        <Icon name="minus" size={18} />
      </button>
      <div className="flex min-w-0 flex-1 items-baseline justify-center gap-1">
        <input
          name={name}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          aria-labelledby={labelId}
          onChange={(e) => set(Number(e.target.value) || min)}
          className="no-spin w-8 bg-transparent text-center text-lg font-semibold tabular-nums outline-none"
        />
        {unit && <span className="text-sm text-faint">{unit}</span>}
      </div>
      <button type="button" className={btn} onClick={() => set(value + 1)} disabled={value >= max} aria-label="One more">
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

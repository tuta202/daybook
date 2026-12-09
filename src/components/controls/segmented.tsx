"use client";

import { useContext } from "react";
import { HORIZON_STYLE } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Horizon } from "@/lib/types";
import { FieldContext } from "./field";

export function Segmented<T extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: { value: T; label: string; tone?: Horizon }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { labelId, hintId } = useContext(FieldContext);
  return (
    <div role="radiogroup" aria-labelledby={labelId} aria-describedby={hintId} className="grid gap-1 rounded-2xl bg-ink/[0.06] p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <label
          key={o.value}
          className="flex min-h-11 cursor-pointer select-none items-center justify-center gap-1.5 rounded-xl px-1 text-sm font-medium text-muted transition-[background-color,box-shadow,color] duration-150 hover:text-ink has-checked:bg-card has-checked:font-semibold has-checked:text-ink has-checked:shadow-card has-focus-visible:ring-2 has-focus-visible:ring-accent lg:min-h-10"
        >
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
          {o.tone && <span className={cn("size-1.5 shrink-0 rounded-full max-[359px]:hidden", HORIZON_STYLE[o.tone].dot)} />}
          {o.label}
        </label>
      ))}
    </div>
  );
}

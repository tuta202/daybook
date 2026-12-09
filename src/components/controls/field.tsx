"use client";

import { createContext, useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export const FieldContext = createContext<{ labelId?: string; hintId?: string }>({});

/** A `custom` control takes its name from the label's id instead of a wrapping <label>, so a click on the label does not fight it. */
export function Field({ label, hint, custom, className, children }: { label: string; hint?: ReactNode; custom?: boolean; className?: string; children: ReactNode }) {
  const labelId = useId();
  const hintId = useId();
  const Wrapper = custom ? "div" : "label";
  return (
    <FieldContext.Provider value={{ labelId, hintId: hint ? hintId : undefined }}>
      <Wrapper className={cn("block", className)}>
        <span id={labelId} className="mb-1.5 block text-sm font-semibold text-ink">
          {label}
        </span>
        {children}
        {hint && (
          <span id={hintId} className="mt-1.5 block text-xs leading-relaxed text-faint">
            {hint}
          </span>
        )}
      </Wrapper>
    </FieldContext.Provider>
  );
}

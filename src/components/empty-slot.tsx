"use client";

import { openQuickAdd } from "@/components/quick-add";

export function EmptySlot({ n }: { n: number }) {
  return (
    <li className="py-1">
      <button
        type="button"
        onClick={() => openQuickAdd({ focus: true })}
        className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-dashed border-line-strong px-3 text-left text-sm text-faint hover:border-accent hover:text-accent"
      >
        <span className="flex size-6 items-center justify-center rounded-full border-2 border-dashed border-line-strong text-xs">{n}</span>
        Choose something that matters today
      </button>
    </li>
  );
}

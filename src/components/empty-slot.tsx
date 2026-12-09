"use client";

import { Icon } from "@/components/icons";
import { openQuickAdd } from "@/components/quick-add";

/** An empty place among the three that matter: one tap opens the sheet with the star already on. */
export function EmptySlot({ n }: { n: number }) {
  return (
    <li className="px-1 py-1 sm:px-2">
      <button
        type="button"
        onClick={() => openQuickAdd({ focus: true })}
        className="group flex min-h-14 w-full items-center gap-3 rounded-2xl border border-dashed border-line-strong px-2 text-left text-sm font-medium text-faint transition-[border-color,color,background-color] hover:border-accent hover:bg-accent-soft/60 hover:text-accent"
      >
        <span className="flex size-8 items-center justify-center rounded-full border-2 border-dashed border-current text-xs font-bold">{n}</span>
        <span className="flex-1">Choose something that matters today</span>
        <Icon name="plus" size={18} className="opacity-0 transition-opacity group-hover:opacity-100" />
      </button>
    </li>
  );
}

/** Small "+ Add" for a card header: opens the same sheet, on today or tomorrow, and for a goal when `goalId` is given. */
export function AddTaskButton({ when, goalId, children = "Add" }: { when?: "tomorrow"; goalId?: string; children?: string }) {
  return (
    <button
      type="button"
      onClick={() => openQuickAdd({ when, goalId })}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft active:scale-95 lg:min-h-9"
    >
      <Icon name="plus" size={16} strokeWidth={2.4} />
      {children}
    </button>
  );
}

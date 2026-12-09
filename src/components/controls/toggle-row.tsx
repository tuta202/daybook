"use client";

import type { Ref } from "react";
import { Icon, type IconName } from "@/components/icons";

export function ToggleRow({ name, label, hint, icon, defaultChecked, inputRef }: { name: string; label: string; hint?: string; icon: IconName; defaultChecked?: boolean; inputRef?: Ref<HTMLInputElement> }) {
  return (
    <label className="group flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl bg-sunken p-2.5 pr-3.5 shadow-[inset_0_0_0_1px_var(--line)] transition-colors hover:shadow-[inset_0_0_0_1px_var(--line-strong)] has-checked:bg-accent-soft has-checked:shadow-[inset_0_0_0_1px_var(--accent)] has-focus-visible:ring-2 has-focus-visible:ring-accent has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-card">
      <input ref={inputRef} type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-card text-faint shadow-card transition-colors peer-checked:bg-accent peer-checked:text-on-accent">
        <Icon name={icon} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <span aria-hidden className="relative h-6 w-10 shrink-0 rounded-full bg-ink/15 transition-colors peer-checked:bg-accent">
        <span className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out group-has-checked:translate-x-4" />
      </span>
    </label>
  );
}

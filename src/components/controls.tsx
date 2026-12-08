"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";
import { Icon, type IconName } from "@/components/icons";
import { HORIZON_STYLE, inputClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Horizon } from "@/lib/types";

// ─────────────────────────────── Field ───────────────────────────────
const FieldContext = createContext<{ labelId?: string; hintId?: string }>({});

/**
 * Label + control + hint. A plain input is wrapped in a <label>; a custom control (Select, Segmented …) passes `custom`
 * and takes its name from the label's id instead, so clicking the label does not fight with the control.
 */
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

// ─────────────────────────────── Select ───────────────────────────────
export type SelectOption = { value: string; label: string; meta?: string; tone?: Horizon };

/**
 * A listbox in place of the browser's own <select>, whose open menu cannot be styled and looks different in every browser.
 * Same contract as a select: it posts `name=value` with the form, works with the keyboard (arrows, Home/End, type a letter,
 * Enter, Esc) and is announced as a combobox with a listbox. It opens upward when there is no room below.
 */
export function Select({
  name,
  options,
  defaultValue = "",
  value: controlled,
  onChange,
  placeholder = "Choose…",
  disabled,
  className,
}: {
  name: string;
  options: SelectOption[];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const { labelId, hintId } = useContext(FieldContext);
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const [maxHeight, setMaxHeight] = useState(288);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const listId = useId();

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const optionId = (i: number) => `${listId}-${i}`;

  // form.reset() (the quick-add sheet does it each time it opens) puts the first value back.
  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    const reset = () => setInner(defaultValue);
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [defaultValue]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const openMenu = (index?: number) => {
    if (disabled || !button.current) return;
    const r = button.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 28;
    const above = r.top - 28;
    const want = Math.min(options.length * 44 + 14, 320);
    const goUp = below < want && above > below;
    setUp(goUp);
    setMaxHeight(Math.max(140, Math.min(want, goUp ? above : below)));
    setActive(index ?? Math.max(selectedIndex, 0));
    setOpen(true);
  };

  const choose = (i: number) => {
    const o = options[i];
    if (!o) return;
    if (controlled === undefined) setInner(o.value);
    onChange?.(o.value);
    setOpen(false);
    button.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const last = options.length - 1;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        if (!open) openMenu();
        else setActive((a) => Math.min(last, Math.max(0, a + step)));
        break;
      }
      case "Home":
      case "End":
        if (!open) break;
        e.preventDefault();
        setActive(e.key === "Home" ? 0 : last);
        break;
      case "Enter":
      case " ":
        if (e.key === " " && typed.current.text && Date.now() - typed.current.at < 700) break; // a space while typing ahead is part of the word
        e.preventDefault();
        if (open) choose(active);
        else openMenu();
        break;
      case "Escape":
        if (!open) break;
        e.preventDefault();
        e.stopPropagation(); // do not also close a dialog this select sits in
        setOpen(false);
        break;
      case "Tab":
        setOpen(false);
        break;
      default: {
        if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) break;
        const now = Date.now();
        typed.current = { text: (now - typed.current.at > 700 ? "" : typed.current.text) + e.key.toLowerCase(), at: now };
        const from = open ? active : Math.max(selectedIndex, 0);
        const order = [...options.keys()].map((_, n) => (from + 1 + n) % options.length);
        const hit = order.find((i) => options[i].label.toLowerCase().startsWith(typed.current.text));
        if (hit === undefined) break;
        if (open) setActive(hit);
        else choose(hit);
      }
    }
  };

  return (
    <div ref={root} className={cn("relative", className)}>
      <input type="hidden" name={name} value={value} disabled={disabled} />
      <button
        ref={button}
        type="button"
        role="combobox"
        data-field
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        aria-labelledby={labelId}
        aria-describedby={hintId}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
        onKeyUp={(e) => {
          if (e.key === " ") e.preventDefault(); // Firefox would click on key-up
        }}
        onBlur={() => setOpen(false)}
        className={cn(inputClass, "flex cursor-pointer items-center justify-between gap-3 text-left", open && "border-accent bg-card shadow-[0_0_0_4px_var(--accent-ring)]")}
      >
        <span className={cn("flex min-w-0 items-center gap-2", !selected || selected.value === "" ? "text-faint" : "text-ink")}>
          {selected?.tone && <span className={cn("size-2 shrink-0 rounded-full", HORIZON_STYLE[selected.tone].dot)} />}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <Icon name="chevronDown" size={18} className={cn("shrink-0 text-faint transition-transform duration-200", open && "rotate-180 text-accent")} />
      </button>

      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          style={{ maxHeight }}
          // Keep focus on the button while the pointer works the list.
          onMouseDown={(e) => e.preventDefault()}
          className={cn("absolute inset-x-0 z-50 overflow-y-auto overscroll-contain rounded-2xl bg-card p-1.5 shadow-pop animate-menu", up ? "bottom-full mb-2 origin-bottom" : "top-full mt-2 origin-top")}
        >
          {options.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li
                key={o.value}
                id={optionId(i)}
                role="option"
                aria-selected={isSelected}
                data-active={i === active}
                onPointerMove={() => i !== active && setActive(i)}
                onClick={(e) => {
                  e.preventDefault();
                  choose(i);
                }}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-[0.9375rem] lg:min-h-10",
                  i === active && "bg-accent-soft",
                  isSelected ? "font-semibold text-ink" : "text-muted",
                  i === active && !isSelected && "text-ink",
                )}
              >
                {o.tone && <span className={cn("size-2 shrink-0 rounded-full", HORIZON_STYLE[o.tone].dot)} />}
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.meta && <span className="shrink-0 text-xs font-medium text-faint">{o.meta}</span>}
                {isSelected && <Icon name="check" size={16} strokeWidth={2.4} className="shrink-0 text-accent" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ─────────────────────────────── Segmented ───────────────────────────────
/** A row of real radio buttons drawn as one control: the options are all visible, one tap picks one. */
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
          {o.tone && <span className={cn("size-1.5 rounded-full", HORIZON_STYLE[o.tone].dot)} />}
          {o.label}
        </label>
      ))}
    </div>
  );
}

// ─────────────────────────────── Stepper ───────────────────────────────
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

// ─────────────────────────────── ToggleRow ───────────────────────────────
/** A real checkbox drawn as a switch with an icon, for "yes/no" options that deserve a sentence. */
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

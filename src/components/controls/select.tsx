"use client";

import { useContext, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { HORIZON_STYLE, inputClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Horizon } from "@/lib/types";
import { FieldContext } from "./field";

export type SelectOption = { value: string; label: string; meta?: string; tone?: Horizon };

/** Replaces <select>, whose open menu cannot be styled. Posts `name=value`; keyboard and ARIA of a combobox. */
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

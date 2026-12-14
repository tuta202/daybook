"use client";

import { useContext, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { inputClass } from "@/components/ui";
import { calendarPlace, type CalendarPlace } from "@/lib/calendar-place";
import { addDays, addMonths, fromIso, isoWeekday } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { FieldContext } from "./field";

const MONTH_FMT = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" });
const SHOWN_FMT = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" });
const LABEL_FMT = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const WEEK_HEAD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const firstOfMonth = (day: string) => `${day.slice(0, 7)}-01`;
const scrollToShow = (panel: HTMLElement | null) => panel?.scrollIntoView({ block: "nearest" });
/** Replaces the native date input, which cannot be styled. Posts `name=YYYY-MM-DD` (empty when none); weeks start on Monday. */
export function DatePicker({
  name,
  value,
  onChange,
  today,
  min,
  max,
  clearable,
  placeholder = "Choose a date",
  ariaLabel,
  inline,
}: {
  name: string;
  value: string;
  onChange: (day: string) => void;
  /** Today where the person is (highlighted; also where an empty picker opens). */
  today: string;
  min?: string;
  max?: string;
  clearable?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  /** Only the calendar, always open and in the flow of the page (when the picker is all a sheet is for): no field, no popover. */
  inline?: boolean;
}) {
  const { labelId, hintId } = useContext(FieldContext);
  const blocked = (d: string) => Boolean((min && d < min) || (max && d > max));
  const clamp = (d: string) => (min && d < min ? min : max && d > max ? max : d);

  const [open, setOpen] = useState(Boolean(inline));
  // Start on a day that can be picked: a value outside min..max (a task left over from last month) would open a month of greyed days.
  const [view, setView] = useState(() => firstOfMonth(clamp(value || today)));
  const [focusDay, setFocusDay] = useState(() => clamp(value || today));
  const [place, setPlace] = useState<CalendarPlace>("down");
  const popover = !inline && place !== "flow";
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (open) root.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();
  }, [open, focusDay, view]);

  const openPanel = () => {
    const start = clamp(value || today);
    setFocusDay(start);
    setView(firstOfMonth(start));
    const r = button.current?.getBoundingClientRect();
    if (r) setPlace(calendarPlace(r.top, r.bottom, window.innerHeight));
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  const pick = (d: string) => {
    if (blocked(d)) return;
    onChange(d);
    close(true);
  };
  const moveTo = (d: string) => {
    if (blocked(d)) return;
    setFocusDay(d);
    setView(firstOfMonth(d));
  };

  const onGridKey = (e: React.KeyboardEvent) => {
    const step: Record<string, string> = {
      ArrowLeft: addDays(focusDay, -1),
      ArrowRight: addDays(focusDay, 1),
      ArrowUp: addDays(focusDay, -7),
      ArrowDown: addDays(focusDay, 7),
      PageUp: addMonths(focusDay, -1),
      PageDown: addMonths(focusDay, 1),
      Home: addDays(focusDay, 1 - isoWeekday(focusDay)),
      End: addDays(focusDay, 7 - isoWeekday(focusDay)),
    };
    if (!(e.key in step)) return;
    e.preventDefault();
    moveTo(step[e.key]);
  };

  const gridStart = addDays(view, 1 - isoWeekday(view));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const prevMonth = addMonths(view, -1);
  const nextMonth = addMonths(view, 1);
  const prevBlocked = Boolean(min && addDays(view, -1) < min);
  const nextBlocked = Boolean(max && nextMonth > max);
  // The tab stop of the grid: the day that has focus when it is in this month, else the first day that can be picked.
  const stop = focusDay.slice(0, 7) === view.slice(0, 7) && !blocked(focusDay) ? focusDay : cells.find((d) => d.slice(0, 7) === view.slice(0, 7) && !blocked(d));
  const nav = "flex size-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-ink/5 hover:text-ink active:scale-90 disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(e) => {
        if (!inline && open && !root.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          if (inline) return; // the sheet around it closes itself
          e.preventDefault();
          e.stopPropagation(); // do not also close a dialog this picker sits in
          close(true);
        }
      }}
    >
      <input type="hidden" name={name} value={value} />
      {!inline && (
        <button
          ref={button}
          type="button"
          data-field
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabel ? undefined : labelId}
          aria-describedby={hintId}
          onClick={() => (open ? close(false) : openPanel())}
          className={cn(inputClass, "flex cursor-pointer items-center justify-between gap-3 text-left", open && "border-accent bg-card shadow-[0_0_0_4px_var(--accent-ring)]")}
        >
          <span className={value ? "text-ink" : "text-faint"}>{value ? SHOWN_FMT.format(fromIso(value)) : placeholder}</span>
          <Icon name="calendar" size={18} className={cn("shrink-0 transition-colors", open ? "text-accent" : "text-faint")} />
        </button>
      )}

      {open && (
        <div
          id={panelId}
          ref={!inline && place === "flow" ? scrollToShow : undefined}
          data-calendar-flow={popover ? undefined : true}
          role="dialog"
          aria-label="Choose a date"
          // Keep focus where it is when the pointer lands on blank space in the panel.
          onMouseDown={(e) => e.preventDefault()}
          className={cn(
            "animate-menu rounded-3xl bg-card p-3",
            popover ? cn("absolute left-0 z-50 w-full max-w-[21rem] shadow-pop", place === "up" ? "bottom-full mb-2 origin-bottom" : "top-full mt-2 origin-top") : cn("mx-auto w-full max-w-[21rem]", !inline && "mt-2"),
          )}
        >
          <div className="mb-2 flex items-center justify-between">
            <button type="button" className={nav} disabled={prevBlocked} onClick={() => setView(prevMonth)} aria-label="Previous month">
              <Icon name="chevronLeft" size={18} />
            </button>
            <p className="font-serif text-lg font-medium" aria-live="polite" style={{ fontVariationSettings: '"opsz" 36, "SOFT" 50' }}>
              {MONTH_FMT.format(fromIso(view))}
            </p>
            <button type="button" className={nav} disabled={nextBlocked} onClick={() => setView(nextMonth)} aria-label="Next month">
              <Icon name="chevronRight" size={18} />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center" aria-hidden>
            {WEEK_HEAD.map((w) => (
              <span key={w} className="pb-1.5 text-[0.6875rem] font-semibold uppercase tracking-wide text-faint">
                {w}
              </span>
            ))}
          </div>
          <div role="group" aria-label={MONTH_FMT.format(fromIso(view))} onKeyDown={onGridKey} className="grid grid-cols-7 gap-y-0.5">
            {cells.map((d) => {
              const inMonth = d.slice(0, 7) === view.slice(0, 7);
              const selected = d === value;
              const off = blocked(d);
              return (
                <button
                  key={d}
                  type="button"
                  data-day={d}
                  tabIndex={d === stop ? 0 : -1}
                  disabled={off}
                  aria-label={LABEL_FMT.format(fromIso(d))}
                  aria-pressed={selected}
                  aria-current={d === today ? "date" : undefined}
                  onClick={() => pick(d)}
                  className={cn(
                    "mx-auto flex size-10 items-center justify-center rounded-full text-sm tabular-nums transition-colors active:scale-90",
                    selected ? "bg-accent font-bold text-on-accent shadow-button" : "hover:bg-accent-soft",
                    !selected && (inMonth ? "text-ink" : "text-faint"),
                    d === today && !selected && "font-bold text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]",
                    off && "pointer-events-none opacity-30",
                  )}
                >
                  {Number(d.slice(8))}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
            {clearable && value ? (
              <button type="button" onClick={() => { onChange(""); close(true); }} className="min-h-10 rounded-xl px-3 text-sm font-semibold text-muted transition-colors hover:bg-ink/5 hover:text-ink">
                Clear
              </button>
            ) : (
              <span />
            )}
            <button type="button" disabled={blocked(today)} onClick={() => pick(today)} className="min-h-10 rounded-xl px-3 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft disabled:opacity-30">
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

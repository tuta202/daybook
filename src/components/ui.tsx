import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";
import { cn } from "@/lib/cn";
import type { Horizon } from "@/lib/types";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "soft";
type Variant = ButtonVariant;

const BUTTON: Record<Variant, string> = {
  primary: "bg-accent text-on-accent shadow-button hover:bg-accent-hover hover:shadow-lift",
  secondary: "bg-card text-ink shadow-card hover:bg-sunken hover:shadow-lift",
  soft: "bg-accent-soft text-accent hover:bg-accent/10",
  ghost: "text-muted hover:bg-ink/5 hover:text-ink",
  danger: "bg-card text-danger shadow-card hover:bg-danger-soft",
};

// 44px tall on touch screens, a little tighter with a mouse.
const BUTTON_BASE =
  "inline-flex min-h-11 select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-[background-color,box-shadow,transform,color] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 lg:min-h-10";

export function Button({ variant = "primary", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button {...props} className={cn(BUTTON_BASE, BUTTON[variant], className)} />;
}

export function LinkButton({ href, variant = "secondary", className, children }: { href: string; variant?: Variant; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(BUTTON_BASE, BUTTON[variant], className)}>
      {children}
    </Link>
  );
}

/** Quiet round button for a row action (pin, delete, +1). Hit area is 44px on a phone. */
export const iconButtonClass =
  "inline-flex size-11 items-center justify-center rounded-xl text-faint transition-colors hover:bg-ink/5 hover:text-ink active:scale-95 lg:size-9";

/** Small pill action next to a row ("+1", "Done"). */
export const pillButtonClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full bg-sunken px-3.5 text-xs font-semibold text-muted shadow-[inset_0_0_0_1px_var(--line-strong)] transition-colors hover:bg-accent-soft hover:text-accent active:scale-95 lg:min-h-8";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-3xl bg-card p-4 shadow-card sm:p-6", className)}>{children}</section>;
}

/** Title row of a card: serif heading, optional count or hint, optional action on the right. */
export function CardHeader({ title, hint, action, id }: { title: string; hint?: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="text-xl leading-tight sm:text-[1.375rem]">
          {title}
        </h2>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageTitle({ title, kicker, back, children }: { title: string; kicker?: ReactNode; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <header className="mb-6 sm:mb-8">
      {back && (
        <Link href={back.href} className="-ml-2 mb-3 inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink">
          <Icon name="arrowLeft" size={16} />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          {kicker && <p className="mb-1 text-sm font-medium text-faint">{kicker}</p>}
          <h1 className="text-[2rem] leading-[1.1] sm:text-4xl">{title}</h1>
        </div>
        {children}
      </div>
    </header>
  );
}

export function ProgressBar({ value, label, tone = "accent", size = "md" }: { value: number; label?: string; tone?: "accent" | "moss" | Horizon; size?: "sm" | "md" }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? "Progress"}
      className={cn("w-full overflow-hidden rounded-full bg-ink/[0.07]", size === "sm" ? "h-1.5" : "h-2")}
    >
      <div className={cn("h-full animate-[grow_0.7s_cubic-bezier(0.2,0.8,0.2,1)_both] rounded-full", BAR_TONE[tone])} style={{ width: `${pct}%`, minWidth: pct > 0 ? "0.5rem" : 0 }} />
    </div>
  );
}

const BAR_TONE: Record<"accent" | "moss" | Horizon, string> = {
  accent: "bg-accent",
  moss: "bg-moss",
  year: "bg-accent",
  quarter: "bg-plum",
  month: "bg-teal",
  week: "bg-ochre",
};

/** A ring that fills clockwise. Children sit in the middle. */
export function ProgressRing({ value, size = 56, stroke = 5, tone = "accent", label, children }: { value: number; size?: number; stroke?: number; tone?: "accent" | "moss" | Horizon; label?: string; children?: ReactNode }) {
  const v = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div role="img" aria-label={label ?? `${Math.round(v * 100)}%`} className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-ink/[0.08]" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          className={cn("transition-[stroke-dashoffset] duration-700 ease-out", RING_TONE[tone])}
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  );
}

const RING_TONE: Record<"accent" | "moss" | Horizon, string> = {
  accent: "text-accent",
  moss: "text-moss",
  year: "text-accent",
  quarter: "text-plum",
  month: "text-teal",
  week: "text-ochre",
};

export function Chip({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "accent" | "moss"; className?: string }) {
  const tones = { neutral: "bg-ink/[0.06] text-muted", accent: "bg-accent-soft text-accent", moss: "bg-moss-soft text-moss" };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)}>{children}</span>;
}

/** Each goal level has its own hue: year warm orange, quarter plum, month teal, week ochre. */
export const HORIZON_STYLE: Record<Horizon, { chip: string; dot: string; rail: string; text: string }> = {
  year: { chip: "bg-accent-soft text-accent", dot: "bg-accent", rail: "bg-accent", text: "text-accent" },
  quarter: { chip: "bg-plum-soft text-plum", dot: "bg-plum", rail: "bg-plum", text: "text-plum" },
  month: { chip: "bg-teal-soft text-teal", dot: "bg-teal", rail: "bg-teal", text: "text-teal" },
  week: { chip: "bg-ochre-soft text-ochre", dot: "bg-ochre", rail: "bg-ochre", text: "text-ochre" },
};

export function HorizonChip({ horizon, label, className }: { horizon: Horizon; label?: string; className?: string }) {
  const s = HORIZON_STYLE[horizon];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold", s.chip, className)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {label ?? horizon[0].toUpperCase() + horizon.slice(1)}
    </span>
  );
}

export const inputClass =
  "min-h-12 w-full rounded-xl border border-line-strong bg-sunken px-3.5 text-base text-ink shadow-[inset_0_1px_2px_rgb(72_48_16/0.05)] transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-faint hover:border-faint/60 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60 lg:min-h-11 lg:text-[0.9375rem]";

export function EmptyState({ title, icon = "leaf", children, action }: { title: string; icon?: IconName; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong bg-sunken/60 px-5 py-8 text-center">
      <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <Icon name={icon} size={24} />
      </span>
      <p className="font-serif text-lg font-medium">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={cn("inline-flex min-w-5 items-center justify-center rounded-md bg-ink/[0.06] px-1.5 py-0.5 font-sans text-[0.6875rem] font-semibold text-muted shadow-[inset_0_-1px_0_var(--line-strong)]", className)}>{children}</kbd>;
}

/** Small uppercase label above a group. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-xs font-semibold uppercase tracking-[0.08em] text-faint", className)}>{children}</p>;
}

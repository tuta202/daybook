"use client";

import type { ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";
import { Button, type ButtonVariant } from "@/components/ui";

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden className="animate-spin-slow">
      <path d="M12 3a9 9 0 1 0 9 9" opacity="0.9" />
      <circle cx="12" cy="12" r="9" opacity="0.2" />
    </svg>
  );
}

/**
 * The submit button of a server-action form: it says "working" while the server answers and cannot be pressed twice.
 * `raw` keeps the caller's own classes (the small pills in a row) and only dims while waiting.
 */
export function SubmitButton({ variant = "primary", raw, className, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; raw?: boolean }) {
  const { pending } = useFormStatus();
  const common = { ...rest, type: "submit" as const, disabled: disabled || pending, "aria-busy": pending || undefined };
  if (raw) {
    return (
      <button {...common} className={`${className ?? ""} ${pending ? "opacity-60" : ""}`}>
        {children}
      </button>
    );
  }
  return (
    <Button variant={variant} {...common} className={className}>
      {pending && <Spinner />}
      {children}
    </Button>
  );
}

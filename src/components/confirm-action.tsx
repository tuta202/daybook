"use client";

import { useId, useRef, type ReactNode, type RefObject } from "react";
import { Icon, type IconName } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui";

/** Opened by its owner with `dialogRef.current?.showModal()`. */
export function ConfirmDialog({ dialogRef, action, title, confirmLabel, children }: { dialogRef: RefObject<HTMLDialogElement | null>; action: () => void | Promise<void>; title: string; confirmLabel: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
      className="sheet m-auto w-[calc(100%-2rem)] max-w-sm overflow-visible rounded-[1.75rem] border-0 bg-card p-0 shadow-pop"
    >
      <div className="p-6">
        <span className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
          <Icon name="trash" size={22} />
        </span>
        <h2 id={titleId} className="text-2xl">
          {title}
        </h2>
        <div className="mt-2 text-sm leading-relaxed text-muted">{children}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => dialogRef.current?.close()} autoFocus>
            Keep it
          </Button>
          <form action={action}>
            <SubmitButton variant="primary" className="bg-danger text-card shadow-none hover:bg-danger/90 hover:shadow-none">
              {confirmLabel}
            </SubmitButton>
          </form>
        </div>
      </div>
    </dialog>
  );
}

export function ConfirmAction({ action, label, icon, title, confirmLabel, children }: { action: () => void | Promise<void>; label: string; icon?: IconName; title: string; confirmLabel: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button type="button" variant="danger" onClick={() => dialog.current?.showModal()}>
        {icon && <Icon name={icon} size={17} />}
        {label}
      </Button>
      <ConfirmDialog dialogRef={dialog} action={action} title={title} confirmLabel={confirmLabel}>
        {children}
      </ConfirmDialog>
    </>
  );
}

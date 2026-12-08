"use client";

import { startTransition, type FormEvent } from "react";

/**
 * Submit handler for forms driven by useActionState. React 19 empties an uncontrolled form once its action finishes, even when the
 * server answered "that did not save", which would throw away what the person typed. Sending the data from onSubmit keeps the fields.
 */
export function useSubmit(action: (data: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
}

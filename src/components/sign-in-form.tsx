"use client";

import { useActionState } from "react";
import { signIn, type FormState } from "@/app/actions";
import { Button, Field, inputClass } from "@/components/ui";
import { useSubmit } from "@/lib/use-submit";

export function SignInForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, null);
  const submit = useSubmit(action);
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email">
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Field label="Password">
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

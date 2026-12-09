"use client";

import { useActionState } from "react";
import { signIn } from "@/app/actions/auth";
import type { FormState } from "@/lib/action-types";
import { Field } from "@/components/controls";
import { Button, inputClass } from "@/components/ui";
import { useSubmit } from "@/lib/use-submit";

export function SignInForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, null);
  const submit = useSubmit(action);
  return (
    <form method="post" onSubmit={submit} className="space-y-5">
      <Field label="Email">
        <input name="email" type="email" autoComplete="email" required autoFocus placeholder="you@example.com" className={inputClass} />
      </Field>
      <Field label="Password">
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      {state?.error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-full lg:min-h-12">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

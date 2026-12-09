"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { firstIssue } from "@/lib/action-kit";
import type { FormState } from "@/lib/action-types";
import { createClient } from "@/lib/supabase/server";

// No sign-up here: accounts are shared with CloudCert Prep and are created by its admin (or in the Supabase dashboard).
export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email: z.string().trim().email("Enter a valid email."), password: z.string().min(1, "Enter your password.") }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Email or password is wrong." };
  redirect("/today");
}

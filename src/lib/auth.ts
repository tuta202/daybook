import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** The signed-in person, or a redirect to /login. The proxy already sends strangers away; this is the second lock. */
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) redirect("/login");
  return { supabase, userId: id, email: (data.claims.email as string | undefined) ?? "" };
}

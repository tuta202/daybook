import type { ReactNode } from "react";
import { QuickAdd } from "@/components/quick-add";
import { Shell } from "@/components/shell";
import { TimezoneSync } from "@/components/timezone-sync";
import { requireUser } from "@/lib/auth";
import { userTimeZone } from "@/lib/tz";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { supabase, email } = await requireUser();
  const [{ tz, known }, { data: goals }] = await Promise.all([
    userTimeZone(),
    supabase.from("daybook_goals").select("id,title,horizon").eq("status", "active").order("horizon").order("title"),
  ]);
  return (
    <Shell email={email} quickAdd={<QuickAdd goals={goals ?? []} />}>
      <TimezoneSync known={known} current={tz} />
      {children}
    </Shell>
  );
}

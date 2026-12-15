import type { ReactNode } from "react";
import { GoalChoicesProvider } from "@/components/goal-choices";
import { OfflineSync } from "@/components/offline";
import { QuickAdd } from "@/components/quick-add";
import { Shell } from "@/components/shell";
import { Toaster } from "@/components/toaster";
import { TimezoneSync } from "@/components/timezone-sync";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/read";
import { today, userTimeZone } from "@/lib/tz";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { supabase, email } = await requireUser();
  const [{ tz, known }, { day }, goals] = await Promise.all([
    userTimeZone(),
    today(),
    read(supabase.from("daybook_goals").select("id,title,horizon,due_date").eq("status", "active").order("horizon").order("title")),
  ]);
  return (
    <Shell email={email} quickAdd={<QuickAdd goals={goals ?? []} today={day} />}>
      <GoalChoicesProvider goals={goals ?? []}>
        <TimezoneSync known={known} current={tz} />
        {children}
        <Toaster />
        <OfflineSync />
      </GoalChoicesProvider>
    </Shell>
  );
}

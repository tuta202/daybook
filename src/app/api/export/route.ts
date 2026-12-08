import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Everything this person has stored in Daybook, as one JSON file. RLS limits every query to their own rows.
export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const tables = ["daybook_goals", "daybook_tasks", "daybook_habits", "daybook_habit_logs", "daybook_checkins"] as const;
  const out: Record<string, unknown> = { exported_at: new Date().toISOString() };
  for (const t of tables) {
    const { data: rows, error } = await supabase.from(t).select("*").limit(10000);
    if (error) return NextResponse.json({ error: `Could not read ${t}` }, { status: 500 });
    out[t] = rows;
  }
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="daybook-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

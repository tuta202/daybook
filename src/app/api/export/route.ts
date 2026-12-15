import { NextResponse } from "next/server";
import { readAll } from "@/lib/read";
import { createClient } from "@/lib/supabase/server";

// RLS limits every query to this person's rows.
export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  // Each table with the columns that make a row unique, which is what paging needs.
  const tables = { daybook_goals: ["id"], daybook_tasks: ["id"], daybook_habits: ["id"], daybook_habit_logs: ["habit_id", "day"] };
  const out: Record<string, unknown> = { exported_at: new Date().toISOString() };
  for (const [table, key] of Object.entries(tables)) {
    try {
      out[table] = await readAll((from, to) => key.reduce((q, column) => q.order(column), supabase.from(table).select("*")).range(from, to));
    } catch (e) {
      console.error("export:", table, e);
      return NextResponse.json({ error: `Could not read ${table}` }, { status: 500 });
    }
  }
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="daybook-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

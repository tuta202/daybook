import { revalidatePath } from "next/cache";
import { z } from "zod";

export const uuid = z.string().uuid();
export const text = (max: number) => z.string().trim().min(1, "Please write something.").max(max, `Keep it under ${max} characters.`);
export const blankToNull = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
export const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Something is not right.";

export function friendly(message: string, when = "today"): string {
  if (message.includes("at most 3 focus")) return `You already have 3 focus tasks ${when}. Finish or unpin one first.`;
  return "That did not save. Please try again.";
}

/** Only the Today screen shows the order of tasks, so a reorder refreshes just that. */
export function refreshToday() {
  revalidatePath("/today");
}

export function refresh() {
  refreshToday();
  revalidatePath("/goals");
  revalidatePath("/review");
}

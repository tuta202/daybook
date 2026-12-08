import { cookies } from "next/headers";
import { isTimeZone, todayIn } from "./dates";

export const TZ_COOKIE = "db_tz";

/** The person's time zone: set by the browser (TimezoneSync); UTC until it has. */
export async function userTimeZone(): Promise<{ tz: string; known: boolean }> {
  const v = (await cookies()).get(TZ_COOKIE)?.value;
  return isTimeZone(v) ? { tz: v, known: true } : { tz: "UTC", known: false };
}

export async function today(): Promise<{ day: string; tz: string; known: boolean }> {
  const { tz, known } = await userTimeZone();
  return { day: todayIn(tz), tz, known };
}

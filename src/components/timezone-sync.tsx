"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Tells the server which time zone the browser is in (a cookie), so "today" starts and ends where the person is. */
export function TimezoneSync({ known, current }: { known: boolean; current: string }) {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz || (known && tz === current)) return;
    document.cookie = `db_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }, [known, current, router]);
  return null;
}

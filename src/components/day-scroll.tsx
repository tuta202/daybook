"use client";

import { useEffect, useRef } from "react";

/** How much of the bottom of the screen is taken by the tab bar on a phone, plus some room to read the first lines of the day. */
const BOTTOM_ROOM = 220;

/**
 * When another day is picked and its heading is off the bottom of the screen (a phone: the bars fill the first screen), scrolls just
 * far enough to bring the heading and its first lines into view. It does nothing on the first render, and nothing when the heading is
 * already in view (a desktop).
 */
export function DayScroll({ day }: { day: string }) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const heading = document.getElementById("day-detail-title");
    if (!heading) return;
    const over = heading.getBoundingClientRect().bottom - (window.innerHeight - BOTTOM_ROOM);
    if (over > 0) window.scrollBy({ top: over, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [day]);
  return null;
}

// The open calendar (about 400px) and its gap from the field.
const ROOM = 410;

export type CalendarPlace = "down" | "up" | "flow";

/** Where the calendar opens for a field spanning `top`..`bottom` in a window `height` px tall. With room on neither side (a small
 * phone, or its keyboard up) it goes into the page and can be scrolled to, instead of running off the screen. */
export function calendarPlace(top: number, bottom: number, height: number): CalendarPlace {
  if (height - bottom >= ROOM) return "down";
  return top >= ROOM ? "up" : "flow";
}

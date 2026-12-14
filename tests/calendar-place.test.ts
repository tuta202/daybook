import { describe, expect, it } from "vitest";
import { calendarPlace } from "../src/lib/calendar-place";

describe("calendarPlace", () => {
  it.each([
    ["opens under the field when there is room", 100, 150, 760, "down"],
    ["opens over a field near the foot of the window", 429, 477, 760, "up"],
    ["goes into the page when neither side has room", 331, 379, 640, "flow"],
  ])("%s", (_, top, bottom, height, expected) => {
    expect(calendarPlace(top, bottom, height)).toBe(expected);
  });
});

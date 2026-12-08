import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isDay, isoWeekday, todayIn, weekDays, weekStart } from "@/lib/dates";

describe("dates", () => {
  it("validates real calendar days only", () => {
    expect(isDay("2026-12-08")).toBe(true);
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("2026-1-8")).toBe(false);
    expect(isDay(20261208)).toBe(false);
  });
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
  });
  it("numbers weekdays Monday=1 to Sunday=7 and finds the Monday", () => {
    expect(isoWeekday("2026-12-07")).toBe(1); // Monday
    expect(isoWeekday("2026-12-13")).toBe(7); // Sunday
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
    expect(weekDays("2026-12-09")).toHaveLength(7);
    expect(weekDays("2026-12-09")[0]).toBe("2026-12-07");
  });
  it("finds today in the person's own zone", () => {
    const at = new Date("2026-12-08T18:30:00Z");
    expect(todayIn("Asia/Ho_Chi_Minh", at)).toBe("2026-12-09"); // already tomorrow there
    expect(todayIn("America/Los_Angeles", at)).toBe("2026-12-08");
  });
  it("counts days between", () => {
    expect(daysBetween("2026-12-01", "2026-12-08")).toBe(7);
  });
});

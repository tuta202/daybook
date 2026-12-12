import { describe, expect, it } from "vitest";
import { doneOnOtherDay, pickDay, sortDayTasks } from "@/lib/review";
import { weekDays } from "@/lib/dates";

const days = weekDays("2026-12-09"); // Mon 7 Dec … Sun 13 Dec

describe("pickDay", () => {
  const none = () => 0;
  it("takes the day asked for when it is in the week", () => {
    expect(pickDay({ days, requested: "2026-12-10", today: "2026-12-09", planned: none })).toBe("2026-12-10");
  });
  it("ignores a day outside the week and falls back to today in the current week", () => {
    expect(pickDay({ days, requested: "2026-12-20", today: "2026-12-09", planned: none })).toBe("2026-12-09");
    expect(pickDay({ days, requested: null, today: "2026-12-09", planned: none })).toBe("2026-12-09");
  });
  it("in another week takes the last day that had something planned", () => {
    const planned = (d: string) => (d === "2026-12-08" || d === "2026-12-11" ? 2 : 0);
    expect(pickDay({ days, requested: null, today: "2026-12-30", planned })).toBe("2026-12-11");
  });
  it("in an empty week takes the first day", () => {
    expect(pickDay({ days, requested: undefined, today: "2026-12-30", planned: none })).toBe("2026-12-07");
  });
});

describe("doneOnOtherDay", () => {
  it("is null for a task not done, or done on its own day (in the person's zone)", () => {
    expect(doneOnOtherDay({ day: "2026-12-09", done_at: null }, "Asia/Ho_Chi_Minh")).toBeNull();
    // 18:30 UTC on the 8th is already the 9th in Ho Chi Minh City
    expect(doneOnOtherDay({ day: "2026-12-09", done_at: "2026-12-08T18:30:00Z" }, "Asia/Ho_Chi_Minh")).toBeNull();
  });
  it("gives the day it was finished on when that is another day", () => {
    expect(doneOnOtherDay({ day: "2026-12-08", done_at: "2026-12-08T18:30:00Z" }, "Asia/Ho_Chi_Minh")).toBe("2026-12-09");
    expect(doneOnOtherDay({ day: "2026-12-08", done_at: "2026-12-08T18:30:00Z" }, "America/Los_Angeles")).toBeNull();
  });
});

describe("sortDayTasks", () => {
  it("lists the finished ones first in the order they were finished, then the open ones as they came", () => {
    const t = [
      { id: "a", done_at: null },
      { id: "b", done_at: "2026-12-09T10:00:00Z" },
      { id: "c", done_at: "2026-12-09T08:00:00Z" },
      { id: "d", done_at: null },
    ];
    const { done, open } = sortDayTasks(t);
    expect(done.map((x) => x.id)).toEqual(["c", "b"]);
    expect(open.map((x) => x.id)).toEqual(["a", "d"]);
  });
});

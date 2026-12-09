import { describe, expect, it } from "vitest";
import { FOCUS_LIMIT, dayWords, leftOverWords, planMove } from "../src/lib/tasks";

const today = "2026-12-09"; // a Wednesday
const open = { day: "2026-12-10", is_focus: false, done_at: null };

describe("dayWords", () => {
  it("says today, tomorrow, or the date", () => {
    expect(dayWords("2026-12-09", today)).toBe("today");
    expect(dayWords("2026-12-10", today)).toBe("tomorrow");
    expect(dayWords("2026-12-12", today)).toBe("Sat 12 Dec");
  });
});

describe("leftOverWords", () => {
  it("says where a left-over task comes from and how long it has waited", () => {
    expect(leftOverWords("2026-12-08", today)).toBe("From yesterday");
    expect(leftOverWords("2026-12-05", today)).toBe("From Sat 5 Dec · 4 days ago");
    expect(leftOverWords("2026-11-30", today)).toBe("From Mon 30 Nov · 9 days ago");
  });
});

describe("planMove", () => {
  it("moves an open task to a day in the window", () => {
    const r = planMove({ task: open, to: today, today, pinnedThere: 0 });
    expect(r).toMatchObject({ ok: true, same: false, keepPin: false, message: "Moved to today" });
  });

  it("refuses the past, and days beyond two weeks (the last allowed day is today + 14)", () => {
    expect(planMove({ task: open, to: "2026-12-08", today, pinnedThere: 0 })).toMatchObject({ ok: false });
    expect(planMove({ task: open, to: "2026-12-24", today, pinnedThere: 0 })).toMatchObject({ ok: false });
    expect(planMove({ task: open, to: "2026-12-23", today, pinnedThere: 0 })).toMatchObject({ ok: true });
  });

  it("refuses a missing task and a finished one", () => {
    expect(planMove({ task: null, to: today, today, pinnedThere: 0 })).toEqual({ ok: false, message: "That task is gone." });
    const done = { ...open, done_at: "2026-12-09T08:00:00Z" };
    expect(planMove({ task: done, to: today, today, pinnedThere: 0 })).toMatchObject({ ok: false });
  });

  it("does nothing when the task is already on that day", () => {
    expect(planMove({ task: open, to: "2026-12-10", today, pinnedThere: 0 })).toMatchObject({ ok: true, same: true, message: "Already planned for tomorrow." });
  });

  it("keeps the pin when the target day has room", () => {
    const pinned = { ...open, is_focus: true };
    const r = planMove({ task: pinned, to: today, today, pinnedThere: FOCUS_LIMIT - 1 });
    expect(r).toMatchObject({ ok: true, same: false, keepPin: true, message: "Moved to today" });
  });

  it("drops the pin, and says so, when the target day already has the limit", () => {
    const pinned = { ...open, is_focus: true };
    const r = planMove({ task: pinned, to: today, today, pinnedThere: FOCUS_LIMIT });
    expect(r).toMatchObject({ ok: true, same: false, keepPin: false });
    expect(r.message).toBe(`Moved to today · unpinned, today already has ${FOCUS_LIMIT} that matter`);
  });

  it("never pins a task that was not pinned", () => {
    expect(planMove({ task: open, to: today, today, pinnedThere: 0 })).toMatchObject({ keepPin: false });
  });
});

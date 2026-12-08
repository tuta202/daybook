import { describe, expect, it } from "vitest";
import { goalProgress } from "@/lib/goals";
import { describeCadence, habitsFor, weekScore } from "@/lib/habits";
import type { Goal, Habit } from "@/lib/types";

const goal = (o: Partial<Goal> & { id: string }): Goal => ({
  parent_id: null, horizon: "month", title: o.id, note: "", target_value: null, current_value: 0, unit: "", due_date: null, status: "active", ...o,
});

describe("goalProgress", () => {
  it("follows the number when there is one, capped at 100%", () => {
    const p = goalProgress([goal({ id: "a", target_value: 12, current_value: 3 }), goal({ id: "b", target_value: 2, current_value: 5 })]);
    expect(p.get("a")).toBe(0.25);
    expect(p.get("b")).toBe(1);
  });
  it("averages the goals below, ignoring set-aside ones", () => {
    const p = goalProgress([
      goal({ id: "y", horizon: "year" }),
      goal({ id: "q1", horizon: "quarter", parent_id: "y", status: "done" }),
      goal({ id: "q2", horizon: "quarter", parent_id: "y", target_value: 4, current_value: 1 }),
      goal({ id: "q3", horizon: "quarter", parent_id: "y", status: "dropped" }),
    ]);
    expect(p.get("y")).toBeCloseTo((1 + 0.25) / 2);
  });
  it("does not loop forever on bad data", () => {
    const p = goalProgress([goal({ id: "a", parent_id: "b" }), goal({ id: "b", parent_id: "a" })]);
    expect(p.size).toBe(2);
  });
});

const habit = (o: Partial<Habit>): Habit => ({ id: "h", goal_id: null, title: "Walk", per_week: 3, days: [1, 2, 3, 4, 5, 6, 7], archived_at: null, ...o });

describe("habits", () => {
  it("describes cadences in words", () => {
    expect(describeCadence({ per_week: 7, days: [1, 2, 3, 4, 5, 6, 7] })).toBe("Every day");
    expect(describeCadence({ per_week: 5, days: [1, 2, 3, 4, 5] })).toBe("Weekdays");
    expect(describeCadence({ per_week: 3, days: [1, 2, 3, 4, 5, 6, 7] })).toBe("3× a week");
    expect(describeCadence({ per_week: 2, days: [2, 4, 6] })).toBe("2× a week · Tue, Thu, Sat");
  });
  it("marks rest days, met weeks and done days", () => {
    const wed = "2026-12-09";
    const logs = [{ habit_id: "h", day: "2026-12-07" }, { habit_id: "h", day: "2026-12-08" }, { habit_id: "h", day: "2026-12-09" }];
    expect(habitsFor(wed, [habit({})], logs)[0].state).toBe("done");
    expect(habitsFor(wed, [habit({})], logs.slice(0, 2))[0].state).toBe("open");
    expect(habitsFor(wed, [habit({ per_week: 2 })], logs.slice(0, 2))[0].state).toBe("met");
    expect(habitsFor("2026-12-12", [habit({ days: [1, 2, 3, 4, 5], per_week: 5 })], [])[0].state).toBe("rest"); // Saturday
  });
  it("only counts logs of the same week", () => {
    const s = weekScore(habit({}), [{ habit_id: "h", day: "2026-12-06" }, { habit_id: "h", day: "2026-12-07" }], "2026-12-09");
    expect(s.done).toBe(1);
    expect(s.ratio).toBeCloseTo(1 / 3);
  });
});

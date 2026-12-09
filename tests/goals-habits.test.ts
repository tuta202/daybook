import { describe, expect, it } from "vitest";
import { CHILD_HORIZON, PARENT_HORIZON, goalProgress, goalsForWeek, goalWhen, periodContains, periodEnd, periodLabel, periodOptions, periodOverlaps, periodState, reachedTarget, subtreeIds, weekEnd, weekGoalsOf, weeklyDone } from "@/lib/goals";
import { HORIZONS } from "@/lib/types";
import { describeCadence, habitsFor, weekScore } from "@/lib/habits";
import type { Goal, Habit } from "@/lib/types";

const goal = (o: Partial<Goal> & { id: string }): Goal => ({
  parent_id: null, horizon: "month", title: o.id, target_value: null, current_value: 0, unit: "", due_date: null, status: "active", ...o,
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

describe("week goals", () => {
  const wk = (id: string, due: string | null, o: Partial<Goal> = {}) => goal({ id, horizon: "week", due_date: due, ...o });

  it("keeps the level tables consistent: a child's parent is the level above", () => {
    for (const h of HORIZONS) {
      const child = CHILD_HORIZON[h];
      if (child) expect(PARENT_HORIZON[child]).toBe(h);
      const parent = PARENT_HORIZON[h];
      if (parent) expect(CHILD_HORIZON[parent]).toBe(h);
    }
    expect(PARENT_HORIZON.week).toBe("month");
    expect(CHILD_HORIZON.week).toBeNull();
  });

  it("a week ends on Sunday", () => {
    expect(weekEnd("2026-12-08")).toBe("2026-12-13"); // Tuesday -> Sunday
    expect(weekEnd("2026-12-13")).toBe("2026-12-13");
    expect(weekEnd("2026-12-14")).toBe("2026-12-20");
  });

  it("shows this week's goals, undated ones and unfinished ones from earlier, not later weeks", () => {
    const goals = [
      wk("this", "2026-12-13"),
      wk("earlier", "2026-12-06"),
      wk("undated", null),
      wk("later", "2026-12-20"),
      wk("done", "2026-12-13", { status: "done" }),
      wk("dropped", "2026-12-13", { status: "dropped" }),
      goal({ id: "month", due_date: "2026-12-13" }),
    ];
    expect(goalsForWeek(goals, "2026-12-09").map((g) => g.id)).toEqual(["earlier", "this", "undated"]);
  });

  it("reviews a week by end date, including reached ones, excluding set-aside ones", () => {
    const goals = [wk("a", "2026-12-13"), wk("b", "2026-12-07", { status: "done" }), wk("c", "2026-12-14"), wk("d", "2026-12-10", { status: "dropped" }), wk("e", null)];
    expect(weekGoalsOf(goals, "2026-12-07").map((g) => g.id).sort()).toEqual(["a", "b"]);
  });

  it("rolls week goals up into their month", () => {
    const p = goalProgress([goal({ id: "m" }), wk("w1", "2026-12-06", { parent_id: "m", status: "done" }), wk("w2", "2026-12-13", { parent_id: "m" })]);
    expect(p.get("m")).toBe(0.5);
  });
});

describe("periodEnd", () => {
  it("finds the last day of the month, quarter and year", () => {
    expect(periodEnd("2026-12-08", "month")).toBe("2026-12-31");
    expect(periodEnd("2026-02-10", "month")).toBe("2026-02-28");
    expect(periodEnd("2028-02-10", "month")).toBe("2028-02-29");
    expect(periodEnd("2026-05-01", "quarter")).toBe("2026-06-30");
    expect(periodEnd("2026-07-31", "quarter")).toBe("2026-09-30");
    expect(periodEnd("2026-03-15", "year")).toBe("2026-12-31");
  });
});

describe("periods", () => {
  it("names a goal's period from its horizon and last day", () => {
    expect(periodLabel("year", "2026-12-31")).toBe("2026");
    expect(periodLabel("quarter", "2026-12-31")).toBe("Q4 2026");
    expect(periodLabel("quarter", "2027-03-31")).toBe("Q1 2027");
    expect(periodLabel("month", "2026-02-28")).toBe("Feb 2026");
    expect(periodLabel("week", "2026-12-13")).toBe("7 Dec – 13 Dec");
    expect(periodLabel("week", "2026-12-10")).toBe("7 Dec – 13 Dec"); // any day of the week names the same week
    expect(periodLabel("year", null)).toBeNull();
  });
  it("falls back to the level when there is no date", () => {
    expect(goalWhen({ horizon: "quarter", due_date: "2026-06-30" })).toBe("Q2 2026");
    expect(goalWhen({ horizon: "quarter", due_date: null })).toBe("Quarter");
  });
  it("tells whether a parent's period holds a day", () => {
    const q4 = { horizon: "quarter" as const, due_date: "2026-12-31" };
    expect(periodContains(q4, "2026-10-01")).toBe(true);
    expect(periodContains(q4, "2026-12-31")).toBe(true);
    expect(periodContains(q4, "2027-01-01")).toBe(false);
    expect(periodContains(q4, "2026-09-30")).toBe(false);
    expect(periodContains({ horizon: "year", due_date: "2026-05-05" }, "2026-12-31")).toBe(true); // a mid-year date still means the whole year
    expect(periodContains({ horizon: "month", due_date: null }, "2030-01-01")).toBe(true);
  });
  it("lists periods starting with the current one, each valued by its last day", () => {
    const years = periodOptions("year", "2026-12-08");
    expect(years.map((o) => o.label)).toEqual(["2026", "2027", "2028", "2029"]);
    expect(years[0].value).toBe("2026-12-31");
    const quarters = periodOptions("quarter", "2026-12-08", 3);
    expect(quarters.map((o) => o.label)).toEqual(["Q4 2026", "Q1 2027", "Q2 2027"]);
    expect(quarters.map((o) => o.value)).toEqual(["2026-12-31", "2027-03-31", "2027-06-30"]);
    const months = periodOptions("month", "2026-12-31", 3); // 31 Dec + 1 month must not skip February
    expect(months.map((o) => o.value)).toEqual(["2026-12-31", "2027-01-31", "2027-02-28"]);
    expect(periodOptions("week", "2026-12-08", 2).map((o) => o.label)).toEqual(["This week", "Next week"]);
  });
});

describe("period state", () => {
  const q4 = { horizon: "quarter" as const, due_date: "2026-12-31" };
  it("says whether a period is over, under way or not begun", () => {
    expect(periodState(q4, "2026-12-08")).toBe("current");
    expect(periodState(q4, "2026-10-01")).toBe("current");
    expect(periodState(q4, "2026-09-30")).toBe("future");
    expect(periodState(q4, "2027-01-01")).toBe("past");
    expect(periodState({ horizon: "week", due_date: "2026-12-13" }, "2026-12-14")).toBe("past");
    expect(periodState({ horizon: "year", due_date: null }, "2026-12-08")).toBe("none");
  });
  it("tells whether a period touches a span of days", () => {
    expect(periodOverlaps(q4, "2026-12-07", "2026-12-13")).toBe(true);
    expect(periodOverlaps(q4, "2027-01-04", "2027-01-10")).toBe(false);
    expect(periodOverlaps(q4, "2026-09-28", "2026-10-04")).toBe(true); // a week that straddles the start of the quarter
    expect(periodOverlaps({ horizon: "month", due_date: null }, "2030-01-01", "2030-01-07")).toBe(true);
  });
  it("knows when a target is reached", () => {
    expect(reachedTarget({ target_value: 12, current_value: 12 })).toBe(true);
    expect(reachedTarget({ target_value: 12, current_value: 13 })).toBe(true);
    expect(reachedTarget({ target_value: 12, current_value: 11 })).toBe(false);
    expect(reachedTarget({ target_value: null, current_value: 5 })).toBe(false);
  });
});

describe("subtreeIds", () => {
  it("collects a goal and every goal below it, whatever the order of the list", () => {
    const goals = [
      { id: "w", parent_id: "m" },
      { id: "m", parent_id: "q" },
      { id: "q", parent_id: "y" },
      { id: "y", parent_id: null },
      { id: "other", parent_id: null },
    ];
    expect([...subtreeIds("q", goals)].sort()).toEqual(["m", "q", "w"]);
    expect([...subtreeIds("other", goals)]).toEqual(["other"]);
  });
});

describe("weeklyDone", () => {
  it("counts finished tasks per week, oldest week first, this week last", () => {
    const done = [{ day: "2026-12-09" }, { day: "2026-12-07" }, { day: "2026-12-06" }, { day: "2026-11-23" }];
    expect(weeklyDone(done, "2026-12-09", 3)).toEqual([
      { start: "2026-11-23", done: 1 },
      { start: "2026-11-30", done: 1 },
      { start: "2026-12-07", done: 2 },
    ]);
  });
});

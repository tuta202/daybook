import { describe, expect, it } from "vitest";
import { isNetworkError, parseQueue, subjectOf, withOp, type QueuedOp } from "../src/lib/offline-queue";

const tick = (id: string, taskId: string, done: boolean): QueuedOp => ({ id, kind: "toggleTask", taskId, done });

describe("withOp", () => {
  it("keeps changes in the order they were made", () => {
    const q = withOp(withOp([], tick("1", "a", true)), tick("2", "b", true));
    expect(q.map((o) => o.id)).toEqual(["1", "2"]);
  });

  it("lets a newer answer for the same task replace the older one", () => {
    const q = withOp(withOp(withOp([], tick("1", "a", true)), tick("2", "b", true)), tick("3", "a", false));
    expect(q.map((o) => o.id)).toEqual(["2", "3"]);
    expect(q[1]).toMatchObject({ taskId: "a", done: false });
  });

  it("treats the same habit on different days as different things", () => {
    const h = (id: string, day: string): QueuedOp => ({ id, kind: "toggleHabit", habitId: "h", day, done: true });
    expect(withOp([h("1", "2026-12-08")], h("2", "2026-12-09"))).toHaveLength(2);
    expect(withOp([h("1", "2026-12-08")], h("2", "2026-12-08"))).toHaveLength(1);
  });

  it("never merges two different new tasks, and merges a resend of the same one", () => {
    const add = (id: string, taskId: string): QueuedOp => ({ id, kind: "addTask", fields: { id: taskId, title: "Same title" } });
    expect(withOp([add("1", "t1")], add("2", "t2"))).toHaveLength(2);
    expect(withOp([add("1", "t1")], add("2", "t1"))).toHaveLength(1);
    expect(subjectOf(add("x", "t1"))).toBe("add:t1");
  });
});

describe("parseQueue", () => {
  it("reads what was stored", () => {
    const q = [tick("1", "a", true), { id: "2", kind: "toggleHabit", habitId: "h", day: "2026-12-09", done: false }];
    expect(parseQueue(JSON.stringify(q))).toEqual(q);
  });

  it("survives empty, broken and strange storage", () => {
    expect(parseQueue(null)).toEqual([]);
    expect(parseQueue("{not json")).toEqual([]);
    expect(parseQueue('{"a":1}')).toEqual([]);
    expect(parseQueue('[null, 3, {"kind":"toggleTask"}, {"id":"1","kind":"nope"}, {"id":"2","kind":"toggleTask","taskId":"a","done":"yes"}]')).toEqual([]);
  });

  it("keeps the good entries next to a bad one", () => {
    const good = tick("1", "a", true);
    expect(parseQueue(JSON.stringify([{ id: "x", kind: "addTask", fields: { n: 3 } }, good]))).toEqual([good]);
  });
});

describe("isNetworkError", () => {
  it("knows a failed connection from an answer", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkError(new Error("NetworkError when attempting to fetch resource."))).toBe(true);
    expect(isNetworkError(new Error("Load failed"))).toBe(true);
    expect(isNetworkError(new Error("An error occurred in the Server Components render."))).toBe(false);
    expect(isNetworkError("boom")).toBe(false);
  });
});

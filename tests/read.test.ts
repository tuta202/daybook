import { describe, expect, it } from "vitest";
import { read, readAll } from "../src/lib/read";

/** Behaves like PostgREST: never more than `max` rows in one answer. */
const server = (total: number, max: number) => (from: number, to: number) =>
  Promise.resolve({ data: Array.from({ length: Math.max(0, Math.min(to + 1, from + max, total) - from) }, (_, i) => from + i), error: null });

describe("read", () => {
  it("returns the data", async () => {
    await expect(read(Promise.resolve({ data: [1], error: null }))).resolves.toEqual([1]);
  });
  it("throws instead of returning nothing when the query fails", async () => {
    await expect(read(Promise.resolve({ data: null, error: { message: "boom" } }))).rejects.toThrow("boom");
  });
});

describe("readAll", () => {
  it.each([
    [0, 1000],
    [1000, 1000],
    [2500, 1000],
    [2500, 300], // the server allows less than a page
  ])("gets all %i rows when one answer holds at most %i", async (total, max) => {
    const rows = await readAll(server(total, max));
    expect(rows).toEqual(Array.from({ length: total }, (_, i) => i));
  });
  it("throws when a later page fails, rather than returning half", async () => {
    await expect(readAll((from) => Promise.resolve(from === 0 ? { data: [1], error: null } : { data: null, error: { message: "gone" } }))).rejects.toThrow("gone");
  });
});

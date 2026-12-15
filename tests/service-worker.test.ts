import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

/** Runs public/sw.js, opens /today through it with the given server answer, and returns what it saved. */
async function open(html: string) {
  const handlers: Record<string, (event: unknown) => void> = {};
  const saved = new Map<string, unknown>();
  const cache = { put: async (key: string, value: unknown) => void saved.set(key, value), match: async () => undefined, addAll: async () => {} };
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: { addEventListener: (name: string, handler: (event: unknown) => void) => (handlers[name] = handler), skipWaiting() {}, clients: { claim() {} } },
    location: { origin: "https://daybook.test" },
    caches: { open: async () => cache, match: async () => undefined, keys: async () => [], delete: async () => true },
    fetch: async () => ({ ok: true, redirected: false, clone: () => ({ text: async () => html }), text: async () => html }),
    URL,
  });
  const waiting: Promise<unknown>[] = [];
  let answer: Promise<unknown> = Promise.resolve();
  handlers.fetch({
    request: { url: "https://daybook.test/today", method: "GET", mode: "navigate" },
    respondWith: (p: Promise<unknown>) => (answer = p),
    waitUntil: (p: Promise<unknown>) => waiting.push(p),
  });
  await answer;
  await Promise.all(waiting);
  return saved;
}

describe("service worker: saved screens", () => {
  it("keeps a screen that loaded", async () => {
    expect((await open("<main>Today</main>")).has("/today")).toBe(true);
  });
  it("does not let a failed screen (still a 200) replace the good copy", async () => {
    expect((await open('<template id="B:0"></template><script>$RX("B:0","2374817922")</script>')).has("/today")).toBe(false);
  });
});

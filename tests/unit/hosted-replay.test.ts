import { randomBytes } from "node:crypto";
import { it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  cartMode,
  freshReplay,
  restoreReplay,
  sealReplay,
} from "../../lib/hosted-replay";
import { type Action, defaults, scenarios } from "../../lib/model";

const domain = "https://patch-snowy.vercel.app";
function req(url: string, origin = url, host = new URL(url).host) {
  return new Request(url + "/api/cart", { headers: { origin, host } });
}
it("requires matching allowed host, scheme and origin", () => {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_URL", "project-build.vercel.app");
  try {
    expect(cartMode(req(domain))).toBe("replay");
    expect(cartMode(req("https://project-build.vercel.app"))).toBe("replay");
    expect(cartMode(req(domain, "https://other.vercel.app"))).toBeNull();
    expect(cartMode(req(domain, domain, "other.vercel.app"))).toBeNull();
    for (const origin of [
      "http://localhost:3000",
      "https://other.vercel.app",
      domain + ".example.com",
      domain.replace("https:", "http:"),
    ])
      expect(cartMode(req(origin))).toBeNull();
  } finally {
    vi.unstubAllEnvs();
  }
});
const key = randomBytes(32).toString("hex");
async function client() {
  let s = await freshReplay();
  return async (action: Action["action"], args: Partial<Action> = {}) => {
    await s.run({ action, version: s.version, ...args }, async () => {
      throw Error();
    });
    const cookie = sealReplay(s, key);
    expect(cookie.length).toBeLessThan(3901);
    const next = restoreReplay(cookie, key)!;
    expect(next.view()).toEqual({ ...s.view(), log: s.view().log.slice(-32) });
    s = next;
    return s.view();
  };
}
it("survives a fresh worker for every cart action", async () => {
  const run = await client();
  await run("start");
  expect((await run("find", { plan: defaults })).stage).toBe("review");
  expect((await run("add")).pay).toBe(42600);
  expect((await run("add")).pay).toBe(47200);
  expect((await run("undo")).pay).toBe(38600);
});
it("keeps the richest variety plan and repeated edits within the cookie budget", async () => {
  const run = await client();
  await run("reset", { index: scenarios.indexOf("Variety") });
  await run("start");
  const v = await run("find", {
    plan: { ...defaults, n: 14, budget: 500000, mix: true },
  });
  expect(v.stage).toBe("review");
  expect((await run("add")).stage).toBe("verified");
  for (let i = 0; i < 40; i++) await run("quantity", { index: i % 5, step: 1 });
  expect((await run("undo")).items.length).toBe(5);
});
it("discards corrupted, expired and prior-build sessions", async () => {
  const s = await freshReplay();
  const value = sealReplay(s, key);
  expect(restoreReplay(value, randomBytes(32).toString("hex"))).toBeUndefined();
  expect(restoreReplay(value.slice(2), key)).toBeUndefined();
  s.expiry = 0;
  expect(restoreReplay(sealReplay(s, key), key)).toBeUndefined();
  s.engine.provider.live = true;
  expect(() => sealReplay(s, key)).toThrow();
});

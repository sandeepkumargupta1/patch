import { it, expect } from "vitest";
import { existsSync } from "node:fs";
import { solve, exclusion } from "../../lib/solver";
import {
  defaults,
  cost,
  portions,
  key,
  type Pick,
  type Snack,
} from "../../lib/model";
import { catalogue, negatives } from "../../lib/replay";
const a = catalogue[0],
  b = catalogue[3];
it("provides distinct local packs for all 21 snack variants", () => {
  expect(new Set(catalogue.map((x) => x.image)).size).toBe(21);
  for (const x of catalogue) expect(existsSync("public" + x.image)).toBe(true);
});
it("requires explicit spice evidence for a mild plan", () => {
  const snack = { ...a, spicy: undefined } as unknown as Snack;
  expect(exclusion(snack, { ...defaults, mild: true }, false)).toBe(
    "Missing label evidence",
  );
});
it("maximizes coverage then diversity only on request", () => {
  for (const mix of [true, false]) {
    const x = solve([a, b], [], [], { ...defaults, mix }, 4, 9000).picks;
    expect(portions(x)).toBe(4);
    expect(cost(x)).toBe(mix ? 8100 : 8000);
  }
});
it("breaks ties consistently and rejects conflicting duplicates", () => {
  const c = { ...b, price: a.price };
  for (const list of [
    [a, c],
    [c, a],
  ]) {
    expect(key(solve(list, [], [], defaults, 1, 2000).picks[0])).toBe(
      [key(a), key(b)].sort()[0],
    );
    expect(solve([...list, b], [], [], defaults, 2, 4000).picks[0].name).toBe(
      a.name,
    );
  }
  expect(
    solve([a, { ...c, familiar: 4 }], [], [], defaults, 1, 2000).picks[0].name,
  ).toBe(b.name);
});
it("requires complete evidence and diet approval", () => {
  for (const x of [
    ...negatives,
    { ...a, brand: "" },
    { ...a, variant: "" },
    { ...a, ready: false },
    { ...a, cross: undefined },
    { ...a, diet: "egg" },
    { ...a, available: false },
    { ...a, skuId: "" },
  ])
    expect(exclusion(x as Snack, defaults, false)).toBeTruthy();
  expect(exclusion(a, defaults, true)).toBeTruthy();
  expect(exclusion({ ...a, source: "live" }, defaults, true)).toBeTruthy();
  expect(
    exclusion(
      { ...a, diet: "egg" },
      { ...defaults, diet: "Egg-inclusive" },
      false,
    ),
  ).toBe("");
  expect(
    exclusion({ ...a, jain: false }, { ...defaults, diet: "Jain" }, false),
  ).toBeTruthy();
  expect(
    exclusion(
      { ...a, cross: ["Milk"] },
      { ...defaults, avoid: ["Milk"] },
      false,
    ),
  ).toBeTruthy();
  expect(
    exclusion(catalogue[1], { ...defaults, mild: true }, false),
  ).toBeTruthy();
});
it("agrees with a small exhaustive oracle", () => {
  let seed = 17;
  const rand = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
  for (let t = 0; t < 120; t++) {
    const list = [0, 1, 3, 6].map((i) => ({
      ...catalogue[i],
      cap: 1 + rand(3),
      price: 100 + rand(200),
      portions: 1 + rand(3),
    }));
    const need = 1 + rand(8),
      budget = rand(1700),
      mix = !!rand(2);
    const prev = t % 3 ? [{ ...catalogue[4], quantity: 1 }] : [];
    const score = (p: Pick[]) => {
      const all = prev.concat(p);
      return (
        portions(p) * 1e8 +
        (mix
          ? new Set(all.map((x) => x.category)).size * 1e6 +
            new Set(all.map((x) => x.flavour)).size * 1e4
          : 0) -
        cost(p)
      );
    };
    let best = -Infinity;
    function visit(i: number, p: Pick[]) {
      if (cost(p) > budget || portions(p) > need) return;
      if (i === list.length) {
        best = Math.max(best, score(p));
        return;
      }
      for (let q = 0; q <= list[i].cap; q++)
        visit(i + 1, q ? [...p, { ...list[i], quantity: q }] : p);
    }
    visit(0, []);
    expect(
      score(
        solve([...list, list[0]], [], prev, { ...defaults, mix }, need, budget)
          .picks,
      ),
    ).toBe(best);
  }
});
it("bounds full catalogue work", () => {
  const t = performance.now();
  expect(
    portions(
      solve(catalogue, [], [], { ...defaults, mix: true }, 14, 500000).picks,
    ),
  ).toBe(14);
  expect(performance.now() - t).toBeLessThan(3000);
});

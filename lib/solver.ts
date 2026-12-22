import { key, qty, type Snack, type Plan, type Pick, type Row } from "./model";
export function exclusion(x: Snack, p: Plan, live: boolean) {
  if (!x.spinId.trim() || !x.skuId.trim() || !x.available) return "Unavailable";
  if (
    x.source !== (live ? "live" : "replay") ||
    (live && !x.reviewedByHuman) ||
    !x.known ||
    !x.proof ||
    !x.brand ||
    !x.variant ||
    !x.size ||
    !["veg", "egg", "meat"].includes(x.diet) ||
    (p.mild && typeof x.spicy !== "boolean") ||
    !Array.isArray(x.cross) ||
    !Array.isArray(x.allergens)
  )
    return "Missing label evidence";
  if (
    !x.ready ||
    !x.ambient ||
    !x.sealed ||
    !Number.isSafeInteger(x.portions) ||
    x.portions < 1
  )
    return "Preparation, storage or seal";
  if (!p.categories.includes(x.category) || (p.mild && x.spicy))
    return "Category or spice";
  if (
    (p.diet === "Jain" && (!x.jain || x.diet !== "veg")) ||
    (p.diet === "Vegetarian" && x.diet !== "veg") ||
    (p.diet === "Egg-inclusive" && x.diet === "meat")
  )
    return "Diet";
  if (p.avoid.some((a) => [...x.allergens, ...x.cross].includes(a)))
    return "Ingredient or cross-contact";
  if (!Number.isSafeInteger(x.price) || x.price < 0) return "Price unavailable";
  return "";
}
type State = {
  n: number;
  total: number;
  c: number;
  f: number;
  fam: number;
  path: string;
  picks: Pick[];
};
const bits = (mask: number) => mask.toString(2).replaceAll("0", "").length;
// For a fixed coverage and pair of diversity masks, more costly prefixes are dominated.
export function solve(
  list: Snack[],
  cart: Row[],
  confirmed: Pick[],
  p: Plan,
  need: number,
  budget: number,
  live = false,
) {
  const rejected: string[] = [];
  const seen = new Map<string, Snack>(),
    bad = new Set<string>();
  for (const x of list) {
    const k = key(x);
    if (seen.has(k) && JSON.stringify(seen.get(k)) !== JSON.stringify(x))
      bad.add(k);
    seen.set(k, x);
  }
  const cats = new Set(list.concat(confirmed).map((x) => x.category)),
    flavs = new Set(list.concat(confirmed).map((x) => x.flavour));
  if (flavs.size > 16 || seen.size > 100) throw Error("Catalogue limit");
  const cat = (x: Snack) => (p.mix ? 1 << [...cats].indexOf(x.category) : 0);
  const flav = (x: Snack) => (p.mix ? 1 << [...flavs].indexOf(x.flavour) : 0);
  const init: State = {
    n: 0,
    total: 0,
    c: confirmed.reduce((m, x) => m | cat(x), 0),
    f: confirmed.reduce((m, x) => m | flav(x), 0),
    fam: 0,
    path: "",
    picks: [],
  };
  const id = (s: State) => [s.n, s.c, s.f].join("/");
  const rank = (a: State, b: State) =>
    b.n - a.n ||
    bits(b.c) - bits(a.c) ||
    bits(b.f) - bits(a.f) ||
    a.total - b.total ||
    b.fam - a.fam ||
    (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const dp = new Map([[id(init), init]]);
  for (const k of [...seen.keys()].sort()) {
    const x = seen.get(k)!;
    const reason = bad.has(k) ? "Conflicting results" : exclusion(x, p, live);
    const cap = x.cap === undefined ? need : x.cap - qty(cart, x);
    if (reason || cap < 1 || x.price > budget) {
      rejected.push(
        (live ? "Candidate" : x.name) +
          " · " +
          (reason || (cap < 1 ? "No capacity" : "Over budget")),
      );
      continue;
    }
    for (const s of [...dp.values()]) {
      for (
        let q = 1;
        q <= cap &&
        s.n + q * x.portions <= need &&
        s.total + q * x.price <= budget;
        q++
      ) {
        const next = {
          n: s.n + q * x.portions,
          total: s.total + x.price * q,
          c: s.c | cat(x),
          f: s.f | flav(x),
          fam: s.fam + (x.familiar ?? 0) * q,
          path: s.path + k.repeat(q),
          picks: [...s.picks, { ...x, quantity: q }],
        };
        const old = dp.get(id(next));
        if (!old || rank(next, old) < 0) dp.set(id(next), next);
      }
    }
  }
  const best = [...dp.values()].reduce((a, b) => (rank(a, b) <= 0 ? a : b));
  return { picks: best.picks, rejected };
}

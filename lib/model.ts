import { z } from "zod";
export const team = "Team Chrono";
export function money(v: string) {
  if (typeof v !== "string") throw Error("Invalid INR");
  const m =
    /^(?:₹\s?|INR\s)?(0|[1-9]\d*|[1-9]\d?(?:,\d\d)*,\d{3})(?:\.(\d{1,2}))?$/.exec(
      v.trim(),
    );
  if (!m) throw Error("Invalid INR");
  const p = Number(m[1].replaceAll(",", "") + (m[2] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(p)) throw Error("Overflow");
  return p;
}
export function signed(v: string, free = false) {
  v = v.trim();
  if (free && /^free$/i.test(v)) return 0;
  return (v.startsWith("-") ? -1 : 1) * money(v.replace(/^[+-]\s?/, ""));
}
export function rs(n: number, fixed = false) {
  const abs = Math.abs(n);
  return (
    (n < 0 ? "−" : "") +
    "₹" +
    Math.floor(abs / 100).toLocaleString("en-IN") +
    (fixed || abs % 100 ? "." + String(abs % 100).padStart(2, "0") : "")
  );
}
export const plus = (n: number) => (n >= 0 ? "+" : "") + rs(n);
export const groups = [
  "Chana",
  "Peanuts",
  "Makhana",
  "Khakhra",
  "Soya",
  "Moong",
  "Corn",
] as const;
export const allergens = [
  "Peanut",
  "Milk",
  "Wheat",
  "Soy",
  "Sesame",
  "Onion",
  "Garlic",
] as const;
export const diets = [
  "Vegetarian",
  "Egg-inclusive",
  "Unrestricted",
  "Jain",
] as const;
export const input = z.strictObject({
  n: z.int().min(1).max(14),
  r: z.int().min(0).max(99),
  countCart: z.int().min(0).max(14),
  budget: z.int().min(0).max(500000),
  categories: z.array(z.enum(groups)).max(7),
  diet: z.enum(diets),
  avoid: z.array(z.enum(allergens)).max(7),
  mild: z.boolean(),
  mix: z.boolean(),
});
export type Plan = z.infer<typeof input>;
export const defaults: Plan = {
  n: 4,
  r: 0,
  budget: 9000,
  countCart: 0,
  categories: [...groups],
  diet: "Vegetarian",
  avoid: [],
  mild: false,
  mix: false,
};
export const missing = (p: Plan) => Math.max(0, p.n - p.r - p.countCart);
export type ID = { spinId: string; skuId: string };
export type Item = ID & {
  name: string;
  size: string;
  price: number;
  image: string;
  cap?: number;
  available: boolean;
};
export type Row = Item & { quantity: number };
export type Snack = Item & {
  catalogueId: string;
  source: "live" | "replay";
  brand: string;
  variant: string;
  portions: number;
  diet: "veg" | "egg" | "meat";
  jain: boolean;
  ready: boolean;
  ambient: boolean;
  sealed: boolean;
  allergens: string[];
  cross: string[];
  known: boolean;
  spicy: boolean;
  category: (typeof groups)[number];
  flavour: string;
  proof: string;
  reviewedByHuman: boolean;
  familiar?: number;
};
export type Pick = Snack & { quantity: number };
export const key = (x: ID) => JSON.stringify([x.spinId, x.skuId]);
export const qty = (rows: (ID & { quantity: number })[], x: ID) =>
  rows.find((y) => key(y) === key(x))?.quantity ?? 0;
export const sum = <T>(a: T[], f: (v: T) => number) =>
  a.reduce((s, v) => s + f(v), 0);
export const cost = (a: { price: number; quantity: number }[]) =>
  sum(a, (x) => x.price * x.quantity);
export const portions = (a: Pick[]) => sum(a, (x) => x.portions * x.quantity);
export type BillLine = { label: string; value: number };
export type Cart = {
  id?: string;
  address: string;
  items: Row[];
  lines: BillLine[];
  pay: number;
  warning: string;
};
export const empty: Cart = {
  address: "",
  items: [],
  pay: 0,
  lines: [],
  warning: "",
};
export function kind(label: string) {
  const l = label.trim().toLowerCase();
  if (
    /^(item(s)? (total|subtotal)|subtotal|merchandise|item total \(mrp\))$/.test(
      l,
    )
  )
    return "goods";
  if (
    /^(delivery|handling|platform|small cart|rain|surge|packaging|convenience) (charge[s]?|fee[s]?)$/.test(
      l,
    )
  )
    return "fee";
  if (/discount|savings|coupon/.test(l)) return "discount";
  if (/tax|gst/.test(l)) return "tax";
  return "unknown";
}
export const validBill = (c: Cart) =>
  c.lines.filter((x) => kind(x.label) === "goods").length === 1 &&
  c.lines.find((x) => kind(x.label) === "goods")?.value === cost(c.items) &&
  sum(c.lines, (x) => x.value) === c.pay &&
  Number.isSafeInteger(c.pay) &&
  c.pay >= 0;
export function fees(a: Cart, b: Cart) {
  const entries = (c: Cart) => c.lines.filter((x) => kind(x.label) === "fee");
  const delta =
    sum(entries(b), (x) => x.value) - sum(entries(a), (x) => x.value);
  const sig = (c: Cart) =>
    JSON.stringify(
      [...c.lines.filter((x) => kind(x.label) !== "goods")].sort((x, y) =>
        x.label.localeCompare(y.label),
      ),
    );
  const unknown = [a, b].some(
    (c) =>
      !validBill(c) ||
      !entries(c).length ||
      c.lines.some((x) => kind(x.label) === "unknown"),
  );
  return {
    delta,
    status: unknown
      ? "UNKNOWN"
      : delta > 0
        ? "INCREASED"
        : delta < 0
          ? "DECREASED"
          : sig(a) === sig(b)
            ? "UNCHANGED"
            : "UNKNOWN",
  };
}
export const scenarios = [
  "Default stock cap",
  "Tight budget",
  "Fee hike",
  "Fee drop",
  "Concurrent edit",
  "Unserviceable address",
  "Overlapping SKU",
  "Already covered",
  "No verified match",
  "Variety",
  "Edit after partial",
  "Overlap conflict",
] as const;
export const actions = z.strictObject({
  action: z.enum([
    "start",
    "skip",
    "cancel",
    "find",
    "edit",
    "add",
    "undo",
    "keep",
    "quantity",
    "reset",
    "visit",
    "address",
    "connect",
    "verify",
    "refresh",
    "exit",
  ]),
  version: z.uuid(),
  plan: input.optional(),
  index: z.int().nonnegative().optional(),
  step: z.literal(1).or(z.literal(-1)).optional(),
  ack: z.boolean().optional(),
});
export type Action = z.infer<typeof actions>;

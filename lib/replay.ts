import {
  defaults,
  groups,
  cost,
  key,
  qty,
  type Snack,
  type Row,
  type Cart,
} from "./model";
import type { IMCPProvider, Desired, Change } from "./providers";
const identity = (i: number) => ({
  spinId: "sim-" + i,
  skuId: "sim-pack-" + i,
});
const essentials: Row[] = [
  "Shampoo",
  "Toothpaste",
  "Notebook",
  "Laundry detergent",
  "Bath soap",
].map((name, i) => ({
  ...identity(i),
  name,
  size: ["180 ml", "150 g", "160 pages", "500 g", "75 g"][i],
  price: [9900, 8900, 5900, 10900, 2400][i],
  image: "/" + i + ".webp",
  available: true,
  quantity: 1,
}));
export const catalogue: Snack[] = groups.flatMap((category, i) =>
  ["Plain", "Masala", "Lemon"].map((flavour, j) => ({
    ...identity(5 + i * 3 + j),
    category,
    flavour,
    name:
      flavour +
      " " +
      [
        "Roasted Chana",
        "Peanuts",
        "Makhana",
        "Khakhra",
        "Soya Crisps",
        "Roasted Moong",
        "Corn Crisps",
      ][i],
    size: [45, 35, 20, 35, 30, 40, 35][i] + " g",
    price: ([20, 21, 29, 24, 26, 22, 24][i] + [0, 3, 2][j]) * 100,
    image:
      i === 0
        ? ["/5.webp", "/6.webp", "/13.webp"][j]
        : j === 0
          ? "/" + (6 + i) + ".webp"
          : "/" +
            category.toLowerCase() +
            "-" +
            flavour.toLowerCase() +
            ".webp",
    available: true,
    cap: 6,
    source: "replay" as const,
    catalogueId: "demo" + i + j,
    brand: "Pantry",
    variant: flavour,
    portions: 1,
    diet: "veg" as const,
    jain: j === 0,
    ready: true,
    ambient: true,
    sealed: true,
    known: true,
    spicy: j === 1,
    allergens: [
      ...[[], ["Peanut"], [], ["Wheat"], ["Soy"], [], []][i],
      ...(j === 1 ? ["Onion", "Garlic"] : []),
    ],
    cross: i === 1 ? ["Soy"] : [],
    proof: "Synthetic fixture",
    reviewedByHuman: false,
  })),
);
export const negatives = [
  { known: false },
  { sealed: false },
  { ambient: false },
].map((patch, i) => ({
  ...catalogue[0],
  ...identity(99 + i),
  ...patch,
  name: ["Unverified pack", "Bulk pouch", "Chilled pack"][i],
}));
const hero = catalogue.slice(0, 2);
type Fixture = {
  pool?: Snack[];
  initialCap?: number;
  finalCap?: number;
  delivery?: number;
  hike?: number;
  externalAt?: number;
  overlap?: boolean;
  warning?: string;
  budget?: number;
  r?: number;
};
export const fixtures: Fixture[] = [
  {},
  { initialCap: 2, budget: 8500 },
  { hike: 500 },
  { delivery: 3000 },
  { externalAt: 0 },
  { warning: "This location is unserviceable. Review the delivery location." },
  { overlap: true, initialCap: 3, finalCap: 3 },
  { r: 4 },
  { pool: negatives },
  { pool: catalogue, finalCap: 6 },
  { externalAt: 1 },
  { overlap: true, initialCap: 3, finalCap: 3, externalAt: 1 },
];
export class SimulatedReplayMCPProvider implements IMCPProvider {
  live = false;
  writable = true;
  writes = 0;
  searched = false;
  external = false;
  rows: Row[];
  pool: Snack[];
  f: Fixture;
  constructor(index = 0) {
    this.f = fixtures[index];
    this.rows = structuredClone(essentials);
    this.rows[3].price -= this.f.delivery ?? 0;
    this.pool = structuredClone(this.f.pool ?? hero);
    if (!this.f.pool) this.pool[0].cap = this.f.initialCap ?? 4;
    if (this.f.overlap) this.rows.push({ ...this.pool[0], quantity: 1 });
  }
  plan() {
    return {
      ...defaults,
      r: this.f.r ?? 0,
      budget: this.f.budget ?? defaults.budget,
    };
  }
  async addresses() {
    return ["gate"];
  }
  beforeApproval() {
    if (!this.external && this.searched && this.f.externalAt === this.writes) {
      this.external = true;
      this.rows[this.f.overlap ? 5 : 0].quantity++;
    }
  }
  async cart(): Promise<Cart> {
    const final =
      cost(this.rows) -
        cost(
          this.rows.filter((x) => !this.pool.some((y) => key(x) === key(y))),
        ) >=
      8600;
    const lines = [
      { label: "Item subtotal", value: cost(this.rows) },
      { label: "Handling fee", value: this.rows.length ? 600 : 0 },
      {
        label: "Delivery fee",
        value: !this.rows.length || final ? 0 : (this.f.delivery ?? 0),
      },
    ];
    if (final && this.f.hike)
      lines.push({ label: "Platform fee", value: this.f.hike });
    return structuredClone({
      id: "demo",
      address: "gate",
      warning: this.f.warning ?? "",
      items: this.rows,
      lines,
      pay: lines.reduce((a, b) => a + b.value, 0),
    });
  }
  async search() {
    this.searched = true;
    return { items: structuredClone(this.pool), excluded: [] };
  }
  async update(selectedAddressId: string, items: Desired[]): Promise<Change> {
    if (selectedAddressId !== "gate" || !items.length) throw Error();
    this.writes++;
    if (!this.f.pool) this.pool[0].cap = this.f.finalCap ?? 2;
    const reducedQuantityItems = [],
      removedOutOfStockItems = [];
    const next: Row[] = [];
    for (const x of items) {
      const item = [...this.pool, ...this.rows].find((y) => key(x) === key(y))!;
      const quantity = Math.min(x.quantity, item.cap ?? 99);
      if (quantity === 0) removedOutOfStockItems.push(item);
      else {
        if (quantity < x.quantity)
          reducedQuantityItems.push({
            spinId: x.spinId,
            itemName: item.name,
            requestedQuantity: x.quantity,
            cappedQuantity: quantity,
          });
        next.push({ ...item, quantity });
      }
    }
    this.rows = next;
    return { reducedQuantityItems, removedOutOfStockItems };
  }
  edit(i: number, step: number) {
    const x = this.rows[i];
    if (!x || qty(this.rows, x) + step > (x.cap ?? 99)) throw Error();
    x.quantity += step;
    this.rows = this.rows.filter((x) => x.quantity > 0);
  }
}

import { z } from "zod";
import {
  money,
  signed,
  kind,
  key,
  validBill,
  sum,
  type Snack,
  type Cart,
  type Plan,
} from "./model";
import {
  type IMCPProvider,
  type Desired,
  Refused,
  type Change,
} from "./providers";

const id = z
  .string()
  .trim()
  .min(1)
  .max(256)
  .refine((x) => !x.startsWith("sim-"));
const pair = z.object({ spinId: id, skuId: id });
const common = pair.extend({
  isInStockAndAvailable: z.boolean(),
  maxQuantity: z.int().nonnegative().optional(),
});
const numeric = z.number().nonnegative();
const item = common.extend({
  productId: id,
  itemName: z.string().min(1),
  itemVariant: z.string().optional(),
  quantity: z.int().positive(),
  mrp: numeric,
  discountedFinalPrice: numeric,
});
const line = z.object({ label: z.string(), value: z.string() });
const cartSchema = z.object({
  selectedAddressDetails: z.object({ id }).optional(),
  cartId: id.optional(),
  addressWarning: z.string().optional(),
  cartWarning: z
    .object({ statusCode: z.number(), message: z.string() })
    .optional(),
  unserviceableItems: z.array(item).optional(),
  items: z.array(item),
  billBreakdown: z.object({ lineItems: z.array(line), toPay: line }),
});
const variation = common.extend({
  displayName: z.string(),
  brandName: z.string(),
  quantityDescription: z.string(),
  price: z.object({ mrp: numeric, offerPrice: numeric }),
});
const results = z.object({
  products: z.array(
    z.object({
      productId: id,
      brand: z.string(),
      inStock: z.boolean(),
      isAvail: z.boolean(),
      variations: z.array(variation),
    }),
  ),
});
const addresses = z.object({
  addresses: z.array(
    z.object({
      id,
      addressCategory: z.string().nullish(),
      addressTag: z.string().nullish(),
    }),
  ),
  pagination: z.object({ hasMore: z.boolean() }),
});
type Unit = "INR" | "paise";
export function normalize(n: number, unit?: Unit) {
  if (unit === "INR") return money(String(n));
  if (unit === "paise" && Number.isSafeInteger(n) && n >= 0) return n;
  throw Error("Unverified price unit");
}
// Add units only with independent field-specific evidence. Never infer search units from cart units.
export const evidence: {
  offerPrice?: Unit;
  mrp?: Unit;
  discountedFinalPrice?: Unit;
} = {};
export type Reviewed = Snack & {
  source: "live";
  reviewedByHuman: true;
  productId: string;
};
export const reviewed: Reviewed[] = [];
export const allowed = [
  "get_addresses",
  "get_cart",
  "search_products",
] as const;
type Tool = (typeof allowed)[number];
type SDK = {
  listTools: (p: {
    cursor?: string;
  }) => Promise<{ tools: { name: string }[]; nextCursor?: string }>;
  callTool: (
    p: { name: string; arguments: Record<string, unknown> },
    schema: undefined,
    o: { timeout: number },
  ) => Promise<unknown>;
  close: () => Promise<void>;
};
const response = z.object({
  isError: z.boolean().optional(),
  structuredContent: z.unknown().optional(),
  content: z
    .array(z.object({ type: z.string(), text: z.string().optional() }))
    .optional(),
});
function unwrap(raw: unknown) {
  const r = response.parse(raw);
  if (r.isError) throw new Refused();
  let value = r.structuredContent;
  if (!value || !Object.keys(value).length) {
    const text = r.content?.[0]?.text;
    if (!text) throw Error();
    value = z
      .object({ success: z.boolean(), data: z.unknown() })
      .parse(JSON.parse(text));
  }
  if (typeof value === "object" && value !== null && "success" in value) {
    if (value.success === false) throw new Refused();
    return z
      .object({ success: z.literal(true), data: z.unknown() })
      .parse(value).data;
  }
  return value;
}
export class SwiggyLiveMCPProvider implements IMCPProvider {
  live = true;
  readonly writable = false;
  readonly labels: string[] = [];
  onCall?: (event: string) => void;
  private tools = new Set<string>();
  constructor(private sdk: SDK) {}
  async open() {
    let cursor: string | undefined;
    for (let i = 0; i < 50; i++) {
      const page = await this.sdk.listTools({ cursor });
      page.tools.forEach((x) => this.tools.add(x.name));
      cursor = page.nextCursor;
      if (!cursor) {
        if (!allowed.every((name) => this.tools.has(name)))
          throw new Refused("Missing read tools");
        return this;
      }
    }
    throw Error();
  }
  private async invoke(name: Tool, args: Record<string, unknown>) {
    if (!allowed.includes(name) || !this.tools.has(name)) throw Error();
    const start = performance.now();
    try {
      return unwrap(
        await this.sdk.callTool({ name, arguments: args }, undefined, {
          timeout: 12000,
        }),
      );
    } finally {
      this.onCall?.(
        name + " · " + Math.round(performance.now() - start) + " ms",
      );
    }
  }
  close() {
    return this.sdk.close();
  }
  async addresses() {
    this.labels.length = 0;
    const ids: string[] = [];
    for (let page = 1; page <= 50; page++) {
      const a = addresses.parse(await this.invoke("get_addresses", { page }));
      for (const x of a.addresses) {
        if (ids.includes(x.id)) continue;
        ids.push(x.id);
        const tag = [x.addressCategory, x.addressTag].find(
          (t) => t && /^(home|work|office|other|hostel)$/i.test(t),
        );
        this.labels.push((tag || "Address") + " •• " + ids.length);
      }
      if (!a.pagination.hasMore) return ids;
    }
    throw Error();
  }
  async cart(): Promise<Cart> {
    const raw = await this.invoke("get_cart", {});
    if (z.object({ cartAbsent: z.boolean().optional() }).parse(raw).cartAbsent)
      return {
        address: "",
        items: [],
        lines: [],
        pay: 0,
        warning: "Prepare a cart in Instamart first.",
      };
    const c = cartSchema.parse(raw);
    const lines = c.billBreakdown.lineItems.map((x) => ({
      label: x.label,
      value: signed(x.value, kind(x.label) === "fee"),
    }));
    const pay = money(c.billBreakdown.toPay.value);
    const subtotal = lines.find((x) => kind(x.label) === "goods")?.value;
    // A currency-labelled goods line must exactly establish one possible unit interpretation.
    const compatible = (["INR", "paise"] as const).filter((u) => {
      try {
        return (
          sum(
            c.items,
            (x) => normalize(x.discountedFinalPrice, u) * x.quantity,
          ) === subtotal
        );
      } catch {
        return false;
      }
    });
    const unit =
      evidence.discountedFinalPrice ??
      (compatible.length === 1 ? compatible[0] : undefined);
    const items = c.items.map((x) => ({
      spinId: x.spinId,
      skuId: x.skuId,
      name: x.itemName,
      size: x.itemVariant ?? "",
      image: "",
      quantity: x.quantity,
      available: x.isInStockAndAvailable,
      price: unit ? normalize(x.discountedFinalPrice, unit) : 0,
      cap: x.maxQuantity,
    }));
    const cart = {
      id: c.cartId,
      address: c.selectedAddressDetails?.id ?? "",
      items,
      lines,
      pay,
      warning:
        c.cartWarning || c.addressWarning || c.unserviceableItems?.length
          ? "Resolve the warning in Instamart first."
          : "",
    };
    if (
      !unit ||
      !validBill(cart) ||
      new Set(items.map(key)).size !== items.length
    )
      throw Error("Unverified cart");
    return cart;
  }
  private async products(addressId: string, query: string) {
    return results.parse(
      await this.invoke("search_products", {
        addressId: id.parse(addressId),
        query,
      }),
    ).products;
  }
  async sample(addressId: string, query: "Roasted chana" | "Makhana") {
    const products = await this.products(addressId, query);
    const variants = products.flatMap((p) => p.variations);
    const available = products
      .filter((p) => p.inStock && p.isAvail)
      .flatMap((p) => p.variations)
      .filter((x) => x.isInStockAndAvailable);
    return {
      query,
      products: products.length,
      variants: variants.length,
      available: available.length,
      examples: available
        .slice(0, 2)
        .map((x) => x.displayName + " · " + x.quantityDescription),
    };
  }
  async search(addressId: string, categories: Plan["categories"]) {
    const items: Snack[] = [],
      excluded: string[] = [];
    for (const query of categories) {
      const products = await this.products(addressId, query);
      for (const p of products)
        for (const x of p.variations) {
          const label = reviewed.find(
            (y) =>
              y.productId === p.productId &&
              key(y) === key(x) &&
              y.name === x.displayName &&
              y.brand === x.brandName &&
              y.brand === p.brand &&
              y.size === x.quantityDescription &&
              y.reviewedByHuman &&
              y.source === "live",
          );
          if (!label || !evidence.offerPrice || !evidence.mrp) {
            excluded.push(
              "Candidate " +
                (excluded.length + 1) +
                (label
                  ? " · price units unverified"
                  : " · no exact label review"),
            );
            continue;
          }
          const price = normalize(x.price.offerPrice, evidence.offerPrice);
          if (price > normalize(x.price.mrp, evidence.mrp)) throw Error();
          items.push({
            ...label,
            image: "",
            price,
            available: p.inStock && p.isAvail && x.isInStockAndAvailable,
            cap: x.maxQuantity,
          });
        }
    }
    return { items, excluded };
  }
  async update(selectedAddressId: string, items: Desired[]): Promise<Change> {
    void selectedAddressId;
    void items;
    throw new Refused("Live cart writes disabled");
  }
}

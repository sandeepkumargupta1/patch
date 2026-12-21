import { it, expect, vi } from "vitest";
import { SwiggyLiveMCPProvider, normalize, allowed } from "../../lib/live";
const item = {
  spinId: "x",
  skuId: "y",
  productId: "1",
  itemName: "Soap",
  quantity: 1,
  mrp: 24,
  discountedFinalPrice: 24,
  isInStockAndAvailable: true,
};
const data = {
  selectedAddressDetails: { id: "abc", mobile: "PRIVATE" },
  items: [item],
  billBreakdown: {
    lineItems: [
      { label: "Item total", value: "₹24" },
      { label: "Delivery fee", value: "Free" },
    ],
    toPay: { label: "Pay", value: "₹24" },
  },
};
async function mock(result: unknown) {
  const sdk = {
    close: async () => {},
    listTools: vi.fn(async ({ cursor }: { cursor?: string }) =>
      cursor
        ? { tools: allowed.map((name) => ({ name })) }
        : { tools: [{ name: "place_order" }], nextCursor: "p2" },
    ),
    callTool: vi.fn(async () => result),
  };
  const p = await new SwiggyLiveMCPProvider(sdk).open();
  expect(sdk.listTools).toHaveBeenCalledTimes(2);
  return { sdk, p };
}
it("reads structured envelopes without exposing private fields", async () => {
  for (const raw of [
    { structuredContent: { success: true, data } },
    { structuredContent: data },
    {
      content: [
        { type: "text", text: JSON.stringify({ success: true, data }) },
      ],
    },
  ]) {
    const { p } = await mock(raw);
    const c = await p.cart();
    expect(c.pay).toBe(2400);
    expect(c.items[0].price).toBe(2400);
    expect(JSON.stringify(c)).not.toContain("PRIVATE");
  }
});
it("masks saved addresses and excludes unreviewed matches", async () => {
  const { p } = await mock({
    structuredContent: {
      addresses: [{ id: "1", phoneNumber: "PRIVATE" }],
      pagination: { hasMore: false },
    },
  });
  expect(await p.addresses()).toEqual(["1"]);
  const { p: s } = await mock({
    structuredContent: {
      products: [
        {
          productId: "p",
          brand: "x",
          isAvail: true,
          inStock: true,
          variations: [
            {
              ...item,
              brandName: "x",
              displayName: "Chana",
              quantityDescription: "1",
              price: { mrp: 10, offerPrice: 10 },
            },
          ],
        },
      ],
    },
  });
  expect((await s.search("1", ["Chana"])).items).toHaveLength(0);
});
it("reports an absent cart", async () => {
  const { p } = await mock({ structuredContent: { cartAbsent: true } });
  expect((await p.cart()).warning).toMatch(/Prepare/);
});
it("blocks erroneous or ambiguous tool responses", async () => {
  for (const r of [
    { isError: true },
    { structuredContent: { success: false } },
    { content: [{ type: "text", text: "To pay ₹99" }] },
    {
      structuredContent: {
        ...data,
        items: [{ ...item, discountedFinalPrice: 27 }],
      },
    },
  ]) {
    const { p } = await mock(r);
    await expect(p.cart()).rejects.toThrow();
  }
  expect(() => normalize(5)).toThrow();
  expect(() => normalize(5.3, "paise")).toThrow();
  expect(normalize(4.03, "INR")).toBe(403);
});
it("denies arbitrary tools, simulated IDs and default writes", async () => {
  const { p, sdk } = await mock({});
  await expect(p["invoke"]("place_order" as never, {})).rejects.toThrow();
  await expect(p.update("1", [item])).rejects.toThrow();
  await expect(p.search("sim-1", ["Chana"])).rejects.toThrow();
  expect(sdk.callTool).not.toHaveBeenCalled();
});

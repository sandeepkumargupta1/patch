import { expect, it, vi } from "vitest";
import { Engine } from "../../lib/engine";
import { SwiggyLiveMCPProvider, allowed } from "../../lib/live";

it("cannot enable writes using legacy environment flags", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("PATCH_LIVE_WRITES", "true");
  try {
    const sdk = {
      listTools: async () => ({
        tools: [...allowed, "update_cart"].map((name) => ({ name })),
      }),
      callTool: vi.fn(),
      close: async () => {},
    };
    const provider = await new SwiggyLiveMCPProvider(sdk).open();
    expect(provider.writable).toBe(false);
    await expect(
      provider.update("addr", [{ skuId: "sku", spinId: "spin", quantity: 1 }]),
    ).rejects.toThrow();
    await expect(
      provider["invoke"]("update_cart" as never, {}),
    ).rejects.toThrow();
    expect(sdk.callTool).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});
it.each([true, false])(
  "checks both searches even for absent or invalid cart (absent %s)",
  async (absent) => {
    const callTool = vi.fn(
      async ({
        name,
        arguments: args,
      }: {
        name: string;
        arguments: Record<string, unknown>;
      }) => {
        if (name === "get_addresses")
          return {
            structuredContent: {
              addresses: [{ id: "PRIVATE", addressTag: "PRIVATE" }],
              pagination: { hasMore: false },
            },
          };
        if (name === "get_cart")
          return { structuredContent: { cartAbsent: absent } };
        expect(args.addressId).toBe("PRIVATE");
        return {
          structuredContent: {
            products: [
              {
                productId: "PRIVATE",
                brand: "Pantry",
                inStock: true,
                isAvail: true,
                variations: [
                  {
                    skuId: "PRIVATE",
                    spinId: "PRIVATE",
                    displayName: "Sample",
                    brandName: "Pantry",
                    quantityDescription: "30 g",
                    price: { mrp: 99, offerPrice: 80 },
                    isInStockAndAvailable: true,
                  },
                ],
              },
            ],
          },
        };
      },
    );
    const sdk = {
      listTools: async () => ({ tools: allowed.map((name) => ({ name })) }),
      callTool,
      close: async () => {},
    };
    const e = await new Engine(
      await new SwiggyLiveMCPProvider(sdk).open(),
    ).init();
    await expect(e.verify(5)).rejects.toThrow();
    await e.verify(0);
    expect(e.view().checks?.cart).toContain(
      absent ? "No active cart" : "Unexpected response",
    );
    expect(e.view().checks?.searches).toEqual(
      ["Roasted chana", "Makhana"].map((query) => ({
        query,
        products: 1,
        variants: 1,
        available: 1,
        examples: ["Sample · 30 g"],
      })),
    );
    expect(JSON.stringify(e.view())).not.toContain("PRIVATE");
    expect(callTool.mock.calls.map(([call]) => call.name)).toEqual([
      "get_addresses",
      "get_cart",
      "search_products",
      "search_products",
    ]);
  },
);

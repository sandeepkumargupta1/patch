import { test, expect, type Page } from "@playwright/test";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click();
const pay = (p: Page, n: number) =>
  expect(p.locator("aside .pay b")).toHaveText("₹" + n);
const init = async (p: Page) => {
  await p.goto("/");
  await pay(p, 386);
};
async function scenario(p: Page, label: string) {
  await click(p, "Demo tools");
  await p.getByLabel("Scenario").selectOption({ label });
  await expect(p.locator("dialog[open]")).toHaveCount(0);
}
async function review(p: Page) {
  await click(p, "Plan my snacks");
  await click(p, "Find snacks");
}
const partial = async (p: Page) => {
  await review(p);
  await click(p, "Add 4 packs · ₹80");
  await pay(p, 426);
};
const finish = async (p: Page) => {
  await partial(p);
  await click(p, "Add 2 masala · ₹46");
};
const errors = new Map<Page, string[]>();
test.beforeEach(async ({ page: p, baseURL }) => {
  const list: string[] = [];
  errors.set(p, list);
  p.on("console", (m) => {
    if (m.type() === "error" || /hydrat/i.test(m.text()))
      list.push(m.text().slice(0, 150));
  });
  p.on("pageerror", (m) => list.push(m.message));
  p.on("request", (r) => {
    if (!r.url().startsWith(baseURL + "/")) list.push("external request");
  });
});
test.afterEach(async ({ page: p }) => {
  expect(errors.get(p)).toEqual([]);
  errors.delete(p);
});
for (const [width, height] of [
  [1440, 900],
  [1366, 768],
  [1280, 800],
  [1024, 768],
  [901, 768],
  [360, 800],
  [390, 844],
  [430, 932],
])
  test("walkthrough " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height });
    await init(p);
    async function check(step: string, action: string) {
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((i) => i.decode()));
      });
      expect(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [...document.images].every((i) => !!i.naturalWidth),
        ),
      ).toBe(true);
      const button = p.getByRole("button", { name: action, exact: true });
      await expect(button).toBeInViewport({ ratio: 0.98 });
      await p.screenshot({
        path: "test-results/" + width + "-" + step + ".png",
      });
      await button.click();
    }
    await check("cart", "Plan my snacks");
    await expect(p.getByText("4 more portions needed")).toBeVisible();
    if (width < 900) await expect(p.getByLabel("Close planner")).toBeFocused();
    await check("form", "Find snacks");
    await expect(p.locator(".estimate").first()).toContainText("₹466");
    await pay(p, 386);
    await check("review", "Add 4 packs · ₹80");
    await pay(p, 426);
    await expect(p.getByText(/Only 2 plain/)).toBeVisible();
    await expect(p.locator(".accepted")).toContainText("2 × Plain");
    await expect(p.locator(".pack:not(.accepted)")).toContainText("2 × Masala");
    await expect(p.locator(".flow .estimate")).toContainText(
      "+₹86 combined estimate",
    );
    await check("partial", "Add 2 masala · ₹46");
    await pay(p, 472);
    await expect(p.getByText(/₹21.50 per evening/)).toBeVisible();
    await expect(
      p.getByRole("button", { name: "Next visit", exact: true }),
    ).toBeInViewport();
    await check("final", "View packs");
    await click(p, "Close");
    if (width < 900) {
      await click(p, "View bill");
      await expect(p.locator("dialog .pay")).toContainText("472");
      await p.screenshot({ path: "test-results/" + width + "-bill.png" });
      await p.locator("dialog .checkout").click();
    } else await click(p, "Proceed to checkout");
    await expect(p.getByText(/No payment or order/)).toBeVisible();
    await p.keyboard.press("Escape");
    await click(p, "Undo additions");
    await pay(p, 386);
  });
test("search skip stepper preferences edit and cancel", async ({ page: p }) => {
  await init(p);
  await click(p, "Skip");
  await pay(p, 386);
  const search = p.getByPlaceholder("Search your cart");
  await search.fill("note");
  await expect(p.locator(".item")).toHaveCount(1);
  await pay(p, 386);
  await search.fill("absent");
  await expect(p.getByText(/No matching/)).toBeVisible();
  await click(p, "Cart · 5");
  await expect(search).toHaveValue("");
  await click(p, "Increase Shampoo");
  await pay(p, 485);
  await click(p, "Decrease Shampoo");
  await pay(p, 386);
  await p.locator(".reopen").click();
  await p.getByText("Food preferences").click();
  await p.getByLabel("Nothing spicy").check();
  await click(p, "Find snacks");
  await click(p, "Edit preferences");
  await expect(p.getByLabel("Nothing spicy")).toBeChecked();
  await click(p, "Cancel");
  await pay(p, 386);
  await p.locator(".place").click();
  await p.keyboard.press("Escape");
  await expect(p.locator(".place")).toBeFocused();
});
test("keep partial then undo", async ({ page: p }) => {
  await init(p);
  await partial(p);
  await click(p, "Keep 2 plain · ₹40 extra");
  await expect(p.locator(".success")).toContainText("2 of 4");
  await pay(p, 426);
  await click(p, "Undo additions");
  await pay(p, 386);
});
for (const left of [2, 4])
  test("next visit " + left, async ({ page: p }) => {
    await init(p);
    await finish(p);
    await click(p, "Next visit");
    await pay(p, 386);
    for (let i = 1; i <= left; i++) {
      await click(p, "Increase Portions left in your room");
      await expect(p.locator(".fields .step b").last()).toHaveText(String(i));
    }
    await click(p, left === 2 ? "Find snacks" : "Keep cart unchanged");
    await expect(p.locator(".flow")).toContainText(
      left === 2 ? "2 × Plain" : "Nothing to add",
    );
    await click(p, "Demo tools");
    await expect(p.locator(".tools")).toContainText("0 update_cart calls");
  });
test("fee breach and unavailable location", async ({ page: p }) => {
  await init(p);
  await scenario(p, "Fee hike");
  await finish(p);
  await pay(p, 477);
  await expect(p.locator(".alert")).toContainText("₹1 over budget");
  await click(p, "Undo additions");
  await pay(p, 386);
  await scenario(p, "Unserviceable address");
  await expect(p.locator(".alert")).toContainText("unserviceable");
  await click(p, "Review location");
  await click(p, "Open eligible replay");
  await pay(p, 386);
  await click(p, "Demo tools");
  await click(p, "Reset replay");
  await expect(p.getByText("Plan my snacks")).toBeVisible();
});
test("variety, deliberate edits and preservation", async ({ page: p }) => {
  await init(p);
  await scenario(p, "Variety");
  await click(p, "Plan my snacks");
  await p.getByText("Food preferences").click();
  await p.getByLabel(/Mix flavours/).check();
  await click(p, "Find snacks");
  await expect(p.locator(".pack")).toHaveCount(4);
  await p.locator(".flow .primary").click();
  await pay(p, 475);
  await click(p, "Increase Toothpaste");
  await pay(p, 564);
  await click(p, "Undo additions");
  await pay(p, 475);
});
test("dismissal never approves a substitute on mobile", async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 800 });
  await init(p);
  await partial(p);
  await p.keyboard.press("Escape");
  await expect(p.locator(".success")).toContainText("2 of 4");
  await pay(p, 426);
});
test("empty replay restores the five essentials without leaving the cart", async ({
  page: p,
}) => {
  await init(p);
  for (const item of [
    "Notebook",
    "Shampoo",
    "Toothpaste",
    "Laundry detergent",
    "Bath soap",
  ]) {
    await click(p, "Decrease " + item);
    await expect(
      p.getByRole("button", { name: "Decrease " + item }),
    ).toHaveCount(0);
  }
  await pay(p, 0);
  await expect(p.locator(".checkout")).toBeDisabled();
  await expect(p.locator(".alert")).toHaveCount(0);
  await click(p, "Restore essentials");
  await pay(p, 386);
  await expect(p.locator(".item")).toHaveCount(5);
});
test("non-spicy plan has no eligible substitute after stock runs out", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 720 });
  await init(p);
  await click(p, "Plan my snacks");
  await p.getByText("Food preferences").click();
  await p.getByLabel("Nothing spicy").check();
  await p.getByText("Food preferences").click();
  await expect(p.locator("summary small")).toContainText("Nothing spicy");
  await click(p, "Find snacks");
  await click(p, "Add 4 packs · ₹80");
  await pay(p, 426);
  await expect(p.locator(".flow")).toContainText("No available replacement");
  await expect(p.locator(".flow .primary")).toHaveCount(0);
  await click(p, "Keep 2 plain · ₹40 extra");
  await click(p, "Next visit");
  await expect(p.locator(".flow h2")).toContainText("2 portions");
  await pay(p, 386);
});
test("manual limit and mixed proposal show the specific stock reduction", async ({
  page: p,
}) => {
  await init(p);
  await click(p, "Plan my snacks");
  await click(p, "Increase Evenings to plan");
  await p.getByLabel("Maximum extra spend").fill("120.123");
  await expect(p.getByRole("button", { name: "Find snacks" })).toBeDisabled();
  await p.getByLabel("Maximum extra spend").fill("120.00");
  await click(p, "Find snacks");
  await click(p, "Add 5 packs · ₹103");
  await expect(p.locator(".flow h2")).toHaveText(
    "Only 2 plain packs were available.",
  );
  await expect(p.locator(".flow")).toContainText("3 already added");
  await pay(p, 449);
  await click(p, "Add 2 masala · ₹46");
  await pay(p, 495);
});
test("a confirmed fee drop shows the lower payable amount", async ({
  page: p,
}) => {
  await init(p);
  await scenario(p, "Fee drop");
  await finish(p);
  await pay(p, 442);
  await expect(p.locator(".success")).toContainText(
    "Fees fell by ₹30. Bill change +₹56",
  );
  await expect(p.locator(".success")).not.toContainText("Fees unchanged");
  await click(p, "Undo additions");
  await pay(p, 386);
});
test("private API rejects proxy, stale and cross-origin requests", async ({
  request: r,
  baseURL,
}) => {
  const headers = { "x-patch": "1", origin: baseURL! };
  const post = (action: string, version?: string) =>
    r.post("/api/cart", { headers, data: { action, version } });
  const res = await post("open");
  expect(res.headers()["cache-control"]).toContain("no-store");
  const data = await res.json();
  if (process.env.PATCH_TEST_HOSTED === "1") {
    expect(data.hosted).toBe(true);
    expect((await post("connect", data.version)).status()).toBe(403);
    expect((await r.get("/api/callback")).status()).toBe(403);
  }
  expect(JSON.stringify(data)).not.toMatch(
    /skuId|spinId|access_token|phoneNumber|addressLine/,
  );
  expect((await post("clear_cart", data.version)).status()).toBe(409);
  expect((await post("start", data.version)).ok()).toBe(true);
  expect((await post("start", data.version)).status()).toBe(409);
  expect(
    (
      await r.post("/api/cart", {
        headers: { ...headers, origin: "https://example.com" },
        data: { action: "open" },
      })
    ).status(),
  ).toBe(403);
});

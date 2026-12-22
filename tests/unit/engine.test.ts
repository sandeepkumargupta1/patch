import { expect, it, vi } from "vitest";
import { Engine } from "../../lib/engine";
import { SimulatedReplayMCPProvider, catalogue } from "../../lib/replay";
import {
  actions,
  cost,
  defaults,
  fees,
  input,
  money,
  portions,
  qty,
  rs,
  signed,
  type Plan,
  type Cart,
} from "../../lib/model";
import { Session, createSession, sessions, sweep } from "../../lib/session";
import { Refused } from "../../lib/providers";

const setup = async (i = 0) => {
  const p = new SimulatedReplayMCPProvider(i),
    e = await new Engine(p, i).init();
  const act = (
    action: "start" | "add" | "undo" | "cancel" | "keep" | "find" | "edit",
    plan?: Plan,
  ) => e.act({ action, version: "", plan });
  const find = async (a: Partial<Plan> = {}) => {
    await act("start");
    await act("find", { ...e.plan, ...a });
  };
  return { e, p, act, find };
};
it.each([4, 8, 99])("covered for R=%i", async (r) => {
  const { e, p, find } = await setup();
  await find({ r });
  expect(e.stage).toBe("covered");
  expect(p.writes).toBe(0);
  expect(p.searched).toBe(false);
});
it("plans only the deficit and keeps the cart unchanged through review", async () => {
  const { e, p, find, act } = await setup();
  await find({ r: 2 });
  expect(portions(e.proposal)).toBe(2);
  await act("edit");
  await act("cancel");
  expect(p.writes).toBe(0);
});
it("reconciles two approvals against the same original bill", async () => {
  const { e, p, act, find } = await setup();
  await find();
  expect(e.proposal[0]).toMatchObject({ cap: 4, quantity: 4 });
  expect(cost(e.proposal)).toBe(8000);
  expect(p.writes).toBe(0);
  await act("add");
  expect(e.cart.pay).toBe(42600);
  expect(e.room).toBe(5000);
  expect(cost(e.proposal)).toBe(4600);
  await act("add");
  expect(e.stage).toBe("verified");
  expect(e.cart.pay).toBe(47200);
  expect(e.room).toBe(400);
  expect(rs(e.delta / portions(e.ledger))).toBe("₹21.50");
  expect(e.baseline.pay).toBe(38600);
  expect(p.writes).toBe(2);
  await act("undo");
  expect(e.cart.pay).toBe(38600);
  expect(e.cart.items.length).toBe(5);
});
it("tight budget chooses 63, not 66", async () => {
  const { e, act, find } = await setup(1);
  await find();
  expect(portions(e.proposal)).toBe(3);
  expect(cost(e.proposal)).toBe(6300);
  await act("add");
  expect(e.cart.pay).toBe(44900);
  expect(e.room).toBe(2200);
});
it.each([
  [2, 47700, "blocked", "INCREASED"],
  [3, 44200, "verified", "DECREASED"],
] as const)("actual fee fixture %i", async (i, pay, s, status) => {
  const { e, act, find } = await setup(i);
  await find();
  await act("add");
  await act("add");
  expect(e.cart.pay).toBe(pay);
  expect(e.stage).toBe(s);
  expect(e.view().fee.status).toBe(status);
  expect(e.undoable).toBe(true);
  await act("undo");
  expect(e.cart.pay).toBe(38600);
});
it("doesn't assume fee neutrality", async () => {
  const { e } = await setup();
  const c = e.cart;
  for (const lines of [
    [{ label: "Other", value: 0 }],
    [
      { label: "Delivery fee", value: 100 },
      { label: "Handling fee", value: -100 },
    ],
    [{ label: "Discount", value: -500 }],
  ]) {
    expect(fees(c, { ...c, lines: c.lines.concat(lines) }).status).toBe(
      "UNKNOWN",
    );
  }
});
it("counts room and current cart separately, protects overlapping original", async () => {
  const { e, p, act, find } = await setup(6);
  await find();
  expect(e.proposal[0].quantity).toBe(2);
  await act("add");
  expect(qty(p.rows, catalogue[0])).toBe(3);
  await act("undo");
  expect(qty(p.rows, catalogue[0])).toBe(1);
  await find({ countCart: 1 });
  expect(portions(e.proposal)).toBe(3);
});
it.each([
  [4, 0],
  [10, 1],
  [11, 1],
])("rejects stale edits %i", async (i, writes) => {
  const { e, p, act, find } = await setup(i);
  await find();
  await act("add");
  if (i !== 4) await act(i === 11 ? "undo" : "add");
  expect(e.stage).toBe("blocked");
  expect(p.writes).toBe(writes);
  if (i === 11) expect(e.undoable).toBe(false);
});
it("requires fresh approval then undoes around unrelated changes", async () => {
  const { e, p, act, find } = await setup();
  await find();
  await act("add");
  p.rows[1].quantity++;
  await act("undo");
  expect(p.writes).toBe(1);
  expect(e.undoable).toBe(true);
  await act("undo");
  expect(p.rows[1].quantity).toBe(2);
  expect(e.cart.pay).toBe(47500);
});
it("stops a write if an existing item changes pack size without changing price", async () => {
  const { e, p, act, find } = await setup();
  await find();
  p.rows[0].size = "120 ml";
  await act("add");
  expect(e.stage).toBe("blocked");
  expect(e.message).toContain("product details changed");
  expect(p.writes).toBe(0);
});
it("does not undo a changed product with the same identifiers and price", async () => {
  const { e, p, act, find } = await setup();
  await find();
  await act("add");
  p.rows[5].name = "Different snack";
  await act("undo");
  expect(e.stage).toBe("blocked");
  expect(e.undoable).toBe(false);
  expect(p.writes).toBe(1);
});
it("blocks an unexpected product substitution during the approved write", async () => {
  const { e, p, act, find } = await setup();
  await find();
  const update = p.update.bind(p);
  p.update = async (address, items) => {
    const result = await update(address, items);
    p.rows[5].size = "20 g";
    return result;
  };
  await act("add");
  expect(e.stage).toBe("uncertain");
  expect(e.ledger).toHaveLength(0);
  expect(p.writes).toBe(1);
});
it("isolates sessions, serializes requests and rejects reuse", async () => {
  const { e, p, find } = await setup();
  await find();
  const s = new Session(e),
    other = await createSession();
  const a = { action: "add", version: s.version };
  const run = () => s.run(a, async () => "");
  const pending = run();
  await expect(run()).rejects.toThrow();
  await expect(
    s.run({ version: s.version, action: "reset" }, async () => ""),
  ).rejects.toThrow();
  await pending;
  await expect(run()).rejects.toThrow();
  expect(p.writes).toBe(1);
  expect(other.s.engine.cart.pay).toBe(38600);
  expect(other.s.engine.log.length).toBe(1);
  expect(other.s.version).not.toBe(s.version);
  other.s.expiry = 0;
  sweep();
  expect(sessions.has(other.id)).toBe(false);
  expect(actions.safeParse({ ...a, items: [] }).success).toBe(false);
});
it.each(["committed", "ambiguous", "declined"])(
  "handles %s without retry",
  async (how) => {
    const { e, p, act, find } = await setup();
    await find({ n: 1 });
    const original = p.update.bind(p);
    const spy = vi.spyOn(p, "update").mockImplementation(async (a, b) => {
      if (how === "committed") await original(a, b);
      throw how === "declined" ? new Refused() : Error();
    });
    await act("add");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(e.stage).toBe(
      how === "committed"
        ? "verified"
        : how === "declined"
          ? "review"
          : "uncertain",
    );
  },
);
it.each(["empty", "address", "warning", "unavailable", "price", "bill"])(
  "stops %s before writes",
  async (type) => {
    const { e, p, act, find } = await setup();
    await find();
    const c: Cart = await p.cart();
    if (type === "empty") c.items = [];
    if (type === "address") c.address = "different";
    if (type === "warning") c.warning = "Resolve";
    if (type === "unavailable") c.items[0].available = false;
    if (type === "price") c.items[0].price++;
    if (type === "bill") c.pay++;
    vi.spyOn(p, "cart").mockResolvedValue(c);
    await act("add");
    expect(e.stage).toBe("blocked");
    expect(p.writes).toBe(0);
  },
);
it("checks strict money, plans and adjustments", () => {
  expect(["₹386", "₹386.50", "INR 1,240.05", "1,20,234.5"].map(money)).toEqual([
    38600, 38650, 124005, 12023450,
  ]);
  expect(signed("-₹2.30")).toBe(-230);
  expect(signed("Free", true)).toBe(0);
  for (const v of [
    "1,2",
    "0,000",
    "₹INR 8",
    "USD 1",
    "4.000",
    "-₹9",
    "2.",
    "NaN",
    "999999999999999999",
    "Free",
  ])
    expect(() => money(v)).toThrow();
  for (const a of [
    { r: -1 },
    { r: 100 },
    { n: 1.2 },
    { n: 15 },
    { n: 0 },
    { budget: 500001 },
    { budget: -1 },
  ])
    expect(input.safeParse({ ...defaults, ...a }).success).toBe(false);
});
it.each([0, 1900])("no affordable plan at %i", async (budget) => {
  const { e, p, find } = await setup();
  await find({ budget });
  expect(e.stage).toBe("none");
  expect(p.writes).toBe(0);
});
it("isolates negative examples", async () => {
  const { e, p, find } = await setup(8);
  await find();
  expect(e.excluded.length).toBe(3);
  expect(e.stage).toBe("none");
  expect(p.writes).toBe(0);
});
it("out of stock produces a new review with zero confirmed packs", async () => {
  const { e, p, act, find } = await setup();
  p.f = { finalCap: 0 };
  await find({ n: 2 });
  await act("add");
  expect(e.ledger).toHaveLength(0);
  expect(e.cart.pay).toBe(38600);
  expect(e.proposal[0].flavour).toBe("Masala");
  expect(p.writes).toBe(1);
});
it("edits invalidate a proposal", async () => {
  const { e, p, find } = await setup();
  await find();
  await e.act({ action: "quantity", version: "", index: 0, step: 1 });
  expect(e.proposal).toHaveLength(0);
  expect(e.stage).toBe("idle");
  expect(e.cart.pay).toBe(48500);
  expect(p.writes).toBe(0);
});
it("live sessions use isolated providers and require explicit acknowledgement", async () => {
  const one = new SimulatedReplayMCPProvider(),
    two = new SimulatedReplayMCPProvider();
  one.live = true;
  two.live = true;
  const e = await new Engine(one).init(),
    f = await new Engine(two).init();
  await e.act({ action: "address", index: 0, version: "" });
  expect(e.address).toBe("gate");
  expect(f.address).toBe("");
  e.stage = "review";
  e.proposal = [{ ...catalogue[0], quantity: 1 }];
  await expect(e.act({ action: "add", version: "" })).rejects.toThrow();
  expect(one.writes + two.writes).toBe(0);
});
it("keeps partial on decline", async () => {
  const { e, p, act, find } = await setup();
  await find();
  await act("add");
  await act("keep");
  expect(e.need).toBe(2);
  expect(e.delta).toBe(4000);
  expect(p.writes).toBe(1);
  expect(qty(e.cart.items, catalogue[1])).toBe(0);
});

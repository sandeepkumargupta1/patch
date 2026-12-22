import {
  cost,
  kind,
  defaults,
  empty,
  fees,
  key,
  missing,
  portions,
  qty,
  rs,
  validBill,
  type Action,
  type Cart,
  type Pick,
  type Plan,
  type Row,
} from "./model";
import {
  type IMCPProvider,
  type Sample,
  RateLimit,
  Refused,
  type Change,
} from "./providers";
import { solve, exclusion } from "./solver";
import { SimulatedReplayMCPProvider } from "./replay";

const transitions = {
  idle: ["skip", "start", "quantity"],
  skipped: ["start", "quantity"],
  planning: ["find", "cancel", "quantity"],
  review: ["edit", "add", "cancel", "quantity"],
  partial: ["keep", "undo", "add", "quantity"],
  verified: ["undo", "quantity"],
  adjusted: ["undo", "quantity"],
  covered: ["edit", "cancel", "quantity"],
  none: ["edit", "cancel", "quantity"],
  blocked: ["undo", "refresh"],
  uncertain: [],
  location: ["address"],
};
type Stage = keyof typeof transitions;
const change = (a: Cart, b: Cart) => {
  if (b.warning) return b.warning;
  if (a.address !== b.address || a.id !== b.id)
    return "The address or cart changed.";
  for (const x of [...a.items, ...b.items]) {
    const before = qty(a.items, x),
      after = qty(b.items, x);
    if (before !== after)
      return x.name + " changed from " + before + " to " + after + ".";
    const y = b.items.find((y) => key(y) === key(x))!;
    if (x.price !== y.price) return x.name + " changed in price.";
    if (x.size !== y.size || x.name !== y.name)
      return x.name + " product details changed.";
    if (x.cap !== y.cap || !y.available)
      return x.name + " availability changed.";
  }
  if (a.pay !== b.pay || JSON.stringify(a.lines) !== JSON.stringify(b.lines))
    return "Bill details changed.";
  return "";
};
const valid = (c: Cart, address: string) =>
  c.warning ||
  (!c.items.length
    ? "Prepare a non-empty cart first."
    : c.address !== address || !address
      ? "Select the address used in your cart."
      : c.items.some((x) => !x.available || x.quantity > (x.cap ?? Infinity))
        ? "An item is unavailable."
        : !validBill(c)
          ? "The bill could not be verified."
          : "");
const product = (x: Row) => ({
  name: x.name,
  size: x.size,
  price: x.price,
  image: x.image,
  quantity: x.quantity,
  cap: x.cap,
});
const display = (x: Pick) => ({
  ...product(x),
  portions: x.portions,
  flavour: x.flavour,
  diet: x.diet,
  category: x.category,
});
function readFailure(error: unknown) {
  if (error instanceof RateLimit) return error.message;
  if (error instanceof Refused) return "Request declined by Instamart";
  if (error instanceof Error && error.message === "Unverified cart")
    return "Cart received · Couldn’t reconcile the bill";
  if (error instanceof Error && error.name === "ZodError")
    return "Unexpected response format";
  return "Read failed · Retry or reconnect";
}
export class Engine {
  stage: Stage = "idle";
  plan: Plan = { ...defaults };
  baseline = empty;
  expected = empty;
  cart = empty;
  ledger: Pick[] = [];
  proposal: Pick[] = [];
  excluded: string[] = [];
  log: string[] = [];
  writes = 0;
  previous = 0;
  addresses: string[] = [];
  checks?: {
    cart: string;
    searches: (Sample | { query: string; error: string })[];
  };
  async verify(index: number) {
    if (
      !this.provider.live ||
      !this.provider.sample ||
      this.provider.writable ||
      !this.addresses[index] ||
      this.ledger.length ||
      this.unsafe
    )
      throw Error();
    this.address = this.addresses[index];
    this.cart = this.expected = this.baseline = empty;
    this.proposal = [];
    this.excluded = [];
    this.stage = "location";
    const checks: NonNullable<Engine["checks"]> = {
      cart: "Pending",
      searches: [],
    };
    this.checks = checks;
    try {
      await this.refresh();
      checks.cart = this.cart.items.length
        ? "Read · " +
          this.cart.items.length +
          " product lines" +
          (this.message ? " · " + this.message : " · Bill verified")
        : "Read · No active cart";
    } catch (e) {
      checks.cart = readFailure(e);
      this.block(
        "Couldn’t verify this cart. Check your saved location and retry.",
      );
    }
    for (const query of ["Roasted chana", "Makhana"] as const) {
      try {
        checks.searches.push(await this.provider.sample(this.address, query));
      } catch (e) {
        checks.searches.push({ query, error: readFailure(e) });
      }
    }
  }
  address = "";
  message = "";
  unsafe = false;
  exhausted = new Set<string>();
  constructor(
    public provider: IMCPProvider,
    public scenario = 0,
  ) {
    if (provider.live) provider.onCall = (event) => this.trace(event);
    if (!provider.live && provider instanceof SimulatedReplayMCPProvider) {
      this.plan = provider.plan();
      this.address = "gate";
    }
  }
  trace(text: string) {
    this.log.push(text);
    if (this.log.length > 100) this.log.shift();
  }
  async call<T>(name: string, fn: () => Promise<T>) {
    const t = performance.now();
    try {
      return await fn();
    } finally {
      if (!this.provider.live)
        this.trace(name + " · " + Math.round(performance.now() - t) + " ms");
    }
  }
  async init() {
    if (this.provider.live) {
      this.stage = "location";
      this.addresses = await this.call("get_addresses", () =>
        this.provider.addresses(),
      );
      if (!this.addresses.length)
        this.message = "Add an address in Instamart first.";
    } else await this.refresh();
    return this;
  }
  read() {
    return this.call("get_cart", () => this.provider.cart());
  }
  async refresh() {
    if (this.ledger.length || this.unsafe) throw Error();
    const c = await this.read();
    this.baseline = this.expected = this.cart = c;
    this.message = valid(c, this.address);
    this.stage = this.message ? "blocked" : "idle";
    this.proposal = [];
    this.exhausted.clear();
    this.excluded = [];
  }
  get delta() {
    return this.cart.pay - this.baseline.pay;
  }
  get room() {
    return Math.min(
      this.plan.budget - this.delta,
      this.plan.budget - cost(this.ledger),
    );
  }
  get need() {
    return missing(this.plan) - portions(this.ledger);
  }
  get undoable() {
    if (
      !this.ledger.length ||
      this.unsafe ||
      this.stage === "uncertain" ||
      valid(this.cart, this.address) ||
      this.cart.id !== this.expected.id
    )
      return false;
    return (
      this.ledger.every((x) => {
        const row = this.cart.items.find((y) => key(y) === key(x));
        return (
          row?.quantity === qty(this.expected.items, x) &&
          row.price === x.price &&
          row.name === x.name &&
          row.size === x.size
        );
      }) && this.cart.items.some((x) => x.quantity > qty(this.ledger, x))
    );
  }
  block(message: string, uncertain = false) {
    this.message = message;
    this.proposal = [];
    this.stage = uncertain ? "uncertain" : "blocked";
    if (uncertain) this.unsafe = true;
  }
  async candidates() {
    return this.call("search_products", () =>
      this.provider.search(this.address, this.plan.categories),
    );
  }
  async find() {
    this.proposal = [];
    this.message = "";
    if (!this.need) {
      this.stage = this.ledger.length ? "verified" : "covered";
      return;
    }
    const { items, excluded } = await this.candidates();
    const start = performance.now();
    const remaining = items.filter((x) => !this.exhausted.has(key(x)));
    const result = solve(
      remaining,
      this.cart.items,
      this.ledger,
      this.plan,
      this.need,
      this.room,
      this.provider.live,
    );
    this.trace(
      "Local calculation · " +
        portions(result.picks) +
        " portions · " +
        Math.round(performance.now() - start) +
        " ms",
    );
    this.proposal = result.picks;
    this.excluded = [...excluded, ...result.rejected];
    this.stage = this.ledger.length
      ? "partial"
      : this.proposal.length
        ? "review"
        : "none";
    if (!this.proposal.length)
      this.message =
        this.room <= 0
          ? "Nothing to add within the limit."
          : !remaining.some(
                (x) =>
                  !exclusion(x, this.plan, this.provider.live) &&
                  qty(this.cart.items, x) < (x.cap ?? Infinity),
              )
            ? this.ledger.length
              ? "No available replacement matches your preferences."
              : "No verified match for these preferences."
            : "No available packs fit this budget.";
  }
  async act(a: Action) {
    const action = a.action;
    if (action === "verify") return this.verify(a.index ?? -1);
    if (
      !(transitions[this.stage] as readonly string[]).includes(action) &&
      !(
        action === "address" &&
        this.provider.live &&
        !this.ledger.length &&
        !this.unsafe
      )
    )
      throw Error("Invalid transition");
    if (action === "address") {
      const selected = this.addresses[a.index ?? -1];
      if (!this.provider.live || !selected) throw Error();
      this.checks = undefined;
      this.address = selected;
      this.stage = "location";
      this.proposal = [];
      this.baseline = this.expected = this.cart = empty;
      return this.refresh();
    }
    if (action === "refresh") return this.refresh();
    if (action === "quantity") {
      if (
        this.provider.live ||
        !(this.provider instanceof SimulatedReplayMCPProvider) ||
        a.index === undefined ||
        !a.step
      )
        throw Error();
      const skipped = this.stage === "skipped";
      if (this.ledger.length) {
        const row = this.cart.items[a.index];
        if (
          !row ||
          qty(this.ledger, row) ||
          (this.cart.items.length === this.ledger.length + 1 &&
            row.quantity === 1 &&
            a.step < 0)
        )
          throw Error();
        this.provider.edit(a.index, a.step);
        this.cart = this.expected = await this.read();
        this.proposal = [];
        this.stage = "adjusted";
        this.message = "Essentials changed. Check your updated bill.";
        return;
      }
      this.provider.edit(a.index, a.step);
      await this.refresh();
      this.plan = { ...this.plan, countCart: 0 };
      if (skipped && !this.message) this.stage = "skipped";
      return;
    }
    if (action === "add" || action === "undo") {
      if (
        !this.provider.writable ||
        (this.provider.live && !a.ack) ||
        (action === "undo" ? !this.undoable : !this.proposal.length)
      )
        throw Error();
      return this.write(action === "undo");
    }
    this.proposal = [];
    this.message = "";
    if (action === "find") {
      if (!a.plan || a.plan.countCart > this.countable) throw Error();
      this.plan = a.plan;
      return this.find();
    }
    this.stage =
      action === "start" || action === "edit"
        ? "planning"
        : action === "keep"
          ? "verified"
          : action === "skip"
            ? "skipped"
            : "idle";
  }
  get countable() {
    return this.baseline.items.reduce(
      (n, x) => n + ("portions" in x ? x.quantity * Number(x.portions) : 0),
      0,
    );
  }
  async write(undo: boolean) {
    if (!undo) {
      const { items } = await this.candidates();
      for (const x of this.proposal) {
        const matches = items.filter((y) => key(y) === key(x));
        const original = this.expected.items.find((y) => key(y) === key(x));
        if (
          (original && original.price !== x.price) ||
          !matches.length ||
          matches.some(
            (y) =>
              JSON.stringify({ ...y, quantity: x.quantity }) !==
                JSON.stringify(x) ||
              qty(this.expected.items, x) + x.quantity > (y.cap ?? Infinity),
          )
        )
          return this.block(x.name + " changed. Review your cart.");
      }
    }
    this.provider.beforeApproval?.();
    const before = await this.read();
    this.cart = before;
    const diff = valid(before, this.address) || change(this.expected, before);
    if (diff) {
      this.trace("Preflight stopped · cart changed");
      if (
        this.ledger.some(
          (x) => qty(before.items, x) !== qty(this.expected.items, x),
        )
      )
        this.unsafe = true;
      if (this.undoable) this.expected = before;
      return this.block(diff + " No new changes made. Review your cart.");
    }
    const desired = before.items
      .map((x) => ({
        ...x,
        quantity:
          x.quantity + (undo ? -qty(this.ledger, x) : qty(this.proposal, x)),
      }))
      .filter((x) => x.quantity > 0);
    if (!undo)
      desired.push(...this.proposal.filter((x) => !qty(before.items, x)));
    if (!desired.length) throw Error();
    const items = desired.map(({ spinId, skuId, quantity }) => ({
      spinId,
      skuId,
      quantity,
    }));
    let result: Change | undefined,
      failed = false;
    this.writes++;
    try {
      result = await this.call("update_cart", () =>
        this.provider.update(this.address, items),
      );
      if (result.reducedQuantityItems?.length)
        this.trace(
          "Quantity reduced · " +
            result.reducedQuantityItems
              .map((x) => x.requestedQuantity + " → " + x.cappedQuantity)
              .join(", "),
        );
      if (result.removedOutOfStockItems?.length)
        this.trace("Unavailable items removed");
    } catch (e) {
      failed = e instanceof Refused || e instanceof RateLimit;
      this.trace(
        failed ? "Request refused" : "Write uncertain · checking cart",
      );
    }
    let after: Cart;
    try {
      this.cart = after = await this.read();
    } catch {
      return this.block(
        "Couldn’t confirm the change. Last known bill shown. Review your cart manually.",
        true,
      );
    }
    if (!result && !change(before, after)) {
      if (failed) {
        this.message =
          "Update declined. Review the choices before trying again.";
        return;
      }
      return this.block(
        "Update uncertain. Check your cart manually before making changes.",
        true,
      );
    }
    const conflict = () =>
      this.block(
        "The cart changed unexpectedly. Review items and charges manually.",
        true,
      );
    if (valid(after, this.address) || before.id !== after.id || result?.warning)
      return conflict();
    const requested = portions(this.proposal);
    const accepted: Pick[] = [];
    for (const x of [...before.items, ...after.items, ...desired]) {
      const old = qty(before.items, x),
        actual = qty(after.items, x),
        target = qty(desired, x);
      const ref = desired.find((y) => key(y) === key(x));
      const actualRow = after.items.find((y) => key(y) === key(x));
      if (
        (undo ? actual !== target : actual < old || actual > target) ||
        (actual &&
          (ref?.price !== actualRow?.price ||
            ref?.size !== actualRow?.size ||
            ref?.name !== actualRow?.name))
      )
        return conflict();
    }
    if (!undo)
      for (const x of this.proposal) {
        const quantity = qty(after.items, x) - qty(before.items, x);
        if (quantity < x.quantity) {
          if (
            !result ||
            (!result.reducedQuantityItems?.some(
              (r) =>
                r.spinId === x.spinId &&
                r.cappedQuantity === qty(after.items, x) &&
                r.requestedQuantity === qty(desired, x),
            ) &&
              !result.removedOutOfStockItems?.some(
                (r) => key(r) === key(x) && !qty(after.items, x),
              ))
          )
            return conflict();
          this.exhausted.add(key(x));
        }
        if (quantity > 0) accepted.push({ ...x, quantity });
      }
    this.expected = after;
    this.trace(
      "Original quantities retained · " + rs(this.delta) + " payable change",
    );
    if (undo) {
      this.ledger = [];
      this.proposal = [];
      this.exhausted.clear();
      this.stage = "idle";
      this.message =
        "Patch additions removed." +
        (this.delta ? " Current bill differs by " + rs(this.delta) + "." : "");
      this.expected = this.baseline = after;
      return;
    }
    for (const x of accepted) {
      const old = this.ledger.find((y) => key(y) === key(x));
      if (old) old.quantity += x.quantity;
      else this.ledger.push(x);
    }
    this.proposal = [];
    this.message = "";
    const fee = fees(this.baseline, after);
    if (this.delta > this.plan.budget)
      return this.block(
        "Cart already changed. " +
          rs(this.delta - this.plan.budget) +
          " over budget.",
      );
    const sensitive = (cart: Cart) =>
      JSON.stringify(
        cart.lines.filter((x) =>
          ["unknown", "tax", "discount"].includes(kind(x.label)),
        ),
      );
    if (
      sensitive(this.baseline) !== sensitive(after) ||
      this.delta !== cost(this.ledger) + fee.delta ||
      (fee.status === "UNKNOWN" && this.delta !== cost(this.ledger))
    )
      return this.block("Charges changed. Review the updated bill.");
    if (portions(accepted) < requested) {
      this.stage = this.ledger.length ? "partial" : "none";
      await this.find();
      if (!this.ledger.length)
        this.message = "Those packs are out of stock. " + this.message;
    } else this.stage = "verified";
  }
  view() {
    const c = this.cart,
      live = this.provider.live;
    const original = this.baseline.items;
    return {
      live,
      writable: this.provider.writable,
      stage: this.stage,
      plan: this.plan,
      scenario: this.scenario,
      previous: this.previous,
      countable: this.countable,
      undoable: this.undoable,
      message: this.message,
      unsafe: this.unsafe,
      checks: this.checks,
      locations: this.addresses.map(
        (_, i) => this.provider.labels?.[i] ?? "Address •• " + (i + 1),
      ),
      location: live
        ? this.address
          ? (this.provider.labels?.[this.addresses.indexOf(this.address)] ??
            "Address •• " + (1 + this.addresses.indexOf(this.address)))
          : "Choose address"
        : "Hostel Gate A",
      items: c.items.map((x, i) => ({
        ...product(x),
        index: i,
        added: qty(this.ledger, x),
        protected:
          !!this.ledger.length &&
          c.items.filter((y) => !qty(this.ledger, y)).length === 1,
      })),
      lines: c.lines,
      pay: c.pay,
      delta: this.delta,
      room: this.room,
      need: this.need,
      fee: fees(this.baseline, c),
      proposal: this.proposal.map(display),
      capped: this.ledger
        .filter((x) => this.exhausted.has(key(x)))
        .map(display),
      ledger: this.ledger.map(display),
      log: this.log,
      writes: this.writes,
      excluded: this.excluded,
      comparison: [
        ...original,
        ...c.items.filter((x) => !qty(original, x)),
      ].map((x, i) => {
        const a = qty(original, x),
          b = qty(c.items, x);
        return (
          (live ? "Row " + (i + 1) : x.name) +
          " · " +
          a +
          " → " +
          b +
          " · " +
          (b !== a + qty(this.ledger, x)
            ? "conflict"
            : a === b
              ? "unchanged"
              : "original quantity retained plus Patch")
        );
      }),
    };
  }
}
export type View = ReturnType<Engine["view"]> & {
  version: string;
  hosted?: boolean;
};

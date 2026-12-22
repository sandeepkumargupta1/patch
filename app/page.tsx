"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ShoppingBag,
  ChevronDown,
  MapPin,
  Search,
  X,
  SlidersHorizontal,
  ChevronRight,
  ReceiptText,
  ArrowRight,
  Minus,
  Plus,
  Check,
  Undo2,
  Package,
  Info,
  ChevronUp,
  TriangleAlert,
  ShieldCheck,
  RefreshCw,
  Clock3,
  House,
  Leaf,
  MoonStar,
  CheckCircle2,
  ShoppingBasket,
} from "lucide-react";
import {
  team,
  allergens,
  diets,
  groups,
  scenarios,
  money,
  rs,
  plus,
  missing,
  sum,
  cost,
  type Action,
  type Plan,
} from "../lib/model";
import type { View } from "../lib/engine";
type Do = (a: Action["action"], data?: Partial<Action>) => void;
type Pack = View["ledger"][number];
const count = (packs: Pack[]) => sum(packs, (x) => x.portions * x.quantity);
const units = (packs: { quantity: number }[]) => sum(packs, (x) => x.quantity);
const noun = (n: number, s: string) => n + " " + s + (n === 1 ? "" : "s");
function Art({ image, name }: { image: string; name: string }) {
  return image ? (
    <img className="product" src={image} alt={name} />
  ) : (
    <Package size={40} aria-label={name} />
  );
}
function Step({
  n,
  label,
  change,
  min,
  max,
}: {
  n: number;
  label: string;
  change: (d: 1 | -1) => void;
  min: number;
  max: number;
}) {
  return (
    <div className="step">
      <button
        aria-label={"Decrease " + label}
        disabled={n <= min}
        onClick={() => change(-1)}
      >
        <Minus />
      </button>
      <b>{n}</b>
      <button
        aria-label={"Increase " + label}
        disabled={n >= max}
        onClick={() => change(1)}
      >
        <Plus />
      </button>
    </div>
  );
}
function Badge() {
  return (
    <div className="badge">
      <MoonStar size={19} strokeWidth={2.7} />
      Swiggy Patch
    </div>
  );
}
function Offer({ act }: { act: Do }) {
  return (
    <section className="offer">
      <div className="art">
        <svg viewBox="0 0 300 170" aria-hidden="true">
          <g fill="#ffa339">
            <path
              id="star"
              d="M22 20Q23 31 32 32Q23 33 22 44Q21 33 12 32Q21 31 22 20"
            />
            <use href="#star" transform="translate(235 -16) scale(.75)" />
            <use href="#star" transform="translate(-2 108) scale(.6)" />
          </g>
          <path
            d="M44 39l-9 -10M55 33l-3 -13M277 88l11 -8M278 96l12 2"
            stroke="#ff8940"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <img alt="" src="/snacks.webp" />
      </div>
      <Badge />
      <h2>Still hungry after mess?</h2>
      <p>Plan a few late-night snacks in this delivery.</p>
      <div className="actions">
        <button className="primary" onClick={() => act("start")}>
          Plan my snacks <ArrowRight />
        </button>
        <button className="text" onClick={() => act("skip")}>
          Skip
        </button>
      </div>
    </section>
  );
}
function Form({ v, act }: { v: View; act: Do }) {
  const [p, set] = useState(v.plan),
    [budget, setBudget] = useState(String(p.budget / 100));
  const patch = (a: Partial<Plan>) => set({ ...p, ...a });
  let amount = -1;
  try {
    amount = money(budget);
  } catch {}
  const invalid = amount < 0 || amount > 500000;
  const preferences = [
    p.diet,
    "Ready to eat",
    p.mild && "Nothing spicy",
    p.mix && "Mixed flavours",
    p.categories.length !== groups.length &&
      noun(p.categories.length, "snack type"),
    p.avoid.length && "Avoid " + p.avoid.join(", ").toLowerCase(),
  ]
    .filter(Boolean)
    .join(" · ");
  function checks<T extends string>(
    options: readonly T[],
    selected: T[],
    update: (v: T[]) => void,
  ) {
    return (
      <div className="options">
        {options.map((a) => (
          <label key={a}>
            <input
              type="checkbox"
              checked={selected.includes(a)}
              onChange={() =>
                update(
                  selected.includes(a)
                    ? selected.filter((b) => b !== a)
                    : [...selected, a],
                )
              }
            />
            {a}
          </label>
        ))}
      </div>
    );
  }
  return (
    <>
      <h2>
        {v.previous
          ? v.previous === 1
            ? "Do you still have the portion from last time?"
            : "How many of the " + noun(v.previous, "portion") + " are left?"
          : "Plan your snacks"}
      </h2>
      <p>One sealed portion counts as one evening.</p>
      <div className="fields">
        {(
          [
            ["n", "Evenings to plan", 1, 14],
            ["r", "Portions left in your room", 0, 99],
            ...(v.countable
              ? [
                  [
                    "countCart",
                    "Count from this cart",
                    0,
                    Math.min(14, v.countable),
                  ],
                ]
              : []),
          ] as ["n" | "r" | "countCart", string, number, number][]
        ).map(([k, label, min, max]) => (
          <div className="between" key={k}>
            {label}
            <Step
              label={label}
              n={p[k]}
              min={min}
              max={max}
              change={(d) => patch({ [k]: p[k] + d })}
            />
          </div>
        ))}
        <div className="between">
          <label htmlFor="limit">Maximum extra spend</label>
          <div className="presets">
            {[60, 90, 120].map((n) => (
              <button
                className="preset"
                aria-pressed={amount === n * 100}
                key={n}
                onClick={() => setBudget(String(n))}
              >
                {rs(n * 100)}
              </button>
            ))}
            <div className="budget">
              ₹
              <input
                id="limit"
                aria-invalid={invalid}
                aria-describedby={invalid ? "limit-error" : undefined}
                inputMode="decimal"
                value={budget}
                maxLength={12}
                onChange={(e) => setBudget(e.target.value)}
              />
            </div>
          </div>
        </div>
        {invalid && (
          <p role="alert" id="limit-error" className="error">
            Enter ₹0 to ₹5,000 with up to two decimals.
          </p>
        )}
        <details>
          <summary>
            <Leaf />
            <span>
              Food preferences<small>{preferences}</small>
            </span>
            <ChevronDown />
          </summary>
          <p>Ready to eat · No fridge or cooking needed</p>
          <label>
            Diet{" "}
            <select
              value={p.diet}
              onChange={(e) => patch({ diet: e.target.value as Plan["diet"] })}
            >
              {diets.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <h4>Approved snacks</h4>
          {checks(groups, p.categories, (categories) => patch({ categories }))}
          <h4>Exclude ingredients</h4>
          {checks(allergens, p.avoid, (avoid) => patch({ avoid }))}
          <div className="options">
            <label>
              <input
                type="checkbox"
                checked={p.mild}
                onChange={() => patch({ mild: !p.mild })}
              />
              Nothing spicy
            </label>
            <label>
              <input
                type="checkbox"
                checked={p.mix}
                onChange={() => patch({ mix: !p.mix })}
              />
              Mix flavours (may cost more)
            </label>
          </div>
        </details>
      </div>
      <p className="note" role="status">
        {missing(p)
          ? noun(missing(p), "more portion") + " needed"
          : "You’re covered for all " +
            noun(p.n, "evening") +
            ". Nothing to add."}
      </p>
      <div className="actions">
        <button
          className="primary"
          disabled={invalid}
          onClick={() => act("find", { plan: { ...p, budget: amount } })}
        >
          {missing(p) ? "Find snacks" : "Keep cart unchanged"} <ArrowRight />
        </button>
        <button className="text" onClick={() => act("cancel")}>
          Cancel
        </button>
      </div>
    </>
  );
}
function PackList({
  packs,
  label,
  confirmed = false,
}: {
  packs: Pack[];
  label: string;
  confirmed?: boolean;
}) {
  return (
    <>
      {packs.map((x, i) => (
        <div key={i} className={"pack" + (confirmed ? " accepted" : "")}>
          <Art {...x} />
          <div>
            <small>
              {confirmed && <CheckCircle2 />}
              {label}
            </small>
            <strong>
              {x.quantity} × {x.name}
            </strong>
            <p>
              {x.size} ·{" "}
              {x.portions === 1 ? "Single-serve" : noun(x.portions, "portion")}{" "}
              · {rs(x.price)} each
            </p>
          </div>
          <b>{rs(x.quantity * x.price)}</b>
        </div>
      ))}
    </>
  );
}
function Estimate({ v }: { v: View }) {
  const extra = cost(v.proposal);
  const combined = v.delta + extra;
  const limit = v.plan.budget;
  const percent = (amount: number) =>
    limit ? (100 * Math.max(0, amount)) / limit + "%" : "0%";
  return (
    <div className="estimate">
      <div className="between">
        <strong>
          {v.stage === "partial"
            ? plus(combined) + " combined estimate"
            : rs(Math.round(extra / count(v.proposal))) +
              " per planned evening"}
        </strong>
        <span>{rs(limit)} limit</span>
      </div>
      <div className="spend" aria-hidden="true">
        <span style={{ width: percent(v.delta) }} />
        <span style={{ width: percent(extra) }} />
      </div>
      <p className="between">
        <span>
          Estimated total <b>{rs(v.pay + extra)}</b>
        </span>
        <span>
          {combined === limit
            ? "At your limit"
            : rs(limit - combined) + " below the limit"}
        </span>
      </p>
    </div>
  );
}
function Approval({
  v,
  act,
  undo = false,
  children,
}: {
  v: View;
  act: Do;
  undo?: boolean;
  children: ReactNode;
}) {
  const [ack, set] = useState(false);
  if (!v.writable)
    return <p>Read only. Your Instamart cart will stay unchanged.</p>;
  return (
    <>
      {v.live && (
        <label>
          <input type="checkbox" checked={ack} onChange={() => set(!ack)} />
          This changes your real Instamart cart
        </label>
      )}
      <button
        disabled={v.live && !ack}
        className={undo ? "text" : "primary"}
        onClick={() => act(undo ? "undo" : "add", { ack })}
      >
        {children}
      </button>
    </>
  );
}
function Feature({
  v,
  act,
  packs,
  openLocation,
}: {
  v: View;
  act: Do;
  packs: () => void;
  openLocation: () => void;
}) {
  const {
    stage: s,
    plan: p,
    ledger: l,
    proposal: r,
    delta,
    need,
    room,
    fee,
  } = v;
  const partial = s === "partial",
    n = count(l),
    next = count(r),
    total = cost(r),
    want = missing(p),
    first = l[0],
    cap = v.capped.length === 1 ? v.capped[0] : undefined;
  const undo = v.undoable && (
    <Approval v={v} act={act} undo>
      <Undo2 />
      Undo additions
    </Approval>
  );
  if (s === "idle") return <Offer act={act} />;
  if (s === "skipped")
    return (
      <button className="reopen" onClick={() => act("start")}>
        <Badge />
        Plan snacks <ChevronRight />
      </button>
    );
  if (s === "location")
    return (
      <button className="primary" onClick={openLocation}>
        Select your address
      </button>
    );
  if (s === "adjusted")
    return (
      <section className="success">
        <Badge />
        <h2>{noun(n, "portion")} in your cart</h2>
        <p>
          {v.message} Snacks cost {rs(cost(l))} before fees.
        </p>
        <div className="actions">
          <button className="text" onClick={packs}>
            View packs <ChevronRight />
          </button>
          {undo}
        </div>
      </section>
    );
  if (s === "verified")
    return (
      <section className="success">
        <Badge />
        <h2>
          <CheckCircle2 />
          {n === want
            ? noun(n, "evening")
            : n + " of " + noun(want, "evening")}{" "}
          planned for {rs(delta)} extra.
        </h2>
        <p className="outcome">
          <span>{rs(Math.round(delta / n), true)} per evening</span>
          <span>
            {p.budget === delta
              ? "At your limit"
              : rs(p.budget - delta) + " under budget"}
          </span>
          {fee.status === "UNCHANGED" && (
            <span>
              <Check /> Fees unchanged
            </span>
          )}
        </p>
        {fee.status === "DECREASED" && (
          <p className="amber">
            Snacks {rs(cost(l))} · Fees fell by {rs(-fee.delta)}. Bill change{" "}
            {plus(delta)}.
          </p>
        )}
        {fee.status === "INCREASED" && (
          <p className="amber">Includes a {rs(fee.delta)} increase in fees.</p>
        )}
        <div className="actions">
          <button className="text" onClick={packs}>
            View packs <ChevronRight />
          </button>
          {undo}
        </div>
      </section>
    );
  if (!v.live && s === "blocked" && !v.items.length && !l.length && !v.unsafe)
    return (
      <section className="empty restore">
        <ShoppingBag />
        <h2>Your cart is empty</h2>
        <p>Start again with the five essentials in this simulated delivery.</p>
        <button className="primary" onClick={() => act("reset", { index: 0 })}>
          Restore essentials <Undo2 />
        </button>
      </section>
    );
  if (s === "blocked" || s === "uncertain")
    return (
      <section className="alert" role="alert">
        <h2>
          <TriangleAlert />
          Review your cart
        </h2>
        <p>{v.message}</p>
        {!!l.length && (
          <p>
            {plus(delta)} actual bill change
            {fee.status === "INCREASED" &&
              " including " + rs(fee.delta) + " in higher fees"}
            {" · "}
            {noun(n, "evening")} added
          </p>
        )}
        <div className="actions">
          {undo}
          {!l.length && !v.unsafe && (
            <button className="text" onClick={() => act("refresh")}>
              Refresh cart
            </button>
          )}
          <button
            className="text"
            onClick={
              v.live || !v.items.length || !l.length ? openLocation : packs
            }
          >
            {v.live || !v.items.length || !l.length
              ? "Review location"
              : "Review items"}
          </button>
        </div>
      </section>
    );
  return (
    <section className={"flow" + (partial ? " recovery" : "")}>
      <div className="between">
        <Badge />
        <button
          aria-label="Close planner"
          className="close"
          onClick={() => act(partial ? "keep" : "cancel")}
        >
          <X />
        </button>
      </div>
      {s === "planning" ? (
        <Form v={v} act={act} />
      ) : s === "covered" || s === "none" ? (
        <>
          <h2>
            {s === "covered"
              ? "You’re covered for all " +
                noun(p.n, "evening") +
                ". Nothing to add."
              : v.message}
          </h2>
          <p>Your cart is unchanged.</p>
          <div className="actions">
            <button className="primary" onClick={() => act("cancel")}>
              Back to cart
            </button>
            <button className="text" onClick={() => act("edit")}>
              Edit plan
            </button>
          </div>
        </>
      ) : (
        <>
          {partial ? (
            <>
              <h2>
                {cap
                  ? "Only " +
                    noun(cap.quantity, cap.flavour.toLowerCase() + " pack") +
                    (cap.quantity === 1 ? " was" : " were") +
                    " available."
                  : "Some packs were unavailable."}
              </h2>
              <p>
                {units(l)} already added · <b>{plus(delta)} actual</b> · Bill{" "}
                {rs(v.pay)}
              </p>
              <p>
                {noun(need, "evening")} left to plan · {rs(room)} left in your
                budget
              </p>
            </>
          ) : (
            <>
              <h2>
                {next === want
                  ? noun(next, "evening")
                  : next + " of " + noun(want, "evening")}{" "}
                · {plus(total)} estimated
              </h2>
              {next < want && (
                <p>
                  {noun(want - next, "evening")} still unplanned within this
                  limit.
                </p>
              )}
            </>
          )}
          <div className={partial ? "compare" : ""}>
            {partial && <PackList packs={l} label="In your cart" confirmed />}
            <PackList
              packs={r}
              label={partial ? "Suggested replacement" : "Suggested for you"}
            />
          </div>
          {v.message && <p>{v.message}</p>}
          {partial && next > 0 && next < need && (
            <p>
              These replacements cover {next} of the {need} remaining evenings.
            </p>
          )}
          {!!r.length && (
            <>
              <Estimate v={v} />
              <details>
                <summary>
                  <Leaf /> Why these packs qualify <ChevronDown />
                </summary>
                <p>
                  {p.mix
                    ? "Patch prioritised variety after covering as many evenings as possible."
                    : "This is the lowest-cost option for " +
                      noun(next, "evening") +
                      " among the matching packs."}{" "}
                  Each portion is sealed and ready to eat without cooking or
                  refrigeration.
                </p>
                <p>
                  {p.diet} · {[...new Set(r.map((x) => x.category))].join(", ")}
                  {p.mild && " · Nothing spicy"}
                  {!!p.avoid.length &&
                    " · Avoiding " + p.avoid.join(", ").toLowerCase()}
                  . Check the label before eating.
                </p>
              </details>
            </>
          )}
          <div className="actions">
            {!!r.length && (
              <Approval v={v} act={act}>
                Add{" "}
                {partial && r.length === 1
                  ? units(r) + " " + r[0].flavour.toLowerCase()
                  : noun(units(r), "pack")}{" "}
                · {rs(total)}
              </Approval>
            )}
            {partial ? (
              <>
                <button className="text" onClick={() => act("keep")}>
                  Keep {units(l)}{" "}
                  {l.length === 1 ? first.flavour.toLowerCase() : "packs"} ·{" "}
                  {rs(delta)} extra
                </button>
                {undo}
              </>
            ) : (
              <>
                <button className="text" onClick={() => act("edit")}>
                  Edit preferences
                </button>
                <button className="text" onClick={() => act("cancel")}>
                  Cancel
                </button>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
function Bill({ v, checkout }: { v: View; checkout: () => void }) {
  const estimate = cost(v.proposal);
  return (
    <div className="paper bill">
      <h2>
        <ReceiptText />
        Bill details
      </h2>
      {v.lines.map((x, i) => (
        <div key={i} className="between">
          {x.label}
          <span className={!x.value || x.value < 0 ? "green" : ""}>
            {rs(x.value)}
          </span>
        </div>
      ))}
      <div className="between pay">
        To pay<b>{v.live && !v.items.length ? "—" : rs(v.pay)}</b>
      </div>
      {!!v.ledger.length && v.stage !== "adjusted" && (
        <div
          className={
            "between " +
            (["blocked", "uncertain"].includes(v.stage) ? "error" : "green")
          }
        >
          {["blocked", "uncertain"].includes(v.stage)
            ? "Bill change"
            : "Patch · actual change"}
          <b>{plus(v.delta)}</b>
        </div>
      )}
      {!!estimate && (
        <div className="between estimate">
          Estimated extra<b>{plus(estimate)}</b>
        </div>
      )}
      <button
        className="checkout"
        disabled={
          !v.items.length || v.stage === "uncertain" || v.stage === "blocked"
        }
        onClick={checkout}
      >
        Proceed to checkout <ArrowRight />
      </button>
    </div>
  );
}
function Planner({
  v,
  act,
  children,
}: {
  v: View;
  act: Do;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    const small = window.matchMedia("(max-width:900px)");
    const fit = () => {
      if (small.matches) {
        if (!d.open) d.showModal();
        d.scrollTop = 0;
        d.querySelector("button")?.focus({ preventScroll: true });
      } else d.close();
    };
    fit();
    small.addEventListener("change", fit);
    return () => {
      small.removeEventListener("change", fit);
      d.close();
    };
  }, [v.stage]);
  return (
    <dialog
      className="planner"
      ref={dialog}
      aria-label="Swiggy Patch"
      onCancel={(e) => {
        e.preventDefault();
        act(v.stage === "partial" ? "keep" : "cancel");
      }}
    >
      <div className="sheetBill">
        <strong>To pay · {rs(v.pay)}</strong>
        {v.live ? (
          <span className="live">
            <img src="/instamart.jpg" alt="" width="24" height="24" />
            Powered by Instamart
          </span>
        ) : (
          <small>Simulated cart and stock cap</small>
        )}
      </div>
      {children}
    </dialog>
  );
}
function Drawer({
  title,
  children,
  close,
  busy,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    const trigger = document.activeElement as HTMLElement | null;
    d.showModal();
    return () => {
      d.close();
      trigger?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
    >
      <div>
        <div className="between">
          <h2>{title}</h2>
          <button
            disabled={busy}
            aria-label="Close"
            className="close"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <fieldset disabled={busy}>{children}</fieldset>
      </div>
    </dialog>
  );
}
function ReadCheck({ v, act, busy }: { v: View; act: Do; busy: boolean }) {
  if (v.hosted)
    return (
      <p>
        This demo uses a simulated cart. Live Instamart checks are available in
        the local app.
      </p>
    );
  if (!v.live)
    return (
      <>
        <p>
          Connect your Swiggy account to check your saved locations, current
          Instamart cart and snack catalogue. Sign in on Swiggy’s website.
        </p>
        <p className="green">Read only · Cart changes are disabled</p>
        {v.message && <p role="alert">{v.message}</p>}
        <button className="primary" onClick={() => act("connect")}>
          {busy ? "Connecting…" : "Sign in with Swiggy"} <ArrowRight />
        </button>
      </>
    );
  return (
    <div className="readcheck">
      <div className="live">
        <img src="/instamart.jpg" alt="" width="28" height="28" />
        Powered by Instamart
      </div>
      <p className="green">Signed in · Read only · {v.writes} cart writes</p>
      {v.locations.length ? (
        <>
          <h3>Choose a saved location</h3>
          <p>
            Check the current cart and search for roasted chana and makhana
            here. This won’t switch your delivery address.
          </p>
          {v.locations.map((x, index) => (
            <button
              key={x}
              className="text"
              onClick={() => act("verify", { index })}
            >
              <MapPin />
              {x}
              <ChevronRight />
            </button>
          ))}
        </>
      ) : (
        <p>{v.message || "No saved locations returned."}</p>
      )}
      {busy ? (
        <p role="status">Checking Instamart…</p>
      ) : (
        v.checks && (
          <>
            <hr />
            <h3>Cart</h3>
            <p>{v.checks.cart}</p>
            {v.checks.searches.map((result) => (
              <div key={result.query}>
                <h3>{result.query}</h3>
                {"error" in result ? (
                  <p className="error">{result.error}</p>
                ) : (
                  <>
                    <p>
                      {result.products} products · {result.variants} variants ·{" "}
                      {result.available} available
                    </p>
                    {result.examples.map((x, i) => (
                      <small key={i}>{x}</small>
                    ))}
                  </>
                )}
              </div>
            ))}
            <p>Search results haven’t been reviewed for Patch.</p>
          </>
        )
      )}
      <button className="text" onClick={() => act("exit")}>
        Disconnect and return to replay
      </button>
    </div>
  );
}
function Tools({ v, act, verify }: { v: View; act: Do; verify: () => void }) {
  const [ack, set] = useState(false);
  const locked = v.unsafe && !ack;
  return (
    <div className="tools">
      <h3>{v.live ? "Live connection" : "Controlled replay"}</h3>
      {v.unsafe && (
        <label>
          <input type="checkbox" checked={ack} onChange={() => set(!ack)} />I
          reviewed the cart manually
        </label>
      )}
      <fieldset disabled={locked}>
        {v.live ? (
          <>
            <button className="text" onClick={verify}>
              Check live reads <ChevronRight />
            </button>
            <button className="text" onClick={() => act("exit", { ack })}>
              Exit to replay
            </button>
          </>
        ) : (
          <>
            <label>
              Scenario
              <select
                value={v.scenario}
                onChange={(e) =>
                  act("reset", { index: Number(e.target.value), ack })
                }
              >
                {scenarios.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <div className="actions">
              <button className="text" onClick={() => act("reset", { ack })}>
                <RefreshCw />
                Reset replay
              </button>
              <button
                disabled={v.stage !== "verified"}
                className="text"
                onClick={() => act("visit")}
              >
                <Clock3 />
                Next visit
              </button>
            </div>
            {!v.hosted && (
              <details>
                <summary>Live Instamart</summary>
                <p>
                  Read only. Sign in on Swiggy to check saved locations, cart
                  and catalogue.
                </p>
                <button
                  className="text"
                  onClick={() => act("connect", { ack })}
                >
                  Sign in with Swiggy
                </button>
              </details>
            )}
          </>
        )}
      </fieldset>
      <hr />
      <h3>Visit trace</h3>
      <p>
        {v.writes} update_cart calls · {count(v.ledger)} portions confirmed
      </p>
      <p>
        Payable {plus(v.delta)} · Fees{" "}
        {v.fee.status === "UNKNOWN" ? "unverified" : plus(v.fee.delta)}
      </p>
      {v.fee.status === "DECREASED" && (
        <p className="amber">
          Fees fell. Commercial impact needs internal data.
        </p>
      )}
      <ol>
        {v.log.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ol>
      <details>
        <summary>Why some packs were excluded</summary>
        {v.excluded.length
          ? v.excluded.map((x, i) => <p key={i}>{x}</p>)
          : "No exclusions yet."}
      </details>
      <details>
        <summary>Original and current quantities</summary>
        {v.comparison.map((x, i) => (
          <p key={i}>{x}</p>
        ))}
      </details>
    </div>
  );
}
async function request(body: object) {
  const r = await fetch("/api/cart", {
    method: "POST",
    headers: { "content-type": "application/json", "x-patch": "1" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
export default function Page() {
  const [v, set] = useState<View>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [query, search] = useState(""),
    [sheet, show] = useState("");
  const active = useRef(false),
    feature = useRef<HTMLDivElement>(null),
    launch = useRef<HTMLElement | null>(null),
    boot = useRef(false);
  async function run(
    action: Action["action"] | "open" | "restart",
    data?: Partial<Action>,
  ) {
    if (active.current) return;
    active.current = true;
    wait(true);
    fail("");
    try {
      const r = await request({ action, version: v?.version, ...data });
      if (r.url) {
        location.assign(r.url);
        return;
      }
      set(r);
      const verifying =
        (action === "open" || action === "restart") &&
        location.hash === "#verify";
      if (verifying) history.replaceState(null, "", "/");
      show(
        verifying || action === "verify" || action === "connect"
          ? "Live Instamart check"
          : "",
      );
      if (action !== "quantity") search("");
      if (action !== "open" && action !== "quantity") {
        requestAnimationFrame(() => {
          if (["cancel", "keep", "skip"].includes(action))
            (feature.current?.querySelector("button") ?? launch.current)?.focus(
              { preventScroll: true },
            );
          else if (!document.querySelector("dialog[open]"))
            feature.current?.focus({ preventScroll: true });
          if (!document.querySelector("dialog[open]") && feature.current) {
            const bounds = feature.current.getBoundingClientRect();
            const controls = feature.current.querySelector(".flow .actions");
            if (
              bounds.top < 0 ||
              (controls &&
                controls.getBoundingClientRect().bottom > window.innerHeight)
            ) {
              feature.current.scrollIntoView({
                block:
                  bounds.height < window.innerHeight - 24 ? "nearest" : "start",
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                  .matches
                  ? "instant"
                  : "smooth",
              });
            }
          }
        });
      }
    } catch (e) {
      fail(
        e instanceof Error && e.message === "410"
          ? "Session expired. Review any live changes in Instamart before starting a new replay."
          : "Cart unavailable or changed in another tab. Refresh to check it before continuing.",
      );
    } finally {
      wait(false);
      active.current = false;
    }
  }
  useEffect(() => {
    if (!boot.current) {
      boot.current = true;
      void run("open");
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const act: Do = (a, b) => {
    if (a === "start") launch.current = document.activeElement as HTMLElement;
    void run(a, b);
  };
  if (error || !v)
    return (
      <div className="load">
        {error || "Opening your cart…"}
        {error && (
          <button
            className="primary"
            onClick={() =>
              run(error.startsWith("Session") ? "restart" : "open")
            }
          >
            {error.startsWith("Session") ? "Start new replay" : "Refresh"}
          </button>
        )}
      </div>
    );
  const n = units(v.items),
    results = v.items.filter((x) =>
      x.name.toLowerCase().includes(query.trim().toLowerCase()),
    );
  const planning = [
    "planning",
    "review",
    "partial",
    "covered",
    "none",
  ].includes(v.stage);
  function close() {
    show("");
  }
  const locationPanel = () => show("Delivery location"),
    checkout = () => show("Checkout");
  const tag = v.live ? (
    <span className="live">
      <img src="/instamart.jpg" alt="" width="28" height="28" />
      Powered by Instamart
    </span>
  ) : (
    <span className="sim">
      <Info />
      Simulated cart and stock cap
    </span>
  );
  const visit = !v.live && v.stage === "verified" && (
    <button className="text visit" disabled={busy} onClick={() => act("visit")}>
      Next visit <ChevronRight />
    </button>
  );
  return (
    <div
      onKeyDown={(e) => {
        if (
          e.key === "Escape" &&
          !sheet &&
          !busy &&
          !document.querySelector("dialog[open]")
        ) {
          if (query) search("");
          else if (planning) act(v.stage === "partial" ? "keep" : "cancel");
        }
      }}
    >
      <header>
        <div className="wrap head">
          <div className="brand">
            <span className="logo">
              <ShoppingBag />
            </span>
            <div>
              <strong>instamart</strong>
              <small>Prototype</small>
            </div>
          </div>
          <button className="place" onClick={locationPanel}>
            <MapPin />
            <span>
              <small>Deliver to</small>
              {v.location}
            </span>
            <ChevronDown />
          </button>
          <label className="search">
            <Search />
            <input
              placeholder="Search your cart"
              aria-label="Search your cart"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {query && <button onClick={() => search("")}>Clear</button>}
          </label>
          <button
            className="cart"
            onClick={() => {
              search("");
              window.scrollTo(0, 0);
            }}
          >
            <ShoppingBag />
            Cart · {n}
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="crumb">
          Instamart <ChevronRight /> Your cart
        </div>
        <div className="between title">
          <h1>
            Your cart <span>{noun(n, "item")}</span>
          </h1>
          <button
            className="demo"
            disabled={busy}
            onClick={() => show("Demo tools")}
          >
            <SlidersHorizontal />
            Demo tools
          </button>
        </div>
        {v.previous > 0 && (
          <p className="note">Simulated next visit · New cart</p>
        )}
        <fieldset disabled={busy} className="layout">
          <article className="paper">
            <h2 className="delivery">
              <span>
                <ShoppingBasket />
              </span>
              Items in this delivery
            </h2>
            <div ref={feature} tabIndex={-1} className="feature">
              {v.live && tag}
              {v.message &&
                [
                  "idle",
                  "planning",
                  "location",
                  "verified",
                  "skipped",
                ].includes(v.stage) && (
                  <p role="status" className="note">
                    {v.message}
                  </p>
                )}
              {planning ? (
                <Planner v={v} act={act}>
                  <Feature
                    v={v}
                    act={act}
                    packs={() => show("Patch packs")}
                    openLocation={locationPanel}
                  />
                </Planner>
              ) : (
                <Feature
                  v={v}
                  act={act}
                  packs={() => show("Patch packs")}
                  openLocation={locationPanel}
                />
              )}
            </div>
            {v.live && <p>Edit essentials in Instamart.</p>}
            <div className="rows">
              {!results.length && (!!v.items.length || v.live) && (
                <div className="empty">
                  {v.live && !v.items.length ? (
                    "No verified cart loaded."
                  ) : query ? (
                    <>
                      No matching items.{" "}
                      <button className="text" onClick={() => search("")}>
                        Clear search
                      </button>
                    </>
                  ) : (
                    "Your cart is empty."
                  )}
                </div>
              )}
              {[...results]
                .sort((a, b) => Number(!!b.added) - Number(!!a.added))
                .map((x) => (
                  <div
                    className={"item" + (x.added ? " confirmed" : "")}
                    key={x.index}
                  >
                    <Art {...x} />
                    <div>
                      <strong>{x.name}</strong>
                      <p>
                        {x.size}
                        {x.added > 0 && (
                          <span className="green">
                            {" "}
                            ·{" "}
                            {x.quantity > x.added
                              ? x.quantity -
                                x.added +
                                " original + " +
                                x.added +
                                " Patch"
                              : "Added by Patch"}
                          </span>
                        )}
                      </p>
                    </div>
                    {!v.live &&
                    !x.added &&
                    !v.unsafe &&
                    v.stage !== "blocked" ? (
                      <Step
                        n={x.quantity}
                        min={x.protected ? 1 : 0}
                        max={x.cap ?? 99}
                        label={x.name}
                        change={(step) =>
                          act("quantity", { index: x.index, step })
                        }
                      />
                    ) : (
                      <span>× {x.quantity}</span>
                    )}
                    <b>{rs(x.price * x.quantity)}</b>
                  </div>
                ))}
            </div>
          </article>
          <aside>
            <Bill v={v} checkout={checkout} />
            <button className="paper dest" onClick={locationPanel}>
              <span>
                <House />
              </span>
              <div>
                <small>Delivering to</small>
                <strong>{v.location}</strong>
              </div>
              <ChevronRight />
            </button>
            <div className="meta">
              {tag}
              {visit}
            </div>
          </aside>
        </fieldset>
        <footer>
          {team} <span>·</span> Food for Thought 2.0 · Student prototype
        </footer>
      </main>
      <div className="status" role="status">
        {busy
          ? "Checking cart…"
          : v.message ||
            {
              review: "Snack proposal ready",
              partial: "Availability changed. Review alternatives.",
              verified: "Snacks added",
              covered: "Nothing to add",
              planning: "Plan snacks",
              adjusted: "Cart updated",
              idle: "Cart",
              skipped: "Snacks skipped",
              location: "Choose address",
              blocked: "Review cart",
              uncertain: "Review changes manually",
              none: "No matching packs",
            }[v.stage] +
              " · To pay " +
              rs(v.pay)}
      </div>
      <div className="dock">
        <div className="dockInfo">
          {tag}
          {visit}
        </div>
        <div className="between">
          <strong>
            To pay · {v.live && !v.items.length ? "—" : rs(v.pay)}
          </strong>
          <button onClick={() => show("Bill details")}>
            View bill <ChevronUp />
          </button>
        </div>
      </div>
      {sheet && (
        <Drawer title={sheet} busy={busy} close={close}>
          {sheet === "Demo tools" ? (
            <Tools
              v={v}
              act={act}
              verify={() => show("Live Instamart check")}
            />
          ) : sheet === "Live Instamart check" ? (
            <ReadCheck v={v} act={act} busy={busy} />
          ) : sheet === "Checkout" ? (
            <>
              <ShieldCheck className="green" />
              <p>
                This prototype ends at the cart. No payment or order has been
                made.
              </p>
              <button className="primary" onClick={close}>
                Back to cart
              </button>
            </>
          ) : sheet === "Delivery location" ? (
            v.live ? (
              <>
                {tag}
                <p>Choose the saved address that matches your cart.</p>
                {v.locations.map((x, index) => (
                  <button
                    key={x}
                    disabled={!!v.ledger.length || v.unsafe}
                    className="text"
                    onClick={() => act("address", { index })}
                  >
                    {x}
                  </button>
                ))}
              </>
            ) : (
              <>
                <h3>
                  <Check /> Hostel Gate A
                </h3>
                <p>
                  This fictional hostel gate is for the demo. Delivery is
                  simulated.
                </p>
                {v.stage === "blocked" && (
                  <button
                    className="text"
                    onClick={() => act("reset", { index: 0 })}
                  >
                    Open eligible replay
                  </button>
                )}
              </>
            )
          ) : sheet === "Patch packs" ? (
            <PackList packs={v.ledger} label="Added by Patch" confirmed />
          ) : (
            <Bill v={v} checkout={checkout} />
          )}
        </Drawer>
      )}
    </div>
  );
}

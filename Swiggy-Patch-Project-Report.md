# Swiggy Patch — Project progress report

**Team Chrono** · Food for Thought 2.0 · Student prototype  
**Report date** 20 December 2026 · **Project deadline** 22 December 2026  
**Distribution** Private · Local web application only

[Open the cart](http://localhost:3000/) · [Open the read-only check](http://localhost:3000/#verify) · [Run instructions](README.md) · [MCP verification log](Instamart-MCP-Verification.md)

## 1. Executive summary

**The local shopping demo is ready. Live account verification is still open.** A student can plan snacks, review the price, approve an addition, recover from a stock reduction, see the amount actually added to the simulated bill and undo the change. The full walkthrough works without credentials or a presenter opening developer tools.

The default replay starts at **₹386**. The student approves four plain packs, but the simulated store supplies only two. After a second approval for two masala packs, the bill reaches **₹472**. The ₹86 increase covers four planned evenings at ₹21.50 each and leaves ₹4 of the student's ₹90 limit.

The backend reached Swiggy’s real hosted sign-in page. At the latest inspection, that page was still waiting for mobile verification. No authenticated customer cart, address or product response has been verified. **Real cart updates are disabled in code. No real order was placed.**

| Area | Current status | Evidence or remaining condition |
| --- | --- | --- |
| Responsive shopping cart | Ready for local demonstration | Six browser sizes, five captured states at each size |
| Planner and eligibility | Implemented and tested locally | Exact budget-constrained selection, exclusions, portion counts and optional variety |
| Stock recovery, fee checks and undo | Verified in replay | Separate approvals, cart reads after updates and preservation tests |
| Demo scenarios | 12 selectable cases | Ten requested cases plus two additional conflict cases |
| Local backend | Running at the time of this report | HTTP 200 from localhost, production build and startup passed |
| Automated checks | 46 unit tests and 14 browser tests passed | Screen-size checks ran in Chrome. Live provider responses in automated tests were mocked. |
| Live OAuth | Partially verified | Public discovery succeeded and Swiggy displayed its mobile sign-in form |
| Live account reads | Implemented, awaiting verification | Sign-in, token exchange, tool discovery, address selection, cart read and two searches still need an end-to-end result |
| Live recommendations | Blocked by missing evidence | No human-reviewed live products and no confirmed numeric search-price units |
| Real cart writes | Disabled by request | The provider permits only three read tools, including in development |
| Publication and other deliverables | Outside this phase | No deployment, public preview, business-case PDF, presentation or video |

### What can be demonstrated today

The cart, planner, recovery, bill, next visit and error handling can all be demonstrated privately. Use the words **simulated cart and stock cap** when presenting the walkthrough. The replay prices, inventory, delivery charges, gate and visit history are illustrative. They provide no evidence of real local availability, adoption or business impact.

## 2. Product and user experience

Patch addresses one recurring situation. A student who has already paid for mess dinner may want something to eat later. While placing an existing grocery order, the student can reserve a few individually sealed snacks for those evenings, account for supplies already available and set a maximum extra spend.

A planned evening means one approved portion. The interface makes no promise about nutrition, fullness or allergen safety. The student can skip the feature, select a zero budget or decline a replacement. There is no separate delivery, subscription or automatic reorder.

VIT Bhopal is the observation campus. Hostel Gate A is fictional. No delivery availability at VIT Bhopal has been established. A commercial pilot would require separate serviceability checks.

![Desktop replay showing five essentials, the Patch offer and the ₹386 bill](report-images/1440-cart.png)

### Shopping controls

| Shopper action | Implemented behaviour |
| --- | --- |
| Search the cart | Filters visible product names locally. The underlying quantities and bill stay intact. Clear or Cart restores the list. |
| Inspect delivery location | Replay explains the fictional gate. The live interface offers masked saved-location labels after authentication. |
| Change quantities | Replay recalculates the bill. An edit invalidates an unapproved plan. After an addition, editing other essentials replaces the old budget summary with an updated-cart message. |
| Skip Patch | Dismisses the offer without editing the cart and leaves an understated reopening control. |
| Plan snacks | Opens an inline panel on desktop or a full-width sheet on phones. The shopper can edit the inputs before requesting a plan. |
| Review choices | Shows pack image, size, count, sealed portions, unit cost, line cost and estimated bill. The payable amount stays at its current value until an update is confirmed. |
| Respond to a stock change | Shows confirmed packs and the proposed replacement separately. Add, keep and undo require distinct choices. |
| Check the result | Added products appear in the cart. View packs explains the additions. Undo removes attributable additions when safe. |
| Proceed to checkout | Opens a dismissible explanation. The application has no payment collection or order placement flow. |
| Start the next visit | Creates a separate simulated cart, resets its counters and asks about leftovers without assuming an earlier purchase. |

### Visual design and refinements

- Desktop uses a full-width white header, compact prototype identity, location control, search field, cart count, single cart surface and sticky bill panel. The warm Patch strip sits above the essentials.
- Below the desktop breakpoint, the layout collapses to one column. A bottom bar keeps the payable amount and bill access available. The planner sheet shows the current payable amount and the simulation label.
- Local Plus Jakarta Sans, consistent icons, green commerce controls, tabular figures and warm orange accents distinguish shopping controls from the Patch offer.
- The [local assets](public/) contain 15 individual WebP images and one composed snack banner. The five essential items have distinct artwork. Some flavour variants share a category image. These are generated illustrations of fictional packs. The [artwork record](artwork.md) preserves the prompts.
- The official square Instamart artwork is reserved for live attribution. Replay labels its simulated inventory. Live items use a generic fallback icon.
- Keyboard support includes focus indicators, Escape handling and dialog focus return. The interface includes status announcements and reduced-motion styling. A formal accessibility audit remains outside the current evidence.

| Weakness found during inspection | Change made | Follow-up evidence |
| --- | --- | --- |
| Recovery actions extended below the fold at 1366 × 768 | Put confirmed and proposed packs side by side on wider screens and tightened spacing on short laptops | [1366 × 768 recovery](report-images/1366-partial.png) |
| The mobile bill bar crowded the secondary actions | Moved planning into a full-width sheet with a separate payable header | [360 × 800 recovery](report-images/360-partial.png) |
| Escape did not restore focus to the location button | Restored focus to the opening control when the dialog closes | Focus regression test passed twice, then passed in the full suite |
| Some variety options lacked pack illustrations | Added local khakhra, soya, moong, corn, lemon chana and peanut artwork | Local assets and variety-flow test |

## 3. Default walkthrough and bill audit

### Starting basket

| Essential | Pack size | Units | Replay cost |
| --- | --- | ---: | ---: |
| Shampoo | 180 ml | 1 | ₹99 |
| Toothpaste | 150 g | 1 | ₹89 |
| Notebook | 160 pages | 1 | ₹59 |
| Laundry detergent | 500 g | 1 | ₹109 |
| Bath soap | 75 g | 1 | ₹24 |
| **Merchandise** | | **5** | **₹380** |
| Handling | | | ₹6 |
| Simulated delivery | | | ₹0 |
| **To pay** | | | **₹386** |

### Six-step demonstration

| Suggested time | Action | What the shopper should see |
| --- | --- | --- |
| 0–9 s | Open the default cart | Five essentials, ₹386 payable and the option to skip |
| 9–18 s | Select **Plan my snacks**, then **Find snacks** | Four evenings, no portions left, ₹90 limit and four portions needed |
| 18–29 s | Review four 45 g Plain Roasted Chana packs at ₹20 each | ₹80 estimated extra, ₹466 projected total and ₹10 below the limit. No update yet. |
| 29–48 s | Select **Add 4 packs · ₹80** | The simulated cap falls to two. Two plain packs cost ₹40. The bill reads ₹426 with two evenings and ₹50 left. |
| 48–63 s | Select **Add 2 masala · ₹46** | Two 45 g masala packs at ₹23 each complete the plan. Check ₹472 payable, View packs and Undo additions. |
| 63–75 s | Choose **Next visit** and enter the remaining supply | Two left yields a two-portion proposal. Four left yields no addition and zero cart updates for the visit. |

The timings are presentation guidance. The application waits for the shopper at every decision.

| State | Confirmed snack units | Merchandise | Fees | Current payable | Projected payable | Simulated updates so far |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Opening cart | 0 | ₹380 | ₹6 | ₹386 | — | 0 |
| Initial review | 0 | ₹380 | ₹6 | ₹386 | ₹466 | 0 |
| Partial result and replacement review | 2 | ₹420 | ₹6 | ₹426 | ₹472 | 1 |
| Replacement accepted | 4 | ₹466 | ₹6 | ₹472 | — | 2 |
| Optional undo with no outside edits | 0 | ₹380 | ₹6 | ₹386 | — | 3 |

**Final arithmetic.** The five essentials remain intact. Two plain packs cost ₹40 and two masala packs cost ₹46. The final cart has nine units across seven product lines. The increase is ₹472 − ₹386 = ₹86. The average is ₹86 ÷ 4 = ₹21.50. The remaining allowance is ₹90 − ₹86 = ₹4.

If the shopper keeps the partial result, the bill stays at ₹426 and only two evenings count as planned. Closing the recovery sheet never adds the proposed masala packs.

![Desktop comparison between confirmed plain packs and an unapproved masala replacement](report-images/1366-partial.png)

## 4. Planning rules and catalogue

### Inputs and constraints

| Input | Default | Rule |
| --- | --- | --- |
| Requested evenings | 4 | Integer from 1 to 14 |
| Portions left in the room | 0 | Integer from 0 to 99. More than the requested number is valid. |
| Existing cart portions to count | 0 | Shopper opt-in when a cart item has known portion data. An existing pack can be reserved for another purpose. |
| Maximum extra spend | ₹90 | ₹0 to ₹5,000, with up to two decimal places. Presets are ₹60, ₹90 and ₹120. |
| Diet | Vegetarian | Vegetarian, egg-inclusive, unrestricted or Jain. Jain requires separate compatibility evidence. |
| Preparation and storage | Ready to eat | Individually sealed, no cooking and no refrigeration |
| Approved categories | All seven selected | Chana, peanuts, makhana, khakhra, soya, moong and corn |
| Ingredient exclusions | None | Peanut, milk, wheat, soy, sesame, onion and garlic. Declared cross-contact is checked separately. |
| Spice and variety | Both switches off | Nothing spicy and Mix flavours are independent choices. |

The planner calculates **missing portions = max(0, requested evenings − room supply − agreed cart portions)**. If the result is zero, it stops before searching or updating. Confirmed Patch additions reduce the remaining need during recovery.

The [replay catalogue](lib/replay.ts) has 21 synthetic variants, with plain, masala and lemon flavours in seven categories. Single packs range from ₹20 to ₹32. Three separate negative examples exercise missing evidence, unsealed bulk packaging and refrigerated storage. The default scenario offers only the two chana variants so unrelated products cannot change its result.

### Selection method

The [solver](lib/solver.ts) uses bounded dynamic programming. It evaluates whole packs, rejects excess portions and keeps the best option for each coverage and variety combination. All monetary arithmetic uses integer paise. Display rounding applies only to the shopper-facing average.

1. Identify a variant using both `spinId` and `skuId`. Merge identical duplicates and reject conflicting metadata.
2. Remove options that fail source, evidence, dietary, storage, seal, ingredient, spice, availability or price checks.
3. Deduct current cart quantities from the total quantity cap. When a cap is missing, bound purchases by the outstanding need.
4. Maximise useful coverage within the budget. With variety off, minimise cost, then prefer familiarity if available and use a stable identifier for ties.
5. With variety on, prefer more distinct categories and then flavours at equal coverage before comparing cost. Include already confirmed packs in the diversity calculation.
6. Return an honest partial plan if full coverage is unaffordable. Never enlarge the spending limit automatically.

The solver supports verified multi-portion packs. The main replay uses single portions. Familiarity is neutral in the current app. No order-history service, model key or generative calculation is required.

## 5. Scenario coverage

Open **Demo tools** to choose a scenario, inspect the provider trace, review exclusions, compare original and current quantities, reset replay or begin a new visit. The trace separates local calculations from provider invocations. Only the replay provider changes simulated inventory.

| # | Scenario | Behaviour and evidence to look for |
| ---: | --- | --- |
| 1 | Default stock cap | Four plain packs initially qualify. The first update accepts two. Approving two masala packs brings the total to ₹472. |
| 2 | Tight budget | With an ₹85 limit and a known cap of two plain packs, the best fit is two plain and one masala. Three evenings cost ₹63, leaving ₹22. Total ₹449. |
| 3 | Fee hike | An extra ₹5 fee brings the increase to ₹91 and total to ₹477. The app explains the ₹1 overrun and offers undo. |
| 4 | Fee drop | ₹350 merchandise + ₹6 handling + ₹30 delivery starts at ₹386. After ₹86 of snacks, delivery falls to zero. The final total is ₹442 and the payable increase is ₹56. |
| 5 | Concurrent edit | A quantity changes between review and approval. The stale proposal causes zero updates. |
| 6 | Unserviceable address | Planning is blocked. The shopper can review the location and deliberately open an eligible replay. |
| 7 | Overlapping SKU | One original plain pack starts in the cart. The cap includes this unit. Additions share the product row, and undo preserves the original. |
| 8 | Already covered | Four remaining portions cover four evenings. There is no search or update. |
| 9 | No verified match | All three negative examples fail eligibility. The app explains that no verified match is available for the chosen preferences. |
| 10 | Variety | Opting into a mix changes the ranking. The default ₹90 budget can cover four categories at ₹89. An unrelated essentials edit survives undo. |
| 11 | Edit after partial | An external edit occurs before replacement approval. The second stale update is stopped, and the first accepted quantities remain visible. |
| 12 | Overlap conflict | An outside edit changes the quantity of an overlapping product. Automatic undo stops because ownership is ambiguous. |

The fee scenarios illustrate how the bill can move independently of snack prices. They do not establish delivery entitlements, platform revenue or margin.

## 6. Backend and cart integrity

### Request path

The browser sends a named action and a one-use version to the local cart endpoint. The server retrieves the session, validates the action, checks the current state and calls the selected provider. It returns a view of the cart, proposal, confirmed additions and bill. The browser cannot submit an arbitrary replacement cart or choose a raw live product identifier.

| Component | Responsibility | Implementation |
| --- | --- | --- |
| Shopper interface | Cart, planner, review, recovery, bill, verification view and demo drawer | [Page](app/page.tsx), [styles](app/style.css), [layout](app/layout.tsx) |
| Cart API | Same-origin JSON requests, cookie handling, input validation and no-store responses | [Cart route](app/api/cart/route.ts) |
| OAuth callback | Consume the pending login, exchange the code and return to verification | [Callback route](app/api/callback/route.ts) |
| Session repository | Isolate state, expire sessions and reject concurrent or stale actions | [Sessions](lib/session.ts) |
| Domain model | Plan schema, paise parsing, formatting, fee classification and scenario names | [Model](lib/model.ts) |
| Planner | Filter eligibility and choose the best feasible bundle | [Solver](lib/solver.ts) |
| State and reconciliation | Control transitions, validate cart changes and produce safe views | [Engine](lib/engine.ts) |
| Provider boundary | Common cart, search, address and update interfaces | [Provider contract](lib/providers.ts) |
| Replay provider | Synthetic catalogue, controlled stock changes, fees and outside edits | [Replay](lib/replay.ts) |
| Live provider | SDK tool discovery, allowlist, response validation and read-only checks | [Live adapter](lib/live.ts) |
| Authentication | OAuth discovery, client registration, PKCE and Streamable HTTP | [Authentication](lib/auth.ts) |

### How replay changes are checked

The engine tracks three separate records. The **baseline** captures the cart before Patch. The **expected cart** records the last verified state. The **additions ledger** holds only quantities attributable to Patch. A partial response changes the latter two while preserving the starting bill for comparison.

- **Before approval takes effect**, the engine rechecks proposed products and reads the cart again. Changed quantities, prices, caps, bill lines, warnings or address details can invalidate approval.
- **For an approved replay update**, the server constructs the complete nonempty desired item list. It combines overlapping quantities and keeps originals. A reduction must agree with the returned stock information.
- **After the update**, the engine reads the cart again and checks the actual accepted increments. It compares the new payable amount with the original bill. A blocked or ambiguous result cannot produce a success summary.
- **For a replacement**, the planner excludes exhausted capacity and uses the smaller of the remaining payable allowance and remaining merchandise allowance. A fee reduction cannot fund extra merchandise. The shopper must approve a replacement separately.
- **On timeout**, the engine checks the cart before deciding what happened. A confirmed result is reconciled once. An ambiguous result requires manual review. The engine does not blindly retry the request.
- **On undo**, the engine subtracts only confirmed Patch quantities. An unrelated edit requires a fresh review, while uncertain ownership prevents automatic removal.

The [money functions](lib/model.ts) parse rupee strings and signed adjustments separately. They reject malformed grouping, mixed currencies, negative prices and unsafe integers. The bill classifier distinguishes merchandise, fees, discounts, taxes and unknown lines. Offsetting changes and unclassified amounts prevent unsupported claims that fees were unchanged.

### Sessions and privacy

The server uses random session identifiers in HttpOnly, SameSite=Lax cookies, with Secure on HTTPS. It checks the request origin, content type and app-specific header. A pending-action lock prevents simultaneous edits. One-use versions bind actions to the server’s current session state.

Sessions are held in one local process with a 30-minute expiry renewed by actions. The OAuth attempt has its own 10-minute lifetime. Restarting the server discards these sessions. A missing session requires a fresh start. The app does not restore an old cart from browser storage.

The implementation masks saved locations, keeps credentials on the server, disables Next.js request logging and browser traces, and omits raw provider payloads from shopper responses. These are prototype safeguards. No independent security audit or multi-instance deployment test has been performed.

## 7. Live Swiggy Instamart integration

### What was actually observed

| Stage | Result | Meaning |
| --- | --- | --- |
| Public resource discovery | HTTP 401 at the resource-specific metadata path, then HTTP 200 at the root metadata path | The SDK’s fallback worked. The first response alone did not prevent discovery. |
| Authorization metadata | HTTP 200 | The server advertised dynamic client registration and S256. |
| Start hosted authentication | Swiggy’s mobile sign-in page opened | The real authorization flow was reached. The browser was still showing the mobile form at the latest inspection. |
| Customer authorization and token exchange | Pending | No authenticated session has been verified. |
| Tool discovery and saved locations | Implemented, unverified live | The adapter checks paginated tool listings and saved addresses. |
| Current cart | Implemented, unverified live | No customer bill, cart contents or empty-cart response has been confirmed. |
| Product searches | Implemented, unverified live | No genuine product counts, stock results or prices can be reported yet. |
| Write protection | Enforced in code and tested with mocks | The app made zero real cart writes. No live mutation was used to test this boundary. |

### What the live check does

The server uses the official Model Context Protocol SDK with Streamable HTTP at `https://mcp.swiggy.com/im`. It uses hosted authentication, a single-use state value and PKCE S256. The default callback is `http://localhost:3000/api/callback`. Swiggy handles the mobile number and verification code.

The live allowlist has **exactly three tools**.

| Tool | Purpose | Shopper-visible evidence |
| --- | --- | --- |
| `get_addresses` | Read paginated saved locations | Masked labels. The app uses an index to select a server-held address. |
| `get_cart` | Read the current Instamart cart without switching the delivery address | Cart status and line count, or an absent-cart or validation message |
| `search_products` | Search separately for **Roasted chana** and **Makhana** at the selected location | Product and variant counts, available variant count and up to two sample names with pack sizes per query |

The two searches run independently of whether the bill can be verified. A valid empty response, a rejected call and an unexpected response format have different meanings. A nonempty, compatible cart with a verifiable bill is still required for planning.

The adapter processes structured tool results or validated JSON envelopes and rejects error responses. It handles rate limits and request timeouts. The development setting that previously controlled writes has been removed. The live provider rejects updates even if the old environment flag is supplied. Payment, address mutation, order placement, tracking and order-history tools are unavailable.

### Two separate requirements for live recommendations

1. **Product evidence.** The live reviewed catalogue is empty. Each eligible product needs human-reviewed evidence for the exact brand, product and variant identifiers, name, pack size, sealed portion count, diet, storage, preparation, relevant ingredients and cross-contact. Search keywords and synthetic examples cannot certify a live product.
2. **Price evidence.** Search fields `offerPrice` and `mrp` have no verified unit mapping in the project. The cart adapter accepts a numeric `discountedFinalPrice` interpretation only when it uniquely reconciles with the merchandise subtotal or the field has separately verified units. It takes the payable amount from `billBreakdown.toPay.value`. Ambiguity blocks a financial recommendation.

Even a successful live product search would leave these two requirements open until supported by evidence. Neither requires enabling real cart writes.

## 8. Verification evidence

The latest local build passed TypeScript, ESLint, the production build and startup. The production server returned **HTTP 200** during this report’s preparation. The unit suite was rerun for the report. Browser results below come from the last completed production walkthrough.

### Unit and integration tests with fixtures

| Suite | Passed | Main assertions |
| --- | ---: | --- |
| [Cart engine](tests/unit/engine.test.ts) | 32 | Remaining supply, approvals, partial reads, fee changes, overlapping quantities, undo, external edits, session isolation, timeouts, invalid carts and money parsing |
| [Planner](tests/unit/planner.test.ts) | 5 | Cost versus variety, stable ties, invalid evidence, exhaustive comparison and bounded full-catalogue work |
| [Live adapter](tests/unit/live.test.ts) | 5 | Structured and JSON envelopes, masked addresses, absent carts, malformed responses, unsupported units and denied tools |
| [OAuth](tests/unit/auth.test.ts) | 1 | SDK discovery, separate client registration, S256, exact redirect and single-use state against mocked endpoints |
| [Read-only verification](tests/unit/verification.test.ts) | 3 | Legacy flag cannot enable writes. Both product queries still run for absent or malformed mocked carts. |
| **Total** | **46 / 46** | **Five suites passed** |

The planner test compares its answer with an exhaustive search on **120 generated small cases**, including multi-portion variants and previously confirmed flavours. The full-catalogue test asks for 14 portions with variety enabled and checks completion within three seconds. This measures a local regression case. Live service latency remains unknown.

### Browser checks

The [Playwright suite](tests/browser/cart.spec.ts) passed **14 of 14** tests. Six tests repeat the complete route from the opening cart to checkout explanation and undo at different viewport sizes. Eight additional tests cover search, skip, quantity controls, preferences, cancellation, keeping a partial result, two next-visit outcomes, a fee breach, an unserviceable location, variety, preservation after edits, mobile dismissal and API request protection.

The walkthrough checks image decoding, horizontal overflow, primary action visibility, mobile focus, bill amounts, the checkout explanation and undo. The suite also checks for browser errors, hydration issues and unexpected external requests during replay. The tests use Chrome viewport emulation. Physical phones, other browser engines and a full screen-reader review remain unverified.

### Screenshot index

Each row links to the five states captured during a replay. The screenshots contain simulated data only. The full set is preserved in [report-images](report-images/) separately from the test runner’s output.

| Browser viewport | Starting basket | Planner | Proposal | Stock change | Confirmed cart |
| --- | --- | --- | --- | --- | --- |
| 1440 × 900 | [Cart](report-images/1440-cart.png) | [Plan](report-images/1440-form.png) | [Review](report-images/1440-review.png) | [Recovery](report-images/1440-partial.png) | [Final](report-images/1440-final.png) |
| 1366 × 768 | [Cart](report-images/1366-cart.png) | [Plan](report-images/1366-form.png) | [Review](report-images/1366-review.png) | [Recovery](report-images/1366-partial.png) | [Final](report-images/1366-final.png) |
| 1280 × 800 | [Cart](report-images/1280-cart.png) | [Plan](report-images/1280-form.png) | [Review](report-images/1280-review.png) | [Recovery](report-images/1280-partial.png) | [Final](report-images/1280-final.png) |
| 360 × 800 | [Cart](report-images/360-cart.png) | [Plan](report-images/360-form.png) | [Review](report-images/360-review.png) | [Recovery](report-images/360-partial.png) | [Final](report-images/360-final.png) |
| 390 × 844 | [Cart](report-images/390-cart.png) | [Plan](report-images/390-form.png) | [Review](report-images/390-review.png) | [Recovery](report-images/390-partial.png) | [Final](report-images/390-final.png) |
| 430 × 932 | [Cart](report-images/430-cart.png) | [Plan](report-images/430-form.png) | [Review](report-images/430-review.png) | [Recovery](report-images/430-partial.png) | [Final](report-images/430-final.png) |

### Issues resolved during implementation

| Finding | Resolution |
| --- | --- |
| The stock-recovery action was too low on laptops | Adjusted desktop comparison and spacing, then reran all target widths |
| Phone controls competed with the bill bar | Added a mobile sheet and separate current-bill header |
| Focus failed to return after closing the location dialog | Restored the opening control and repeated the regression test |
| A concurrent edit fixture fired at the wrong point | Moved the injected edit to the approval boundary so stale updates are caught before submission |
| Undo repeatedly rejected an unrelated edit | Required a new review and preserved the unrelated quantity on the following safe undo |
| A failed cart validation prevented independent search verification | Separated the two read-only product queries from cart eligibility |
| The original development write switch conflicted with the read-only request | Removed the live update tool and added a regression test for the former flag |
| Restricted Windows execution prevented local browser access and a build junction | Ran the affected tasks with local permissions and verified the optimized server on localhost |

## 9. Local operation and reproducibility

### Recorded environment

| Layer | Version used |
| --- | --- |
| Node.js and npm | 24.19.0 and 11.17.0 |
| Next.js App Router and React | 16.5.3 and 19.3.1 |
| TypeScript | 5.9.3, strict mode |
| Tailwind CSS | 4.3.5, with project CSS |
| Official MCP SDK | 1.32.3 |
| Zod | 4.6.7 |
| Vitest and Playwright | 4.1.12 and 1.66.1 |

The [package manifest](package.json) defines the commands and the [lockfile](package-lock.json) records the resolved dependencies. After installation, replay does not need a database, remote image service, model key or live sign-in.

### Start a fresh development copy

Run these PowerShell commands from the project root. If the existing local server is running, use [the open cart](http://localhost:3000/) directly or stop it before starting another process on the same port.

```powershell
npm.cmd ci
npm.cmd run dev
```

### Reproduce the checks

Stop the development server before starting the optimized build. Run the checks in the project directory.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run start
```

With the production server running, open a second terminal in the same directory.

```powershell
npm.cmd run e2e
```

The browser suite expects Chrome by default. See the [README](README.md) for the bundled Chromium alternative. The optional command `node scripts/discovery.mjs` checks public authorization metadata only. It cannot validate an account or establish that a grocery cart exists.

## 10. Remaining work and completion criteria

| Priority | Open item | Evidence needed to close it |
| --- | --- | --- |
| 1 | Finish private mobile sign-in | Swiggy returns to the local callback, the token exchange succeeds and the client discovers the three permitted tools |
| 2 | Verify saved locations | The app displays masked labels and the shopper selects the location matching the existing cart |
| 3 | Verify the live cart response | Record a successful read or an explicit no-cart result. For a bill verification claim, confirm a nonempty matching cart, serviceability, original quantities and a reconciled payable amount. |
| 4 | Verify both product queries | Capture success, valid empty result or error separately for roasted chana and makhana. Record counts and check that the write count remains zero. |
| 5 | Validate prices and product evidence | Establish field-specific units and exact label evidence before permitting any real-product recommendation |
| 6 | Document live outcomes | Update the [MCP verification report](Instamart-MCP-Verification.md) with non-sensitive results and any remaining failures |

**How to resume.** Open the [read-only check](http://localhost:3000/#verify) in a fresh tab. If the previous sign-in attempt is older than ten minutes, start a new one. Complete verification only on Swiggy’s hosted page. After the redirect, select the matching masked location. The local check will request the cart and both product searches. No real cart change is required. Keep mobile numbers, codes, full addresses, tokens and callback URLs containing query parameters out of reports and screenshots.

### Scope limits

- The current system is a private, single-process prototype. A production build has been tested locally. Deployment, persistent sessions, multi-instance coordination, load testing and a formal security assessment remain outside this phase.
- The optional free-text planning shortcut and purchase-familiarity lookup were omitted. The implemented planner uses structured choices and deterministic calculations.
- Replay demonstrates safe mutation behaviour under controlled conditions. No external write capability or live rollback guarantee is claimed.
- No subscription, group ordering, mess-menu system, separate delivery route, payment flow or real checkout has been built.
- No public repository, hosted preview, slide deck, promotional video or business-case PDF has been produced.

## 11. Project references

- [Local setup and walkthrough](README.md)
- [Read-only integration verification](Instamart-MCP-Verification.md)
- [Generated artwork and prompts](artwork.md)
- [Public metadata check](scripts/discovery.mjs)
- [Playwright configuration](playwright.config.ts)
- [Source of the 12 replay scenarios](lib/replay.ts)
- [Source of the live tool restrictions](lib/live.ts)

**Readiness decision.** Proceed with a private demonstration using controlled replay. Reserve any claim of authenticated Instamart access, verified live prices or eligible real products until the corresponding checks above have passed.

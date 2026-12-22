# Swiggy Patch

Food for Thought 2.0 student prototype. Plan sealed snacks for evenings after mess dinner in an existing grocery cart. Hostel Gate A is fictional. VIT Bhopal is the observation campus only. This prototype makes no claim of local serviceability.

## Hosted demo

The [Vercel deployment](https://patch-snowy.vercel.app/) serves the simulated cart only. The cart API requires a matching origin and host on the production domain or the exact deployment domains supplied by Vercel. Live sign-in, callbacks and account reads stay on localhost.

The server keeps a limited, encrypted replay snapshot in a secure HttpOnly cookie scoped to the cart API. Each worker can resume that snapshot without a shared database. A new build generates a new server-only key, so the next visit starts fresh after deployment or 30 minutes of inactivity. Use one tab per walkthrough. Simultaneous tab updates can overwrite each other's simulated progress. This design is only for fixtures and must never carry live credentials or real cart approvals.

To run the hosted-mode test suite locally, build first, then set `$env:PATCH_TEST_HOSTED="1"` in PowerShell and run `npm.cmd run e2e`. Playwright starts the built app on port 3188. Remove the test setting with `Remove-Item Env:PATCH_TEST_HOSTED` before local live checks.

## Run locally

Use Node 24 LTS and npm. From this directory run the following commands in PowerShell.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [localhost:3000](http://localhost:3000). No credentials, remote fonts, remote product images or external provider are needed for replay. Stop the server with Ctrl+C before switching to production. To run the optimized version use `npm.cmd run build` followed by `npm.cmd run start`. Both servers bind to localhost. On Windows, Next needs permission to create local junctions under .next.

## 75-second replay

| Time | Action and bill |
|---|---|
| 0–9 s | Start with shampoo ₹99, toothpaste ₹89, notebook ₹59, detergent ₹109 and soap ₹24. ₹380 + ₹6 handling + ₹0 simulated delivery = ₹386. |
| 9–18 s | Select **Plan my snacks**. Leave 4 evenings, 0 portions left and ₹90 extra. Select **Find snacks**. |
| 18–29 s | Review four 45 g plain packs at ₹20 each. ₹466 is an estimate. Select **Add 4 packs · ₹80**. |
| 29–48 s | Two packs were accepted. The bill reads ₹426. Review the two masala packs and select **Add 2 masala · ₹46**. Keep or undo also works. |
| 48–63 s | Check ₹472, ₹86 extra, ₹21.50 per evening and ₹4 under budget. Select **View packs**. Checkout only opens an explanation. |
| 63–75 s | Choose **Next visit** below the desktop bill or in the mobile bottom bar. Enter 2 left for a two-portion proposal, or 4 left for zero additions. No purchase is assumed. |

Search filters the current list. **Cart** clears the search. **Skip** leaves a link to reopen Patch. An essentials edit invalidates a proposal. An edit after approval keeps the actual snack lines and replaces the prior budget summary. Undo subtracts confirmed additions only. If you remove every item, **Restore essentials** starts the default replay again.

The budget bar shows the confirmed increase in green and the proposed addition in orange. The amount due stays separate. Try **Nothing spicy** in the default scenario. When plain stock runs out, you can keep the two confirmed packs or undo them. No spicy replacement is offered.

**Demo tools** switches isolated replay fixtures. Reset restarts the selected fixture. Choose Default stock cap to restore the walkthrough.

| Scenario | What to check |
|---|---|
| Tight budget | ₹85 allows three packs for ₹63. Final ₹449. |
| Fee hike / Fee drop | ₹477 blocks success. ₹442 reflects the ₹30 delivery reduction on a different ₹350 goods baseline. |
| Concurrent edit / Edit after partial | An outside quantity change stops the pending update. Review before any fresh action. |
| Unserviceable address | No protected write. Review location to open an eligible replay. |
| Overlapping SKU / Overlap conflict | A plain pack starts in the cart for a different purpose. Undo protects it. The conflict variant changes its quantity before undo. |
| Already covered / No verified match | Zero writes for enough supplies or missing evidence. |
| Variety | Open Food preferences and select Mix flavours. Coverage stays first, then variety within budget. |

## Implementation

- Next.js App Router, strict TypeScript, Tailwind CSS and local Plus Jakarta Sans. `app/page.tsx` renders server snapshots. The team label lives in `lib/model.ts`. Generated WebP artwork and its [prompt record](artwork.md) are local.
- `lib/model.ts` handles input validation, paise, bills and fees. `lib/solver.ts` uses bounded dynamic programming over useful portions and optional category/flavour masks. Familiarity defaults to zero. No order history or model service is used.
- `lib/engine.ts` shares transitions, preflight, full desired lists, read-back and ledger handling across providers. `lib/replay.ts` supplies 21 synthetic variants with individual pack artwork and three negative fixtures. The trace measures provider and solver work.
- `lib/session.ts` and `app/api` keep isolated in-memory state, an HttpOnly SameSite cookie, origin checks, strict actions, a mutation lock and one-use versions. Approvals refer to the current server snapshot. No browser-supplied cart is accepted. Sessions expire after 30 minutes of inactivity and disappear on restart. Use one local process. Review any live edits manually if the session is lost.
- The provider cannot make a remote read and write atomic. Unexpected differences or ambiguous timeouts require manual review. No automatic retry of a write. No payment, checkout, order or history tool exists in the allowlist.

## Live mode and boundaries

1. Use [localhost:3000](http://localhost:3000) and **Demo tools → Live Instamart → Sign in with Swiggy**. The SDK discovers the authorization server for `https://mcp.swiggy.com/im`, registers dynamically, and uses PKCE S256 with session-bound state. The exact default redirect is `http://localhost:3000/api/callback`. Authentication takes place on Swiggy. No API key is needed. A successful connection replaces the replay session. If authorization expires, exit and reconnect.
2. Select a masked address. A nonempty, serviceable existing cart must match the selected address. Edit essentials in Instamart. Product searches use the approved categories. Results are validated against [search](https://mcp.swiggy.com/builders/docs/reference/instamart/search_products/), [cart](https://mcp.swiggy.com/builders/docs/reference/instamart/get_cart/) and [update](https://mcp.swiggy.com/builders/docs/reference/instamart/update_cart/) schemas. A generic icon represents live items. The unmodified square [Builders Club artwork](https://mcp.swiggy.com/builders/docs/operate/brand-guidelines/) is reserved for live mode.
3. The live review list in `lib/live.ts` is intentionally empty. A reviewer must inspect actual label evidence, record provenance, exact brand, product ID, variation name, spin and SKU IDs, pack size, dietary and independent Jain evidence, seal count, preparation, storage, allergens, cross-contact, spice and category. Add a typed Reviewed entry only after human verification. Keep unknowns excluded. Never copy a synthetic entry. Inspect exclusions in Demo tools.
4. Numeric search price units remain unverified. Add field-specific evidence for offerPrice and mrp only after documented confirmation or independent validation, with tests. The adapter uses discountedFinalPrice only when exactly one unit interpretation reconciles all quantities to the explicit goods subtotal, or a separately verified field unit exists. Unknown or inconsistent bills stop planning. The payable source is billBreakdown.toPay.value.
5. The live provider allows only `get_addresses`, `get_cart` and `search_products`. Live updates are disabled in code, including in development. The former environment flag has no effect. See [authentication](https://mcp.swiggy.com/builders/docs/start/authenticate/) and [data handling](https://mcp.swiggy.com/builders/docs/operate/data-and-compliance/).

### Read-only verification

Open [Live Instamart check](http://localhost:3000/#verify) in a fresh tab. After Swiggy returns to localhost, select the masked saved location that matches your cart. The app reads the current cart and searches separately for roasted chana and makhana. Empty carts and invalid bills stop planning without suppressing independent searches. The check displays product counts and sample names, never raw tool output. Search results alone cannot qualify a product for the planner. Reopen the check in Demo tools while connected. Disconnect to discard the live session and return to a fresh replay.

## Verification

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run start
```

In a second terminal run `npm.cmd run e2e`. Playwright uses installed Chrome by default. For bundled Chromium run `npx.cmd playwright install chromium` and set `$env:PW_CHANNEL='chromium'` first. The suite reuses localhost:3000 or starts a development server. Screenshots are saved under ignored test-results. The separate optional `node scripts/discovery.mjs` check only requests public OAuth metadata.

| Scope | Verified locally |
|---|---|
| Simulation | Shopping cart, gate, delivery, catalogue, stock changes, fees, outside edits and next visit use fixtures. |
| Functional logic | Typecheck, lint, production build and local startup passed. All 55 Vitest tests and 20 Playwright tests passed. The full walkthrough covers 1440×900, 1366×768, 1280×800, 1024×768, 901×768, 360×800, 390×844 and 430×932. |
| Live responses | The installed SDK received HTTP 401 at the resource-specific metadata path, then HTTP 200 for root resource metadata and HTTP 200 for authorization metadata. Dynamic registration and S256 were advertised. |
| Live sign-in | The app reached Swiggy’s hosted sign-in form. Mobile verification, token exchange and authenticated reads remain pending. See the [verification report](Instamart-MCP-Verification.md). |

The replay demonstrates that a student can set an extra spending limit, approve a replacement after a stock change and skip buying snacks when supplies are sufficient. Demand, repeat usage and campus delivery coverage still need independent validation.

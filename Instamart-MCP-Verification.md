# Swiggy Patch — Instamart MCP verification

**Status on 20 December 2026 — Awaiting mobile sign-in**

The local backend reached Swiggy’s hosted sign-in page. The browser was still waiting for mobile verification at the last check. Authenticated searches and cart reads remain unverified. **No real cart changes or orders were made.**

## Live verification

| Check | Result | Evidence |
| --- | --- | --- |
| OAuth discovery | Passed | The SDK received HTTP 401 at the resource-specific metadata path, then HTTP 200 for root resource metadata and authorization metadata. |
| OAuth initiation | Passed | The local app opened Swiggy’s hosted mobile sign-in form using the SDK’s dynamic registration flow and PKCE S256. |
| Mobile verification and token exchange | Pending | The hosted form is still awaiting sign-in. |
| Authenticated tool discovery and saved locations | Pending | No authenticated tool list or saved address response has been verified. |
| Current cart | Pending | No live cart contents, empty-cart response or payable amount has been confirmed. |
| Roasted chana and makhana searches | Pending | No live product counts, availability or prices have been confirmed. |

## Read-only controls

The [live provider](lib/live.ts) permits only `get_addresses`, `get_cart` and `search_products`. It rejects updates before calling the SDK. The former development flag cannot enable writes. The [verification tests](tests/unit/verification.test.ts) cover this restriction and confirm that both searches can run even when a mocked cart is absent or malformed.

## Automated checks

| Check | Result |
| --- | --- |
| TypeScript and ESLint | Passed |
| Production build and local startup | Passed |
| Vitest | 46 of 46 passed |
| Playwright | 14 of 14 passed across the suite, including six desktop and mobile viewport sizes |

The browser walkthrough used simulated inventory and bills. The SDK tests used mocked responses. The ₹386 → ₹426 → ₹472 walkthrough is a replay example only.

## Completing verification

1. Complete mobile verification on Swiggy’s hosted page. If the session has expired, reopen the [local verification view](http://localhost:3000/#verify) in a fresh tab and reconnect. Keep the verification code private.
2. Select the masked saved location matching the existing cart. Patch will request the cart and run both product searches without changing the delivery address.
3. Check the cart result, both search results and the zero-write count. Record an absent cart separately from a verified bill. An empty search result is distinct from a request failure.

Live recommendations also require human-reviewed pack evidence and independently verified price units. The [review catalogue](lib/live.ts) is empty, so a successful search alone cannot produce a verified recommendation.

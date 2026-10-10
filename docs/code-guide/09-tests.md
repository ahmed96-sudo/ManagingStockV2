# 09. Tests (`*.test.ts(x)`, `src/test/*`)

Run with `npm test`. Tests use Vitest in a simulated browser (jsdom) with Testing Library. In tests the mock backend answers instantly and the database is reset before each test.

## Support files
- **`src/test/setup.ts`**: loads jest-dom matchers; clears the DOM and `localStorage` after every test; adds small shims jsdom lacks (`<dialog>.showModal/close`, `ResizeObserver` for the chart, `window.scrollTo`, `URL.createObjectURL`).
- **`src/test/render.tsx`**: `renderApp(path, email?)` resets the demo data and renders the whole app (router + toasts + auth + routes) at a path, optionally already signed in as a demo user by writing the mock session key.

## Unit tests (pure logic)
- **`lib/money.test.ts`**: the server's example (2 x 10.00, 10% off, 20% tax = 21.60), fractional quantities, half-up rounding per line, document totals as the sum of rounded lines, no float drift (`0.10 + 0.20 = 0.30`), USD formatting.
- **`lib/dates.test.ts`**: parsing the backend timestamp format; plain dates do not shift by a day.
- **`lib/permissions.test.ts`**: checks `can()` against the handoff role matrix for every role and every area, plus `homeFor`.
- **`lib/rtl.test.ts`**: scans all source files and fails if any left/right-specific Tailwind class (`ml-`, `pr-`, `text-left`, `left-4`, `rounded-l-`, ...) appears, and if a currency symbol/`USD` is hard-coded in a component. This is what keeps the app ready for right-to-left languages and other currencies.

## Mock backend contract: `lib/api/mock/mock.test.ts`
Calls the mock routes directly and checks the rules from the handoff: wrong password -> 401; cashier cannot read the dashboard or ledger; stock cannot create sales; only admin lists users; a sale reduces stock and prices on the server (27.00 for the example); unpaid remainder becomes a client credit and needs a client; overpaying is rejected; invoice needs a Tax ID; insufficient stock is a 409 and saves nothing; drafts do not touch stock and convert to a new `INV` number; returns restock and reduce credit first, and cannot exceed what was sold; credit payments cannot exceed the balance; dashboard summary and 12-month chart return data.

## Real-mode API tests: `lib/api/real.test.ts`
Loads the API module with `VITE_USE_MOCK=false` and a scripted fake `fetch` (no backend needed). Checks: it uses `fetch` with cookies, not the mock; query strings drop blanks; the CSRF header is sent on POST/PUT/PATCH/DELETE and not on GET; the token is replaced after login and `/auth/me`; `FormData` uploads are sent without a forced content type; blank fields are pruned (zeros and `false` kept); 204 returns `null`; 400 issues and 409 messages pass through; 401 triggers the sign-out handler unless silenced; 403/429/5xx get friendly text; a thrown network error becomes status 0 "Cannot reach the server"; a stale CSRF token is refreshed and retried once (and not retried twice).

## Screen tests
- **`app/app.test.tsx`** (demo mode): signed-out users go to login; wrong credentials show the server message; each role lands on the right page after login; each role's sidebar contains exactly its sections; both sidebar and bottom bar render (CSS decides which shows) and the bottom bar shows 4 tabs + More with the rest in the sheet; cashier is blocked from `/users`; stock is redirected from the dashboard; read-only roles do not see write buttons or the Cost column; 404 page; POS flows (barcode Enter adds the product, full cash sale shows the saved document, invoice needs a client, credit needs a client, over-stock warning, unknown code message); and the demo badge/role buttons plus the **Quote price** label on drafts.
- **`app/real.app.test.tsx`** (real mode with a fake backend): server-down banner with retry and no demo panel; the first-admin page registers an `admin` with the CSRF token then logs in and lands on the dashboard; the login page offers the setup link and no demo UI; wrong password shows the backend's message.

# ManagingStock: security, edge-case and best-practice review

Reviewed: 2026-10-07. **Read-only review: no source code was changed.**
Scope: the whole TypeScript rebuild (`src/**`, config files, `index.html`, `vercel.json`, `.env*`, `FRONTEND_HANDOFF.md`).
The old JS app is gone (it is in git history), so it was not reviewed.

Use this file to resume. Each finding has an ID (S = security, E = edge case, B = best practice). Tick the boxes as you fix them.

## 0. What the project is

React 19 + TypeScript + Vite + Tailwind 4 + react-router. It is the front end of a small shop ERP with 5 roles: admin, manager, finance, stock, cashier.

- **Demo mode** (`VITE_USE_MOCK`): everything runs in the browser against a fake API in `src/lib/api/mock/*`, with data in `localStorage`.
- **Real mode**: calls the Express backend with a session cookie plus a CSRF header.
- All requests go through `src/lib/api/index.ts`. Money is handled as strings with BigInt math (`src/lib/money.ts`).
- 12 feature pages in `src/features/*`, role gating in `src/lib/permissions.ts`, route guards in `src/app/guards.tsx`.

Checks run during this review (all clean):

- `npx vitest run`: 65 tests pass.
- `npx eslint .`: no findings.
- `npx tsc -p tsconfig.app.json --noEmit`: no type errors.
- `npm audit`: 0 vulnerabilities (prod and dev).

Overall the code is clean and consistent. The main risks are not classic XSS. They are:

1. A fail-open default, plus an admin-creation page that ships enabled.
2. One crash bug in the money parser.
3. Several "disabled button but Enter still submits" double-submit paths.
4. A frontend that depends on a backend whose registration and cost visibility are not locked down yet.

---

## 1. Security

### XSS: result is good

- No `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function` anywhere. React escapes everything rendered (names, notes, messages, descriptions, server error strings).
- The only raw HTML is `openPdf()` in `src/lib/api/files.ts:19-27` (mock mode only). It uses `document.write` into a same-origin `about:blank` window, with an `esc()` helper. User-controlled fields (description, number, company name, client name, ICE) are escaped. Numeric fields (`discountPercent`, `tvaRate`) are interpolated unescaped but are computed numbers. See S9.
- `<img src>` only gets blob: URLs (`AuthImage`) or `data:` image URLs. These cannot run script in an `<img>`.
- The router uses `state.from` (not a URL parameter), so there is no open-redirect via `?next=`.

### S1. Mock mode is the default, so a typo or missing env var deploys the demo [HIGH]

`src/config.ts:9`: `USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'`, and `src/lib/api/index.ts:71` has the same check.

- If production is built without the variable, or with `False`, `0`, ` false` or `FALSE`, the app silently runs on the fake API.
- That means demo passwords (`password123`, shown on the login page), plaintext passwords in `localStorage`, and a session that is just a user id in `localStorage`. Anyone can open DevTools, set `ms_mock_session_v1` to `1` and become the demo admin.
- The danger is a real shop entering real data that never leaves the browser.
- Fix: invert the default (mock only when the value is exactly `true`). Also fail the build if `VITE_USE_MOCK=false` and `VITE_API_URL` is empty.
- [ ] fixed

### S2. First-admin page ships enabled in real mode [HIGH]

`src/config.ts:27`: `ENABLE_FIRST_ADMIN_SETUP = true`. `/setup` and the "Create the first admin" link on the login page stay visible in production until someone edits the source and redeploys.

- `SetupPage.tsx:32` posts `role: 'admin'` to `/auth/register`.
- `FRONTEND_HANDOFF.md` says registration is currently **open on the backend** (anyone can register with any role). If that is not locked, anyone who finds `/setup`, or calls the API directly, becomes admin. Hiding the page is not protection; the backend must enforce it.
- Fix: make it an env flag (`VITE_ENABLE_SETUP`, default off). Lock `/auth/register` to admin-only on the backend (backend task).
- [ ] fixed (front) [ ] fixed (backend)

### S3. Cost and profit data reach every role [MEDIUM, backend-dependent]

`ProductsPage.tsx:24` hides the "cost" column for cashiers, but the API still returns `purchasePrice` and `unitCost` (handoff §1). Anyone can read them in the DevTools Network tab.

- The UI hiding is cosmetic. A cashier can see your margin.
- Fix: have the backend strip those fields per role. Until then, don't treat the hiding as security. Say so in the README.
- [ ] fixed (backend)

### S4. No security headers or CSP [MEDIUM]

`index.html` and `vercel.json` set none. `vercel.json` only has the SPA rewrite.

- Add via `vercel.json` `headers`:
  - `Content-Security-Policy` (the Google Fonts link in `index.html` needs `style-src`/`font-src` for googleapis and gstatic; `connect-src` must include `VITE_API_URL`)
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy`
  - `frame-ancestors 'none'` (clickjacking)
  - `Permissions-Policy`
- A strict CSP is the main defence if an XSS ever appears.
- Also: the Google Fonts request leaks every visitor's IP to Google. Self-host Manrope if privacy matters (the app is for shops with customer data).
- [ ] fixed

### S5. Session handling [LOW/INFO]

- Cookie flags, CSRF and CORS are backend-side. The front end does the right thing: `credentials: 'include'`, `X-CSRF-Token` on writes, one retry on a stale token, token replaced after login, token refetched after logout.
- When a 401 arrives mid-session, `AuthProvider` clears the user but does **not** clear page state. Modals with half-typed data unmount. Fine.
- The redirect-back path (`state.from`) is not tied to a user. If user A's session expires and user B logs in on the same tab, B lands on A's page (then gets Forbidden if B's role can't open it). Minor.
- Logout calls the API but does not clear in-memory data. It is all component state, so it is fine.

### S6. Public demo deployments [LOW/INFO]

README suggests deploying the demo to Vercel. That is fine for a showcase, but:

- The demo login page exposes the password by design.
- Never put real client data into a mock-mode build. Add a visible, non-dismissible banner (the "Demo mode" badge can be hidden with `SHOW_DEMO_BADGE=false`, which is risky together with S1).

### S7. Registration through `/auth/register` from the Users page [LOW, verify]

`UsersPage.tsx:42` creates users with `POST /auth/register`. When the backend locks registration to admins, confirm that it does **not** also log the new user in and replace the admin's session. Test this once the backend change is done.

### S8. Uploads [LOW]

`ProductForm.tsx` / `SettingsPage.tsx`: the file picker uses `accept=...` only. That is advisory and the user can pick any file. There is no client-side size (2 MB) or type check, so the user only learns about it from a server error. The server must be the authority (it is according to the handoff); client checks are a UX nicety.
`mock/handlers.ts:97-105` (mock only): the MIME type is taken from the file as-is into a `data:` URL. This is harmless in an `<img>`.

### S9. Mock PDF window [LOW]

`files.ts:26-27`: `window.open('', '_blank')` without `noopener`, then `document.write`. The new window shares your origin and has `window.opener`. Because the HTML is escaped it is not exploitable today, but any future unescaped field (e.g. `discountPercent` if it ever came from user text) would become script execution in your origin. Fix: build the page as a Blob URL, or render a print route inside the app.

### S10. Dependency/supply chain [INFO]

`npm audit` is clean. The lockfile is committed. Versions are very new (`vite ^8`, `react-router ^8`, `vitest ^5`, `typescript ^6`); pin or review before upgrading, and keep Dependabot/`npm audit` in CI.

---

## 2. Edge cases and bugs (ordered by impact)

### E1. White screen from a number input (`1e5`) [HIGH, verified]

`money.ts:4-12` `toBig()` calls `BigInt(...)` on the raw string. `<input type="number">` accepts `e`, so a cashier typing `1e5` (or `1e` followed by nothing valid mid-typing, or pasting `1.5e3`) produces a string that makes `BigInt` throw `SyntaxError`.

- Verified in Node: `"1e5"`, `"1.5e3"`, `"1,5"` and `"abc"` all throw. Numbers like `1e21` and `1e-7` stringify to exponent form and throw too.
- It is thrown **during render** (`PosPage.tsx:50` `useMemo`, line 132 `lineTotals`, `PaymentFields.tsx:41` `isPositive(amt())`). There is **no ErrorBoundary anywhere** (grep confirmed), so React unmounts the whole app to a blank page. In the POS this loses the cart.
- Affects: POS quantity, discount, tax; payment cash/cheque; and anything else that calls `toCents`/`lineTotals` with raw input.
- `PaymentFields.amt()` checks `Number.isNaN(Number(s))`, and `Number('1e5')` is valid, so it lets it through.
- Fix: make `toBig` tolerant (validate with `/^-?\d*\.?\d*$/`, else treat as 0 or throw a controlled error), and add a top-level ErrorBoundary with a "reload" button. Add a test for `"1e5"`.
- [ ] fixed

### E2. Enter key bypasses the disabled Save button, causing duplicates [HIGH]

Every modal form has `<form onSubmit={() => submit()}>` while the Save button sits outside the form with `disabled={!valid}` / `loading={busy}`. Pressing Enter in a field submits regardless of `valid` and `busy`.

- Affects: `ClientForm`, `ProductForm`, `SupplierForm`, `UserForm`, `RestockModal`, `CreditModal`, `ExpensesPage`, `SettingsPage`, category/group add forms.
- Consequences: empty required fields go to the server; the "Tax ID required" rule in `ClientForm` is bypassed; double Enter creates **two clients, two expenses, two credit payments or two restocks**. The `useAction` hook does not guard against re-entry (`busy` is only a visual flag).
- Fix (one place): in `useAction.run`, return early if a run is in flight (use a ref). Also check validity at the start of each `submit`.
- [ ] fixed

### E3. No protection against double-posting a sale or a payment [HIGH, partly backend]

`PosPage.submit` and `CreditModal.submit` are plain POSTs. A double tap on a tablet, a retry after a flaky network (the request succeeded but the response was lost) or the CSRF auto-retry can create two invoices and two stock deductions. There is no idempotency key.

- Fix: generate a UUID per cart and send `Idempotency-Key` (backend must honour it). At minimum use the E2 re-entry guard.
- [ ] fixed

### E4. Barcode scanner race in the POS [MEDIUM]

`PosPage.tsx:70-76`:

- On Enter with an unknown code, it falls back to `results.data?.length === 1`. `results` is the debounced (200 ms) search for an **older** partial input, so a fast scanner can add the **wrong product**.
- While a lookup is in flight, a second scan keeps typing into `code`; `add()` then clears `code` (`setCode('')`), which wipes the characters of the next scan.
- Fix: clear and lock the input while a lookup is pending, and drop the stale-results fallback (or require `dq === code`).
- [ ] fixed

### E5. Tax silently 0% if the company has not loaded [MEDIUM]

`PosPage.tsx:30,65`: `defaultTax = company.data?.defaultTvaRate ?? '0.00'` is copied into each cart line when the product is added. If a product is scanned before `/company` returns, or that request fails, the line gets `0.00` tax and nothing tells the cashier. The server may then save a document with the wrong tax.

- Fix: disable scanning until company is loaded (or show an error), and use the server fallback by omitting `tvaRate`.
- [ ] fixed

### E6. Settings form loses unsaved edits after a logo upload [MEDIUM]

`SettingsPage.tsx:21` shows a skeleton while `co.loading` is true even if data exists (useAsync keeps old data and sets `loading` during refetch). Uploading a logo calls `onSaved()` -> `reload()` -> the form unmounts and remounts (`key=updatedAt`), discarding anything typed in the text fields.

- Fix: show the skeleton only when `!co.data`.
- [ ] fixed

### E7. Product create can leave a half-saved product [MEDIUM]

`ProductForm.tsx:28-32`: the product is created, then the image upload runs in the same action. If the upload fails (too big, network), the toast shows an error but the product exists. Pressing Save again sends `POST /products` again and gets "409 already exists" (barcode). The user is stuck unless they close and edit.

- Fix: after the first successful create, switch to "edit" mode with the saved id; show the upload error separately.
- [ ] fixed

### E8. Cash tendered / change is impossible [MEDIUM, product]

`payProblem` rejects paying more than the total (`pay.over`). A till normally takes 20.00 for a 17.30 sale and shows change. Cashiers have to type the exact amount. Consider a "tendered" field that shows change and sends the capped amount.

### E9. Wrong date is easy to enter and affects reports [MEDIUM, product]

The POS (`PosPage.tsx:180`), supplier invoice and expense dates are free-form. A cashier can back-date or future-date a sale, which moves it into other months on the dashboard and ledger. If the field is cleared, `''` is pruned and the server uses **UTC** today (the handoff warns this differs from local date near midnight).

- Fix: restrict the date for cashiers (or hide it), and clamp to a range.

### E10. Stock check uses a stale snapshot [LOW/MEDIUM]

`PosPage` compares the cart quantity with `product.quantity` loaded at search time. Two cashiers selling the same item both pass the UI check; the server's 409 is the real guard and is shown verbatim (good). Just keep the server check; don't rely on the UI check.

### E11. Unvalidated numeric ranges [LOW/MEDIUM]

`min`/`max` on `type=number` inputs are not enforced when typing or pasting.

- Discount can be `150` or `-20`; tax `-5`: totals go negative or wrong in the preview (the server will reject, but the preview is misleading).
- Quantity for `unit` products can be `1.5` (`step` is only a hint).
- Supplier invoice total, expense amount: only `> 0` is checked.
- Fix: clamp or reject in the UI with the same rules as the server.

### E12. Errors on actions that do not use `useAction` are swallowed [LOW/MEDIUM]

`NotificationBell.markAll`, `NotificationsPage.mark/markAll` call `api()` with no try/catch. A failure becomes an unhandled promise rejection with no feedback.

- The bell also polls every 30 s forever, even with the tab hidden, and ignores errors. Use `document.visibilityState`.

### E13. Dashboard hides failures as zeros [LOW/MEDIUM]

`DashboardPage.tsx`: `owed.error`, `low.error`, `recent.error` are not displayed. If `/credits` fails, "Owed" shows `$0.00`, which looks like real data. Only `sum` and `chart` show an error.

### E14. Pagination and limits [LOW]

- Products, documents: paged. Ledger is capped at 200 rows and the totals (In/Out/Net) are computed from **only those loaded rows**, so with more than 200 rows the totals are wrong (there is a small hint text, but the numbers look authoritative). Same for credits "owed" and expenses total: no pagination at all, totals are client-side sums. Ask the backend for server-side totals.
- Returns list: `limit: 100` hard-coded, no pager. Supplier invoices, credits, clients, suppliers: no pagination (backend gap).
- After deleting the last row of the last page, `page` stays out of range: the table shows "No products" with a Prev button.

### E15. Return screen [LOW]

- Quantity input uses `step="any"` and `max={l.quantity}` (advisory only). The server rejects over-returns with a 409 (good), but the same product appearing twice on a document is keyed by `productId` in `qty`, so both lines share one input.
- No validation that cheque number/bank are only sent for cheque refunds (the body always sends `chequeNumber`/`bank`; blanks are pruned).

### E16. Supplier invoice [LOW]

`SuppliersPage.tsx:117`: the total is sent as the raw string but payments are validated against `Number(total).toFixed(2)`. A total like `10.005` is displayed/validated differently from what the server rounds. Use the same decimal helper everywhere.

### E17. Clearing a field is impossible [LOW, known]

`prune()` (`api/index.ts:34`) drops `''` and `null`, so a PATCH can never clear a phone, email, address, description, packaging or any company optional field. This is documented in a comment, but it is a user-facing limitation (a typo'd email can only be replaced, not removed). Needs an explicit "clear" convention on the backend.

### E18. Dates and timestamps [LOW]

- `parseTs()` only recognises the `+00` suffix. A different offset (`+01`) or a missing one gives local time or Invalid Date (falls back to the raw string). OK today because the backend is UTC.
- `today()` is the local date; the server's "today" is UTC. Around midnight they differ.
- `formatMoney()` uses `Number(v)` and `Intl`; fine for display, but huge values lose precision. OK for a small shop.

### E19. Modal/UX [LOW]

- `ConfirmModal` closing via Esc while a delete request is in flight does not cancel it.
- Category and client-group delete have **no confirmation**; clients, products, suppliers, expenses do. Inconsistent.
- The Users page cannot delete a user (backend gap) and deactivating has no confirmation.
- A `DoneModal` closed with Esc resets the whole POS (same as "New sale"). Intentional but easy to hit.

### E19b. Image preview leak [LOW]

`ProductForm.tsx:65`: `URL.createObjectURL(file)` runs inside render, so every re-render (each keystroke in the form) creates a new blob URL that is never revoked. Create it once (state/`useMemo`) and revoke it on cleanup.

### E20. Mock-only issues (do not affect real mode)

- Float math in mock stock and profit (`Number(p.quantity) + delta`, `unitCost * quantity * 100`) can drift; the real server uses exact decimals.
- Mock `PATCH /users` accepts any `role` string; mock `register` accepts any role without auth (mirrors the real open registration).
- README says the real build contains no mock code. The `api()` dynamic import is guarded, but `files.ts` still contains the mock PDF generator in real builds (small, harmless). **Verify with a `vite build` and grep `dist` for `mock-csrf` / `password123`**; I did not run a build because it writes `dist/`.

---

## 3. Accessibility and i18n gaps (quick list)

- `DataTable.tsx:35` has a hard-coded English `"Actions"` header (`sr-only`); other strings go through `t()`.
- Desktop table rows with `onRowClick` are not keyboard-reachable (`<tr onClick>` with no `tabIndex`/key handler). On mobile cards only **Enter** works, not Space.
- `Toast` uses `aria-live="polite"` on the container and also `role="alert"` on error items, so errors can be announced twice.
- Date inputs have `aria-label` but the dashboard year `<select>` and a few filters rely on labels without visible text; fine, but check against your 4.5:1 contrast target in dark mode.
- `Modal` renders an empty `<dialog>` when closed; fine, but focus is not returned to the opener on close in all flows (the native dialog does it when `showModal` was used).
- Notification and credit messages come from the server (English); `t()` cannot translate them (matters for the planned Arabic build).

---

## 4. Better ways / practices for the project

Ordered by value for effort.

1. **Add an ErrorBoundary** around `<App/>` and around each lazy route (React Router `errorElement`). One bad render should not blank the till. (Pairs with E1.)
2. **Put the re-entry guard in `useAction`** (a ref flag). One change fixes the double-submit class (E2, most of E3).
3. **Invert the mock default and validate env at build time** (S1). A tiny `vite.config.ts` check or a `config.ts` that throws on a bad value.
4. **Make `toBig` strict and shared.** Validate input once in a `parseMoneyInput()` and use it everywhere forms read numbers (POS, payments, supplier invoice, restock). Add tests for `1e5`, `1,5`, `-0`, empty, `.5`, `5.`.
5. **Replace the one-off form state with a small form helper** (or `react-hook-form` + zod schemas shared with the handoff rules). Today each form re-implements `valid`, `set`, `submit`; the Enter-key bypass exists in 10 places.
6. **Security headers and CSP in `vercel.json`**, and self-host the font (S4).
7. **Server-side totals** for ledger, credits and expenses so numbers stay right past the page limit (E14). Ask for `/ledger/summary`-style endpoints.
8. **Idempotency keys** for sale/credit-payment POSTs (E3).
9. **Data fetching:** `useAsync` is a custom mini-library (no caching, no dedupe, no abort, no stale-while-revalidate beyond keeping old data). It works, but several screens (POS, clients, products) refetch the same lists (`/client-groups` is fetched by `PosPage`, `ClientPicker` and `ClientsPage` separately). TanStack Query would remove the custom hook, add request cancellation and give `invalidate` after mutations (you currently call `.reload()` by hand and can forget one, e.g. stock after a sale).
10. **Abort stale requests** (`AbortController`) in `useAsync`; at the moment only a `live` flag ignores late responses, the request still runs.
11. **Polling:** pause when the tab is hidden, back off on errors (E12).
12. **Tests worth adding** (current suite is solid on API behaviour but has gaps): money parser fuzz/edge inputs, `useAction` double-submit, POS scan race, Settings logo-upload losing edits, role matrix against `FRONTEND_HANDOFF.md §5` (a table-driven test over `permissions.ts` and `nav.ts`), and a real-build check that no mock code ships.
13. **Housekeeping**
    - `.env.local` is correctly git-ignored (`*.local`). Its contents equal `.env.example`; no secrets found.
    - Large staged-delete set in git: the old JS app + `fontawesome` are staged as deleted while the new TS app is untracked. Commit the rebuild in a few clean commits so history is readable. (Per project rules: do not push.)
    - `package.json` version `2.0.0`; consider `"engines"` to pin Node.
    - `docs/code-guide/*` and `FRONTEND_HANDOFF.md` are very useful; keep them in sync when you change behaviour (and per your end-of-project reminder, per-file documentation is still owed).
14. **Product features already planned in `theThingsAskedForProject.txt`** (supplier credits, bank accounts, daily safe, employees, partners, stock pages, per-role accounts) are untouched. When you build them, reuse `DataTable`, `useAction` and `PaymentFields` rather than copying; and design permissions (`Area` in `permissions.ts`) first.

---

## 5. Suggested fix order (when you come back)

1. E1 (crash) + ErrorBoundary: smallest change, biggest user-visible risk.
2. E2/E3 (`useAction` re-entry guard; validity check in each `submit`).
3. S1 + S2 (env defaults, setup page flag) and tell the backend session about registration lock (S2, S3, S7).
4. E4, E5, E6, E7 (POS scan race, silent 0% tax, settings edit loss, half-saved product).
5. S4 headers/CSP, then E12/E13 (swallowed errors, dashboard zeros).
6. Everything else as time allows.

## 6. Things checked and found fine

- CSRF flow and one-retry logic; token refresh after login/logout.
- Route guards: every route is wrapped in `Gate` with the right area; `Forbidden`/`NotFound` render inside the shell; admin always passes; nav is built from the same permission map.
- No secrets in the repo; `.env.local` ignored; no tokens in `localStorage` in real mode (only the theme choice).
- Money display and preview math use exact integers (apart from the parsing hole in E1).
- Image loading with credentials via blob URLs, with cleanup (`revokeObjectURL`) in `AuthImage`.
- Native `<dialog>` for modals (focus trap, Esc).

Resume this session with:
claude --resume "frontend_code_review"

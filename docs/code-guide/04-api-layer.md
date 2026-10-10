# 04. The API layer (`src/lib/api/*`)

Every request in the app goes through here. There are two implementations behind one function: a **real** one (fetch to your backend) and a **mock** one (an in-browser fake backend for demos). Which one runs is decided by `VITE_USE_MOCK`.

## `src/lib/api/index.ts`: the one door
Exports:
- `api<T>(path, { method, body, form, query, silent401 })`: the function every screen uses. `path` is the endpoint without `/api` (e.g. `'/products'`). `query` becomes a query string (empty/undefined values are dropped). `body` is JSON; `form` is a `FormData` (file uploads). Returns the parsed JSON, or `null` for 204.
- `initCsrf()`: `GET /auth/csrf` and remember the token. `fetchMe()`: `GET /auth/me`, remember the fresh token, return the user (or `null` on 401).
- `setCsrf`, `setUnauthorizedHandler` (used by `app/auth.tsx`), `USE_MOCK`, `API`, `ApiError`, `prune`.

How it behaves:
1. **Mode choice.** The check `import.meta.env.VITE_USE_MOCK !== 'false'` is written literally inside `api()` and the mock is loaded with a dynamic `import()`. Because Vite replaces that expression with a constant at build time, the bundler removes the whole mock backend from real-mode builds (verified: no mock strings in the real build).
2. **Real requests (`realRequest`).** Always `credentials: 'include'` (so the `sid` session cookie travels). On POST/PUT/PATCH/DELETE it adds `X-CSRF-Token`. It sets `Content-Type: application/json` only for JSON bodies, never for `FormData` (the browser must add the multipart boundary itself).
3. **`prune(body)`.** Before sending JSON, removes `""`, `null` and `undefined` values recursively (keeps `0` and `false`). Reason: the backend validates optional fields with zod, where "missing" is valid but `""`/`null` may not be, while forms naturally produce blanks. Known limit: a PATCH cannot clear a field back to empty.
4. **Stale CSRF self-heal.** If a mutating request gets 403 whose message mentions CSRF, it fetches a new token and retries **once** (safe because the server rejected it before doing anything).
5. **Friendly errors (`friendly`).** 403 (role) -> "You are not allowed to do that."; 429 -> "Too many attempts..."; 5xx -> "The server had a problem..."; a network failure (`fetch` throws) -> `ApiError` with status `0` and "Cannot reach the server...". 400/404/409 keep the server's own wording (so "Insufficient stock for X (available 3)" reaches the user verbatim). Validation `issues` are preserved on the error.
6. **401 handling.** A 401 on any normal request calls the registered handler (sign out + redirect to login). `silent401: true` skips that for the calls where 401 is expected (login, session restore, logout).

## `src/lib/api/files.ts`: files and PDFs
- `isInline(path)` / `fileUrl(name)`: product images and the logo are `data:` URLs in demo mode and protected `/api/files/:name` URLs in real mode. (Real-mode images are loaded by `components/ui/AuthImage.tsx`, because a plain `<img>` from another origin would not send the login cookie.)
- `openPdf(doc)`: real mode opens `/api/documents/:id/pdf` in a new tab (the browser sends the cookie on navigation). Demo mode builds a small printable HTML invoice from the document data and opens the print dialog, since there is no server to make a PDF.

## The mock backend: `src/lib/api/mock/`
A faithful in-browser imitation of the Express backend, written from `FRONTEND_HANDOFF.md`: same paths, same request/response shapes, same status codes and error messages, same role checks. It exists so the app can be demonstrated with no server and so tests can run fast.

### `mock/db.ts`: the fake database
- Defines the table shapes (`DB`, `UserRow` with a password, `PaymentRow`, `CreditRow`, `CreditPaymentRow`).
- `getDb()` returns the in-memory database, loading it from `localStorage` (`ms_mock_db_v1`) if present (so demo changes survive refresh) or an empty one. `save()` writes it back after every change. `resetDb()` wipes both the data and the demo session. `nextId(table)` hands out auto-increment ids.
- Storage errors (private mode) are caught: the demo then simply forgets data on reload.

### `mock/seed.ts`: the sample data
- `DEMO_USERS` (one per role: admin/manager/finance/stock/cashier at `*@demo.com`) and `DEMO_PASSWORD` (`password123`).
- `seedDb()` builds: a company ("Northwind Hardware", 10% default tax), 5 categories, 3 suppliers, 2 client groups, 6 clients (some without a Tax ID on purpose), 14 products (units, kg and m; some deliberately low in stock), about 8 months of back-dated sales (invoices, un-invoiced sales, delivery notes, drafts, using a fixed-seed random generator so the data is the same after every reset), a few partly-paid credits, three supplier invoices (one unpaid), expenses, and low-stock notifications. Quote prices are mixed (some equal to the selling price, some 5% higher).
- `ensureSeeded()` seeds only when there are no users; `resetDemoData()` is what the "Reset demo data" link calls.

### `mock/logic.ts`: business rules
The parts that need real logic rather than simple CRUD:
- `docNumber`: sequential numbers per type and year (`INV-2026-0001`, `DRF`, `BL`, `UNV`, `CN`).
- `priceLines`: server-side pricing of lines (selling price; drafts use the quote price when it is above zero; default tax from the company when a line omits it) using `lib/money.ts`.
- `createDocument`: validates (invoice needs a client with a Tax ID, drafts take no payments, enough stock or HTTP 409 `Insufficient stock for "X" (available N)`, payments not above the total, cheque needs a number, a credit needs a client), saves the document, reduces stock and records stock movements, stores payments, and turns any unpaid remainder into a **client credit**.
- `moveStock`: changes quantity, records a movement, and creates a single unread low-stock notification when quantity falls to the alert level.
- `convertDocument`: draft/delivery note/un-invoiced -> invoice with a new `INV` number (drafts take stock and payments at that moment).
- `deleteDocument`: restocks the goods, removes payments/credits, refuses if returns exist or for credit notes.
- `createReturn`: checks quantities against what was sold minus already returned, creates a `CN` credit note, restocks, and refunds by cash/cheque (negative ledger payment) or by credit (first reduces what the client still owes, then refunds any excess in cash).
- `creditView`, `hydrate`, `docRow`: compute paid/balance for credits, rebuild a document with its current payments and credits, and strip a document down to a list row.

### `mock/handlers.ts`: the routes
A tiny router (`on(method, path, fn)`) with about 50 endpoints covering the entire handoff contract: auth, users, company (and logo), categories and client groups (shared `simpleCrud`), suppliers, clients, products (lookup, movements, restock, image), documents (create/list/get/email/convert/delete), returns, ledger, credits (+payments), supplier invoices, expenses, dashboard summary/chart, notifications.
- `need(c, ...roles)` enforces roles (admin always passes) and returns 401/403; `authed(c)` only requires a session.
- The entry point `mockRequest()` seeds on first use, waits a small random delay (60-150 ms, skipped in tests) to feel like a network, finds the route, reads the demo session from `localStorage` (`ms_mock_session_v1`), runs the handler, and returns a deep copy (`structuredClone`) so screens cannot mutate the fake database by accident.
- Uploaded images are converted to `data:` URLs (`fileToDataUrl`, 2 MB limit like the real backend).
- Dashboard numbers are computed from the sales documents (sales net of returns, profit from each line's stored cost, expenses subtracted).

Keep the mock in step with the real backend: when the backend contract changes, update `FRONTEND_HANDOFF.md`, the handler, and `mock.test.ts`.

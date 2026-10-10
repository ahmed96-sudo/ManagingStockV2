# ManagingStock — Backend → Frontend handoff

Give this file to the Claude Code session that builds the **new frontend**. It is self-contained: it covers what the project is, what was decided, how to run the backend, and every API route with request/response shapes. The backend lives in `managing_stock_backendV2/`; the code is the source of truth (`src/routes/*`, `src/services/*`, `tests/*.test.ts` are executable examples of every request below).

---

## 1. Project summary

**ManagingStock** is a small ERP for a shop: products and stock, clients and suppliers, sales documents (invoice / draft quote / delivery note / un-invoiced sale / credit note), payments and credits, cash and bank ledgers, expenses, and a dashboard. It replaces an old Flask backend (`ManagementStock_Backend`, ~110 routes, no real auth) used by an old React frontend (`ManagingStock`: React + Vite + Tailwind + react-router, API URL hard-coded to pythonanywhere in every file, fake login, a dead 5,300-line `Dashbord.jsx`). The frontend is being **rebuilt from scratch in its own project**; do not port the old fetch code, only use it as a feature checklist.

### Decisions already made (do not re-litigate)

| Topic               | Decision                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Tenancy             | One company per deployment (no multi-tenant, no `admin_id` on rows). Possible SaaS later, not now.                                    |
| Language / currency | English UI, USD everywhere (front and back).                                                                                          |
| API style           | Clean REST under `/api`, JSON. Old Flask routes/response shapes are NOT mimicked.                                                     |
| Auth                | Session cookie (`sid`, httpOnly) + CSRF token header. Not JWT.                                                                        |
| Roles               | `admin`, `manager`, `finance`, `stock`, `cashier` (see §5).                                                                           |
| TVA                 | Per document line (`tvaRate`), server computes all totals.                                                                            |
| Document numbers    | `INV-2026-0001`, sequential per type and year (`DRF`, `BL`, `UNV`, `CN` for the other types).                                         |
| Uploads             | Local disk, served only to logged-in users via `/api/files/:name`.                                                                    |
| Email               | Sent through SMTP; dev uses Mailpit (web UI http://localhost:8025).                                                                   |
| Stack (backend)     | Express 5, TypeScript, Prisma Next (RC) on Postgres, zod validation, argon2, express-session + connect-pg-simple, pdfkit, nodemailer. |

### What was built (all done, 41 passing tests)

Auth + users, company settings + logo, categories, suppliers, client groups, clients, products (barcode/reference lookup, restock with price history, image upload, low-stock), documents (create / list / view / PDF / email / convert / delete), returns (credit notes), credits and repayments, cash + bank ledgers, supplier invoices, expenses, notifications, dashboard KPIs + monthly chart, CSRF protection, rate-limited login, protected file serving.

### Known gaps / things you might need from the backend (ask the user, do not assume)

- **Registration is open** (anyone can `POST /auth/register` with any `role`). The user will later comment that out and enable the admin-only version in `src/routes/auth.ts`. After that, creating users needs an admin session + CSRF token.
- **No seed script / no demo data.** Create data through the API (the register route makes the first admin).
- **No user delete, no "change my own password", no document edit** (to correct a document: delete it and create a new one). Admin can `PATCH /users/:id` (role, active, name, password).
- **Cost visibility:** `purchasePrice` (products) and `unitCost` (document lines) are returned to every role, including cashiers. If cashiers must not see costs, a backend change is needed — ask the user.
- Cashiers cannot change the price of a line: the server always uses the product's price (draft quotes use `quotePrice`). A "custom price" feature would need a backend change.
- Lists are not paginated except products, documents and the ledger (see each endpoint).
- Server "today" is UTC (`YYYY-MM-DD`), so around midnight it can differ from the user's local date; send `documentDate` explicitly if that matters.

---

## 2. Running the backend

```bash
cd managing_stock_backendV2
docker compose up -d          # Postgres :5432, Adminer :8080, Mailpit UI :8025 (SMTP :1025)
npm install
npm run db:migrate
npm run dev                   # http://localhost:3000   (GET /health -> {"status":"ok"})
```

`.env` keys: `SESSION_SECRET`, `DATABASE_URL`, `PORT` (3000), `FRONTEND_URL` (default `http://localhost:5173`), `SMTP_*`, `MAIL_FROM`, `UPLOAD_DIR`.

**The frontend dev origin must equal `FRONTEND_URL` exactly** (scheme + host + port, no trailing slash) — CORS (credentials) and the CSRF Origin check both compare against it. Default expects Vite on `http://localhost:5173`.

First admin: `POST /api/auth/register` with `{"name":"Admin","email":"admin@x.com","password":"password123","role":"admin"}` (needs a CSRF token even for this, see §3).

---

## 3. Cross-cutting rules every request must follow

### Base URL & cookies

- Base: `<API_ORIGIN>/api` (put the origin in `VITE_API_URL`).
- **Every request must use `credentials: 'include'`** so the `sid` session cookie is sent/stored.
- Session lasts 8 h, rolling (each request extends it). 401 means "not logged in / expired" → send the user to the login page.
- Production: cookie is `SameSite=None; Secure`, so the API must be on HTTPS and `FRONTEND_URL` set to the real frontend origin.

### CSRF (mandatory for POST / PUT / PATCH / DELETE)

1. On app start call `GET /auth/csrf` → `{ "csrfToken": "..." }`. Keep the token in memory.
2. Send header `X-CSRF-Token: <token>` on **every** POST/PUT/PATCH/DELETE — including `login`, `register`, `logout`.
3. **The token changes after login** (session is regenerated). `POST /auth/login` and `GET /auth/me` return a fresh `csrfToken` — replace your stored token with it. After logout call `GET /auth/csrf` again.
4. Missing/wrong token → `403 {"error":"Invalid CSRF token"}`; wrong `Origin` → `403 {"error":"Origin not allowed"}`.
5. GET/HEAD/OPTIONS need no token.

Minimal wrapper:

```js
const API = import.meta.env.VITE_API_URL + "/api";
let csrf = null;

export async function initCsrf() {
  csrf = (
    await (await fetch(`${API}/auth/csrf`, { credentials: "include" })).json()
  ).csrfToken;
}

export async function api(path, { method = "GET", body, form } = {}) {
  const headers = {};
  if (method !== "GET") headers["X-CSRF-Token"] = csrf;
  if (body) headers["Content-Type"] = "application/json";
  const res = await fetch(API + path, {
    method,
    credentials: "include",
    headers,
    body: form ?? (body ? JSON.stringify(body) : undefined), // `form` = FormData for uploads
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok)
    throw Object.assign(new Error(data?.error ?? res.statusText), {
      status: res.status,
      data,
    });
  return data;
}
// after login: csrf = loginResponse.csrfToken
```

### Errors

All errors are JSON `{ "error": "message" }`:

| Status | Meaning                                                                                                                                                                                                                     |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | Validation failed → `{ error: "Validation failed", issues: [{ path:[...], message }] }` (map `path` to form fields), or a business rule (e.g. "The client must have an ICE number to be invoiced").                         |
| 401    | Not logged in / bad credentials.                                                                                                                                                                                            |
| 403    | Role not allowed, or CSRF/Origin failure.                                                                                                                                                                                   |
| 404    | Not found.                                                                                                                                                                                                                  |
| 409    | Conflict: duplicate (`Already exists`), still referenced (`Referenced by other records`), insufficient stock (`Insufficient stock for "X" (available N)`), over-return, over-payment of a credit. Show `error` to the user. |
| 429    | Too many login/register attempts (10 per 15 min per IP).                                                                                                                                                                    |

### Numbers, dates, enums

- **Money and quantities come back as strings** (`"21.60"`, qty `"10.000"`, rates `"20.00"`). Keep them as strings or use a decimal library; do not do float math on money. You may send numbers or numeric strings.
- Plain dates (`documentDate`, `invoiceDate`, `expenseDate`): `"YYYY-MM-DD"`.
- Timestamps (`createdAt`, `updatedAt`): look like `"2026-10-06 14:51:10.522728+00"` (not ISO). Parse with `new Date(s.replace(' ', 'T').replace(/\+00$/, 'Z'))`.
- Enums (lowercase strings): roles `admin|manager|finance|stock|cashier`; product `unit` `kg|m|unit`; document `type` `invoice|draft|delivery_note|uninvoiced|credit_note`; payment `method` `cash|cheque`; notification `type` `low_stock|info`; stock movement `type` `purchase|sale|return|adjust`.
- Percent fields (`discountPercent`, `tvaRate`) are 0–100.

---

## 4. Endpoint reference (`/api`)

Role shorthand: **admin always passes every role check**. "any" = any logged-in user.

### Auth

| Route                 | Body → Response                                                                                                                                                                          |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /auth/csrf`      | → `{ csrfToken }`                                                                                                                                                                        |
| `POST /auth/register` | `{ name, email, password (min 8), role? (default "cashier") }` → 201 user. Open for now (see §1). 409 if email taken.                                                                    |
| `POST /auth/login`    | `{ email, password }` → `{ id, name, email, role, isActive, csrfToken }` and sets `sid` cookie. 401 `Invalid email or password` (same for unknown email / wrong password / deactivated). |
| `POST /auth/logout`   | → `{ ok: true }`                                                                                                                                                                         |
| `GET /auth/me`        | → user + `csrfToken`; 401 if no session. Use on app load to restore the session and get the token.                                                                                       |

User object: `{ id, name, email, role, isActive }`.

### Users — admin only

- `GET /users` → `User[]`
- `PATCH /users/:id` `{ name?, role?, isActive?, password? (min 8) }` → user. An admin cannot deactivate/demote themself (400).

### Company (single row, used on every PDF)

- `GET /company` (any) → company object or `null` if never saved.
- `PUT /company` (admin) body: required `companyName`, `phoneNumber`, `address`; optional `email`, `businessLicense`, `taxIdNumber`, `commercialRegister`, `socialSecurityNo`, `commonBusinessId` (ICE), `defaultTvaRate` (0–100). → company. Required three must be sent on every PUT.
- `POST /company/logo` (admin) multipart field **`image`** (png/jpg/webp/gif, ≤ 2 MB). 409 until the company is saved once. → company with `logoPath`.
- Company fields: `id, companyName, phoneNumber, email, address, businessLicense, taxIdNumber, commercialRegister, socialSecurityNo, commonBusinessId, logoPath, defaultTvaRate, updatedAt`.
- **Use `defaultTvaRate` to pre-fill each sale line's TVA** (the server falls back to it only when a line omits `tvaRate`).

### Categories

- `GET /categories` (any) → `{id, name, createdAt}[]` sorted by name.
- `POST /categories` `{name}` → 201; `PATCH /categories/:id` `{name}`; `DELETE /categories/:id` → 204 (409 if it still has products). Write: manager, stock.

### Suppliers (admin, manager, finance, stock — all operations)

- `GET /suppliers?q=<company name>&activity=<text>` → `Supplier[]`; `GET /suppliers/:id`.
- `POST /suppliers` / `PATCH /suppliers/:id`: `companyName`, `contactName`, `phone1` required on create; optional `phone2`, `fax`, `address`, `activities`. `DELETE` → 204.
- Fields: `id, companyName, contactName, phone1, phone2, fax, address, activities, createdAt`.

### Client groups

- `GET /client-groups` (any); `POST`, `PATCH /:id` `{name}` (manager, finance, cashier); `DELETE /:id` (manager, finance) → 204.

### Clients

- `GET /clients?q=<name or ICE>&groupId=` (any) → `Client[]`; `GET /clients/:id`.
- `POST /clients` (manager, finance, cashier): `name` required; optional `phone`, `email`, `ice` (unique → 409), `address`, `groupId`. `PATCH /clients/:id` (same roles, partial). `DELETE /clients/:id` (manager, finance) → 204, 409 if they have documents/credits.
- Fields: `id, name, phone, email, ice, address, groupId, createdAt`.
- **An invoice requires a client with an `ice`.** The POS "quick create client" form should offer ICE.

### Products

Read: any. Write (create/patch/delete/restock/image): manager, stock.

- `GET /products?q=&barcode=&categoryId=&lowStock=true&limit=100&offset=0` — `q` matches name, barcode or reference (partial, case-insensitive); `limit` max 500.
- `GET /products/lookup/:code` — exact barcode **or** reference (POS scan/typing) → product, 404 if none.
- `GET /products/:id`; `GET /products/:id/movements` → last 200 stock movements (newest first): `{ id, productId, type, quantity (signed), unitCost, unitPrice, documentId, userId, createdAt }`.
- `POST /products` body:
  `barcode`_, `reference`_, `name`_, `purchasePrice`_, `sellingPrice`_, `categoryId`_, optional `description`, `unit` (default `unit`), `packaging`, `quantity` (opening stock, default 0), `minQtyAlert` (default 0), `quotePrice` (default 0), `supplierId`. Barcode is unique (409). → 201 product.
- `PATCH /products/:id` partial of the above **without** `quantity` (stock only changes through sales/restock/returns).
- `POST /products/:id/restock` `{ quantity (>0)*, purchasePrice?, sellingPrice?, quotePrice? }` → product. Adds stock, records a `purchase` movement (price history), updates the prices if sent.
- `POST /products/:id/image` multipart field `image` → product with `imagePath`.
- `DELETE /products/:id` → 204 (409 if used on a document).
- Product fields: `id, barcode, reference, name, description, unit, packaging, imagePath, quantity, minQtyAlert, quotePrice, purchasePrice, sellingPrice, categoryId, supplierId, createdAt, updatedAt`. **Category/supplier names are not joined** — resolve via the categories/suppliers lists.
- Low stock means `quantity <= minQtyAlert`.

### Documents (the core)

| Route                         | Roles                     | Notes                                         |
| ----------------------------- | ------------------------- | --------------------------------------------- |
| `POST /documents`             | manager, cashier          | create a sale/quote, see below                |
| `GET /documents`              | manager, finance, cashier | list/search                                   |
| `GET /documents/:id`          | same                      | full document                                 |
| `GET /documents/:id/pdf`      | same                      | `application/pdf`, inline                     |
| `POST /documents/:id/email`   | same                      | `{ to? }` → `{ sent: true, to }`              |
| `POST /documents/:id/convert` | manager, finance          | draft / delivery note / un-invoiced → invoice |
| `DELETE /documents/:id`       | manager, finance          | 204                                           |

**Create body**

```json
{
  "type": "invoice | draft | delivery_note | uninvoiced",
  "clientId": 3,
  "documentDate": "2026-10-07",
  "note": "optional",
  "lines": [
    { "productId": 1, "quantity": 2, "discountPercent": 10, "tvaRate": 20 }
  ],
  "payments": [
    { "method": "cash", "amount": 10 },
    { "method": "cheque", "amount": 5, "chequeNumber": "CH123", "bank": "ACME" }
  ]
}
```

- Only `type` and `lines` are required. `quantity` may be fractional (kg, m).
- **Prices come from the server** (selling price; drafts use quote price when set). Do not send prices — they are ignored. Show totals in the UI as a _preview_; the response is authoritative.
- **Totals math (for the preview):** per line `subtotal = qty × price × (1 − disc/100)`, `tva = subtotal × tvaRate/100`, each rounded to cents; document totals are the sums.
- **Payments → credit.** Whatever part of `total` is not covered by `payments` becomes a **credit** (money the client owes). Pure credit sale = `payments: []`; cash + credit = a partial payment. A credit requires `clientId` (400 otherwise). Paying more than the total → 400. Cheque payments need `chequeNumber`.
- Rules: `invoice` requires a client **with ICE** (400). `draft` takes no payments and does not touch stock. `invoice`, `delivery_note`, `uninvoiced` decrement stock (409 with the product name if insufficient — nothing is saved). Stock below `minQtyAlert` creates a low-stock notification.
- Mapping from the old UI: "Invoice" = `invoice`; "Draft invoice (devis)" = `draft`; "Delivery note (BL)" = `delivery_note`; "Sale without invoice" = `uninvoiced`.

**Create / get response (document object)**

```json
{
  "id": 12,
  "type": "invoice",
  "number": "INV-2026-0003",
  "year": 2026,
  "seq": 3,
  "clientId": 3,
  "userId": 1,
  "documentDate": "2026-10-07",
  "subtotal": "18.00",
  "discountTotal": "2.00",
  "tvaTotal": "3.60",
  "total": "21.60",
  "relatedDocumentId": null,
  "note": null,
  "createdAt": "...",
  "client": {
    "id": 3,
    "name": "...",
    "ice": "...",
    "email": "...",
    "address": "...",
    "phone": "..."
  },
  "lines": [
    {
      "id": 1,
      "productId": 1,
      "description": "Hammer",
      "quantity": "2.000",
      "unitPrice": "10.00",
      "unitCost": "6.00",
      "discountPercent": "10.00",
      "tvaRate": "20.00",
      "lineSubtotal": "18.00",
      "tvaAmount": "3.60",
      "lineTotal": "21.60"
    }
  ],
  "payments": [
    {
      "id": 1,
      "method": "cash",
      "amount": "10.00",
      "chequeNumber": null,
      "bank": null
    }
  ],
  "credits": [
    {
      "id": 1,
      "amount": "11.60",
      "paid": "0.00",
      "balance": "11.60",
      "clientId": 3
    }
  ]
}
```

`client` is `null` for walk-in sales. `lines[].description` is the product name at the time of sale.

**List** `GET /documents?type=&clientName=&clientId=&date=YYYY-MM-DD&from=&to=&limit=100&offset=0` → document rows (no lines) each with `clientName`, newest first. Use `type=credit_note` for the returns list, `type=draft` for drafts, etc. `clientName` is a partial case-insensitive match.

**Convert** `POST /documents/:id/convert` `{ payments?: [...] }` → the same document, now an `invoice` with a **new INV number** (the old DRF/BL/UNV number is gone). Requires client with ICE. Payments are only accepted when converting a _draft_ (that is when stock is taken and the payment/credit is created); BL/un-invoiced already carry theirs.

**Delete** restocks the goods and removes the document's payments and credits. 409 if the document already has returns; credit notes cannot be deleted.

### Returns (credit notes)

`POST /returns` (manager, finance) →

```json
{
  "relatedDocumentId": 12,
  "lines": [{ "productId": 1, "quantity": 1 }],
  "refundMethod": "cash | cheque | credit",
  "chequeNumber": "",
  "bank": "",
  "note": ""
}
```

Returns the credit-note document (`type: "credit_note"`, `number: "CN-…"`). Works against an invoice, delivery note or un-invoiced sale. The server restocks, prices the lines like the original sale, and refunds:

- `cash` / `cheque`: a **negative** ledger payment.
- `credit`: first reduces what the client still owes (this document's credit, then their oldest credits); any remainder the credit can't absorb is refunded in cash (negative payment). `credit` needs a client.
- 409 `Only N of "X" can still be returned` if more than sold minus already returned.
  The UI flow from the old app: pick client → pick invoice/BL → choose lines and quantities → choose refund.

### Ledgers — cash & bank (manager, finance)

`GET /ledger?method=cash|cheque&clientName=&from=&to=&limit=200` (max 1000) → payments newest first:
`{ id, method, amount (SIGNED: negative = money out), chequeNumber, bank, documentId, supplierInvoiceId, clientId, supplierId, userId, createdAt, clientName, supplierName }`.

- "Cash" page = `method=cash`; "Bank statements" page = `method=cheque`. Search by client name = `clientName`. Date range = `from`/`to` (by `createdAt` date).
- Sales payments are positive; supplier payments, refunds are negative.

### Credits (manager, finance)

- `GET /credits?party=client|supplier&name=&open=true` → `{ id, amount, clientId, supplierId, documentId, supplierInvoiceId, createdAt, partyName, paid, balance }[]`. `open=true` hides fully-paid credits. This is the "Client credits" / "Supplier credits" pages.
- `GET /credits/:id` → credit + `paid`, `balance`, `payments: [{ id, creditId, amount, method (null = offset from a return), createdAt }]` (the partial-payment history).
- `POST /credits/:id/payments` `{ method: "cash"|"cheque", amount, chequeNumber?, bank? }` → 201 credit with new `paid`/`balance`. Amount above the remaining balance → 409. For a client credit this adds money to the ledger; for a supplier credit it is money out.

### Supplier invoices (admin, manager, finance, stock)

- `POST /supplier-invoices` `{ supplierId*, reference*, total*, invoiceDate?, payments?: [{method, amount, chequeNumber?, bank?}] }` → 201. Paid parts are cash/cheque out of the ledger; the unpaid rest becomes a **supplier credit**. (cash / cheque / credit / mixed like sales.)
- `GET /supplier-invoices?supplierId=&from=&to=`; `GET /supplier-invoices/:id` → `{ ...invoice, payments, credits }`.
- This does **not** change product stock — stock comes in through `POST /products/:id/restock`.

### Expenses ("charges") — manager, finance

- `POST /expenses` `{ description*, amount*, expenseDate? }` → 201; `GET /expenses?date=&from=&to=`; `DELETE /expenses/:id` → 204.

### Dashboard — manager, finance (stock/cashier get 403, so hide the page for them)

- `GET /dashboard/summary?from=&to=` (default: current month) → `{ from, to, totalSales, unitsSold, grossProfit, expenses, netProfit }`. Sales are revenue before TVA, net of returns; profit uses the cost snapshot stored on each sale line, so changing a product's cost later does not rewrite history.
- `GET /dashboard/chart?year=2026` → 12 entries `{ month: "2026-01", sales, profit }`.

### Notifications — manager, stock, finance

- `GET /notifications` → unread, newest first (`?all=true` for everything): `{ id, type, message, productId, isRead, createdAt }`. Created automatically when stock falls to/below the product's `minQtyAlert` (one unread per product).
- `PATCH /notifications/:id/read`; `POST /notifications/read-all` → `{ ok: true }`.
- The dashboard notification bell should poll this (no websockets).

### Files (images)

- `GET /files/:name` (any logged-in user) — `name` is the `imagePath` / `logoPath` stored on products/company. Never public.
- A plain `<img src="API/api/files/x.png">` from another origin **does not send the cookie** unless you add `crossOrigin="use-credentials"`; the alternative is `fetch(url, { credentials: 'include' })` → `blob()` → `URL.createObjectURL`. Use one of these everywhere you show product images or the logo.
- PDFs open fine in a new tab / iframe because the browser sends the cookie for top-level navigation; for `fetch`/blob downloads include `credentials: 'include'`.

---

## 5. Who can see/do what (use for route guards + sidebar)

| Area                                           | admin | manager |      finance       |    stock    |     cashier      |
| ---------------------------------------------- | :---: | :-----: | :----------------: | :---------: | :--------------: |
| Users admin, company write                     |  ✅   |   ❌    |         ❌         |     ❌      |        ❌        |
| Dashboard + notifications                      |  ✅   |   ✅    | ✅ (dash + notifs) | notifs only |        ❌        |
| Products / categories write, restock, image    |  ✅   |   ✅    |        read        |     ✅      |  read + lookup   |
| Suppliers + supplier invoices                  |  ✅   |   ✅    |         ✅         |     ✅      |        ❌        |
| Clients + groups                               |  ✅   |   ✅    |         ✅         |    read     | create/edit/read |
| Create sales (invoice, draft, BL, un-invoiced) |  ✅   |   ✅    |         ❌         |     ❌      |        ✅        |
| View/search/PDF/email documents                |  ✅   |   ✅    |         ✅         |     ❌      |        ✅        |
| Convert, delete documents, returns             |  ✅   |   ✅    |         ✅         |     ❌      |        ❌        |
| Ledgers, credits, expenses                     |  ✅   |   ✅    |         ✅         |     ❌      |        ❌        |

Redirect after login suggestion (old app: admin → dashboard, worker → sales): admin/manager/finance → dashboard; cashier → sales (POS); stock → products. Treat the server as the authority: a 403 should show "not allowed", not crash.

---

## 6. Screen → endpoints map (old app sections, new API)

| Screen                                                         | Endpoints                                                                                                                             |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Login                                                          | `GET /auth/csrf`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`                                                             |
| Dashboard                                                      | `GET /dashboard/summary`, `GET /dashboard/chart`, `GET /notifications`                                                                |
| POS / Sales                                                    | `GET /products/lookup/:code`, `GET /products?q=`, `GET /clients?q=`, `POST /clients`, `GET /company` (default TVA), `POST /documents` |
| Sales / Invoices / Drafts / Un-invoiced / Delivery notes lists | `GET /documents?type=&clientName=&date=`, `GET /documents/:id`, `/pdf`, `/email`, `/convert`, `DELETE`                                |
| Returns + list                                                 | `GET /clients`, `GET /documents?clientId=&type=invoice`, `POST /returns`, `GET /documents?type=credit_note`                           |
| Charges                                                        | `GET/POST/DELETE /expenses`                                                                                                           |
| Products                                                       | `GET/POST/PATCH/DELETE /products`, `/restock`, `/image`, `/movements`, categories CRUD                                                |
| Clients + groups + client credits                              | `/clients`, `/client-groups`, `GET /credits?party=client`, `POST /credits/:id/payments`                                               |
| Suppliers + supplier invoices + supplier credits               | `/suppliers`, `/supplier-invoices`, `GET /credits?party=supplier`                                                                     |
| Bank statements / Cash                                         | `GET /ledger?method=cheque` / `?method=cash`                                                                                          |
| Settings                                                       | `GET/PUT /company`, `POST /company/logo`, `/users` (admin)                                                                            |

---

## 7. Frontend implementation notes

- Create `VITE_API_URL` once; one `api()` wrapper (see §3); bootstrap = `initCsrf()` then `GET /auth/me` (401 → login page; success → store `csrfToken` it returns).
- Keep a role-based route guard and sidebar built from §5.
- POS: scan/type barcode → `lookup`; show `quantity` from the product as the stock hint; payment UI = cash / cheque / credit / cash+credit (credit = leave the remainder unpaid, requires a client); invoice requires client with ICE (check `client.ice` before submitting and prompt to add it); surface 409 stock errors verbatim.
- After create/convert/return, refetch product lists (stock changed) and notifications.
- For a document print/preview, open `/documents/:id/pdf` in a new tab; email via `/documents/:id/email` (dev emails land in Mailpit, http://localhost:8025).
- Show money with `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })` on the string value.
- Developing against the API without UI: `tests/*.test.ts` in the backend contain working request examples for every flow (supertest).
- Anything that looks missing in the API (cost hiding, custom price, pagination, user delete, document edit) → tell the user; backend changes are done in the backend project/session, not here.

Resume this session with:
claude --resume "managingstock-frontend-rebuild"

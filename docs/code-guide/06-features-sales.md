# 06. Screens: sign-in, dashboard, POS, documents, returns (`src/features/*`)

Each folder under `src/features/` is one screen (plus its helpers). Screens are lazy-loaded and default-export a page component (login and setup are loaded directly because they are small).

## `features/auth/LoginPage.tsx`
Two-column sign-in page: a navy brand panel (desktop only) and the form. After a successful login it goes to the page you originally wanted (`state.from`) or to your role's home (`homeFor`). It shows: the backend error message if credentials fail (the wording comes from the API layer, including "too many attempts"), a **server-unreachable** banner with "Try again" (`serverDown`), and a **session ended** notice (`sessionExpired`). In demo mode it shows the Demo badge and lazy-loads `DemoPanel`; in real mode with `ENABLE_FIRST_ADMIN_SETUP` it shows "First time here? Create the first admin". If you are already signed in it redirects away.

## `features/auth/DemoPanel.tsx`
Demo-mode only: one button per role (fills the email and the shared demo password) and "Reset demo data" (wipes the mock database and reloads). It imports the seed file, so `LoginPage` loads it lazily and only in demo mode, which keeps all demo code out of real builds.

## `features/auth/SetupPage.tsx` (`/setup`)
Real-mode, first-run page. Form: name, email, password (min 8), confirm. Submits `POST /auth/register` with `role: 'admin'`, then logs in and goes to the dashboard. A 409 shows "already registered". Remove it with `ENABLE_FIRST_ADMIN_SETUP = false` once your admin exists.

## `features/dashboard/DashboardPage.tsx`
For admin, manager, finance.
- Period tabs (this month / last month / this year) drive `GET /dashboard/summary?from&to`, shown as five stat cards: sales (with units sold), gross profit, expenses, net profit, and "owed by clients" (sum of open client credits from `/credits`).
- A bar chart (Recharts) of monthly sales vs gross profit for a chosen year (`/dashboard/chart`). It has a legend, tooltips, recessive grid lines, compact currency axis labels, and a **Table** toggle that shows the same numbers as a table (an accessible alternative to the chart).
- Side panels: low-stock products (`/products?lowStock=true`) and the latest documents (only if the role may view documents).
Dates for the periods are computed locally in `rangeDates`.

## `features/pos/PosPage.tsx`: the till
The most interactive screen. Layout: product search and cart on the left, client/totals/payment on the right (stacked on phones).
- **Sale type** tabs: Invoice, Sale without invoice, Delivery note, Draft quote (maps to the API types `invoice | uninvoiced | delivery_note | draft`).
- **Scan/search box** (auto-focused): typing shows up to 8 matches (`/products?q=`). Pressing Enter first tries an exact barcode/reference lookup (`/products/lookup/:code`, what a barcode scanner does) and adds the product; if not found it shows "No product matches". After adding, the box clears and refocuses for the next scan. Adding the same product again increases its quantity.
- **Cart lines**: quantity stepper (steps of 1 for units, 0.5 for kg/m, typing any value), discount %, tax % (pre-filled from the company's default tax rate), line total, remove button, and a red warning if the quantity exceeds stock.
- **Draft price**: the unit price on each line is the product's selling price, except for **drafts** where the quote price is used when it is set (the backend rule); a small **Quote price** label appears on the line when the draft price differs.
- **Client picker** (`ClientPicker`), a date field, running totals (`docTotals`, marked as a preview because the server is authoritative), a note.
- **Payment** (`PaymentFields`) for non-drafts. The Complete button stays disabled with a visible reason when: the cart is empty or a quantity is zero, it is an invoice without a client or whose client has no Tax ID (with an "Add Tax ID" button that opens the client form), a quantity exceeds stock, or the payment is invalid.
- **Submit**: `POST /documents` with only IDs, quantities, discount, tax and payments (never prices; the server prices lines). Server errors (such as insufficient stock) are shown verbatim under the form and as a toast.
- **`DoneModal`** after success: document number and total, credit balance if part was left unpaid, buttons for Print/PDF and Email (if the client has an email), and "New sale" which resets the screen.

## `features/pos/PaymentFields.tsx`
Reusable payment input used by the POS, by "convert draft", and by supplier invoices. State is `{ cash, cheque, chequeNumber, bank }`. Quick buttons: Full cash, Full cheque, On credit. Shows the remaining amount ("becomes client/supplier credit"). Exports helpers: `toPayments` (state -> API payments, skipping zeros), `remainingOf`, and `payProblem` (returns a translated message for: overpaying, missing cheque number, or leaving a balance when there is no client/supplier).

## `features/documents/DocumentsPage.tsx`
For manager, finance, cashier (admin too).
- Tabs per type (Invoices, Drafts, Delivery notes, No invoice), search by client name, date filter, and Previous/Next paging (25 per page; it asks the API for 26 to know if a next page exists).
- Clicking a row opens `DocModal` (exported; also used by Returns): header facts (date, client, Tax ID), line table, totals, payment/credit badges, note. Buttons: **Print/PDF** (`openPdf`), **Email** (`POST /documents/:id/email`, disabled without a client email), and for roles that may manage documents (`convertDelete`): **Convert to invoice** and **Delete**. Converting a draft asks for payment (stock is taken at that moment); converting a delivery note or un-invoiced sale only needs the client to have a Tax ID. Delete asks for confirmation and explains that goods return to stock.

## `features/returns/ReturnsPage.tsx`
For manager and finance. Lists credit notes (`type=credit_note`; click one to open it) and a **New return** wizard (`NewReturn`) with four steps: (1) optional client, (2) choose the original sale (fetches invoices, delivery notes and un-invoiced sales for that client), (3) enter return quantities per line (the sold quantity is shown; the server enforces "Only N can still be returned"), (4) choose the refund: cash, cheque (number/bank) or **reduce client credit** (needs a client; any excess is refunded in cash by the server). Submits `POST /returns`.

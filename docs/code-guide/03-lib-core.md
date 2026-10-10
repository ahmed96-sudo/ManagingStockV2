# 03. Shared building blocks (`src/lib/*`, `src/locales/en.ts`)

Small, mostly dependency-free modules used all over the app. (The API layer is in `04-api-layer.md`.)

## `src/lib/types.ts`
TypeScript descriptions of everything the API sends or receives: `Role`, `Unit`, `DocType`, `PayMethod`, `User`, `Company`, `Category`, `Supplier`, `Client`, `Product`, `StockMovement`, documents (`Doc`, `DocLine`, `DocPayment`, `DocCredit`, `DocRow`), inputs (`DocCreateInput`, `PaymentInput`), `LedgerRow`, `Credit`, `CreditDetail`, `SupplierInvoice`, `Expense`, `Notification`, `DashSummary`, `ChartPoint`, `Me`.
- Money, quantities and percentages are typed `Dec = string` because the backend sends them as strings (never floats).
- `ApiError` (a real class) carries `status` and optional validation `issues`. It lives here, not in the API folder, so any file can `instanceof`-check it without importing the API layer. Status `0` means "could not reach the server".
These are types only (erased at build time) except `ApiError`.

## `src/lib/locale.ts`
The single place for language settings: `lang: 'en'`, `intl: 'en-US'` (used by `Intl` formatters), `dir: 'ltr'`, `currency: 'USD'`. `applyLocaleToDocument()` copies lang/dir onto `<html>`. For Arabic later you change these values and add a dictionary; money and date formatting follow automatically.

## `src/lib/i18n.ts`
`t(key, params?)` returns the text for a key from `locales/en.ts`, replacing `{name}` placeholders (`t('doc.emailed', { to })`). Keys are type-checked: a typo is a compile error. `setDictionary()` is the hook for swapping in another language. No i18n library is used on purpose until a second language exists.

## `src/locales/en.ts`
The dictionary: about 380 English strings grouped by prefix (`common.`, `nav.`, `login.`, `dash.`, `pos.`, `pay.`, `doc.`, `products.`, `clients.`, `suppliers.`, `credits.`, `ledger.`, `expenses.`, `notif.`, `users.`, `settings.`, `error.`, `demo.`, `setup.`). Declared `as const satisfies Record<string, string>` so keys are literal types. A new language is a file with the same keys. Terminology note: the backend field `ice` appears as **"Tax ID"** and `tva` as **"Tax"** in the UI.

## `src/lib/money.ts`
Exact decimal maths on strings.
- `toCents` / `fromCents`: string <-> `BigInt` cents (rounds half up). Everything else is built on these.
- `addMoney`, `subMoney`, `cmpMoney`, `isPositive`: safe arithmetic/comparison.
- `lineTotals(line)`: mirrors the server formula (subtotal = qty x price x (1 - discount%), tax = subtotal x rate%, each rounded to cents) using integer maths: quantities in thousandths, discounts/rates in hundredths of a percent.
- `docTotals(lines)`: sums per-line rounded values, exactly like the server, so the POS preview matches the saved document.
- `formatMoney(value)`: display only, via `Intl.NumberFormat` using `locale.ts` (so `$1,234.50` today). `formatQty` formats quantities (up to 3 decimals).
The mock backend uses the same functions to compute totals, which is why preview and result agree.

## `src/lib/dates.ts`
- `parseTs`: turns the backend's odd timestamp (`2026-10-06 14:51:10.522728+00`) into a `Date`.
- `today()`: local `YYYY-MM-DD` (used as the default document date).
- `formatDate`, `formatDateTime`, `monthLabel`: display helpers via `Intl`. Plain `YYYY-MM-DD` dates are parsed as local midnight to avoid time-zone off-by-one days.
- `nowTs()`: produces a backend-style timestamp (used by the mock).

## `src/lib/permissions.ts`
The role matrix from the handoff document (section 5) as data. `Area` names a capability (`dashboard`, `pos`, `documents`, `productsWrite`, `finance`, ...); each area lists the roles allowed. `can(role, area)` returns true for **admin always**, otherwise only listed roles; `users` and `settings` list nobody so they are admin-only. `homeFor(role)`: where to land after login (cashier -> `/pos`, stock -> `/products`, everyone else -> `/`). Used by the sidebar, bottom bar, route gates and by screens that show/hide buttons (e.g. "Add product"). The tests check this table against the matrix row by row.

## `src/lib/theme.ts`
Light/dark/auto handling. `getTheme()` reads the saved choice from `localStorage` (wrapped in try/catch because storage can be unavailable); `setTheme()` saves it and sets or removes `data-theme` on `<html>`. The colours themselves are in `styles/index.css`.

## `src/lib/useAsync.ts`
- `useAsync(fn, deps)`: runs an async function on mount and whenever `deps` change. Returns `{ data, error, loading, reload }`. It ignores results from stale runs (the `live` flag), uses React's `useEffectEvent` so `fn` can always see fresh values without being a dependency, and **keeps the previous data while refetching** (no flicker when you type in a search box). Note: `loading` is true only until the first result arrives; later refetches update silently.
- `useDebounced(value, ms)`: returns a value that updates only after typing pauses (250 ms by default); used by every search box.

## `src/lib/useAction.ts`
`useAction()` is the standard way to run a change (create/update/delete). `run(fn, successMessage?)` sets `busy`, shows a success toast, and on failure shows an error toast. If the server returned validation `issues` (HTTP 400), they are converted to an `errors` object keyed by field name so forms can show messages under the right input. It returns `{ ok: true, data }` or `{ ok: false }` so callers can continue (close the dialog, reload the list) only on success.

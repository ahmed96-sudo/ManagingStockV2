# 08. Screens: credits, cash & bank, expenses, notifications, users, settings

## Credits (`features/credits/CreditsPage.tsx`)
For admin, manager, finance. Tabs: **Client credits** (money clients owe you) and **Supplier credits** (what you owe). A summary card shows the total of the listed balances and the number still open; filters: search by name and "Open only" (default on). The table shows party, date, amount, paid, balance (or "Settled"). Opening a credit (`CreditModal`) shows amount/paid/balance, a **payment form** (cash or cheque with number/bank; amount cannot exceed the balance; "Full balance" shortcut) that calls `POST /credits/:id/payments`, and the **payment history** (payments created by returns appear as "Return offset"). Client payments add money to the ledger; supplier payments take it out.

## Cash & bank (`features/ledger/LedgerPage.tsx`)
For admin, manager, finance. Tabs: **Cash** and **Bank (cheques)** from `GET /ledger?method=`. Filters: client name and a from/to date range. Three tiles (Money in, Money out, Net) are computed from the loaded rows; positive amounts are green and negative (supplier payments, refunds) red. The reference column shows cheque number and bank, or whether it came from a sale or a supplier invoice. The API returns at most 200 rows; a note appears if you hit that limit.

## Expenses (`features/expenses/ExpensesPage.tsx`)
For admin, manager, finance. A form at the top (description, amount, date; add button enabled only with a description and an amount above zero), a date range (defaults to the start of the current month), a total tile, and a list with delete (confirm). Uses `POST/GET/DELETE /expenses`. Expenses feed the dashboard's expenses and net profit.

## Notifications (`features/notifications/NotificationsPage.tsx`)
For admin, manager, finance, stock. Unread/All tabs, "Mark all read", per-item "Mark read" and a link to Products for low-stock alerts. The same data feeds the bell in the top bar. The backend creates a low-stock notification automatically when stock falls to the alert level.

## Users (`features/users/UsersPage.tsx`)  (admin only)
Table of users (name, email, role badge, active/inactive; you are marked "(you)"). **New user** calls `POST /auth/register` with the chosen role (password at least 8 characters). **Edit** calls `PATCH /users/:id` for name, role, active flag and an optional new password. You cannot change your own role or deactivate yourself (the form disables those controls, and the server also refuses). There is no user delete (the backend has none); deactivate instead.

## Settings (`features/settings/SettingsPage.tsx`)  (admin only)
Company details used on every document: name, phone, email, address, tax number, business ID, licence, commercial register, social security number and the **default tax rate** (pre-filled on each POS line). Name, phone and address are required (the backend demands them on every save). The page loads the company, then renders `SettingsForm` keyed by the saved timestamp so the form resets to the saved values after each save (a pattern that avoids setting state inside an effect). The logo uploads separately (`POST /company/logo`, PNG/JPG/WebP/GIF up to 2 MB) and is disabled until the company has been saved once, matching the backend rule.

# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
React 19 + TypeScript, Vite, Tailwind CSS 4, react-router, Vitest. Mock-first: all data goes through one `src/lib/api` module so the real Express backend can replace the mock later. (Decided by the user; inferred from the brief, not interviewed.)

## Users
Staff of a small shop, one company per deployment, five roles: admin, manager, finance, stock, cashier. Cashiers ring up sales at a till (often tablet or phone, barcode scanning); stock staff manage products and restocking; finance and managers review sales, credits, cash/bank ledgers and expenses; admin manages users and company settings.

## Product Purpose
A small ERP front end for a shop: products and stock, clients and suppliers, sales documents (invoice, draft quote, delivery note, un-invoiced sale, credit note), payments and credits, cash and bank ledgers, expenses, and a dashboard. Success is a cashier completing a sale in seconds and a manager seeing the month at a glance.

## Positioning
A small-business ERP that is role-aware: each role sees only the sections it may use.

## Operating Context
English UI and USD today. The product was first built for a Moroccan client; "ICE" is shown as "Tax ID" and TVA as "Tax" in the UI (API field names unchanged). Arabic (RTL) with possibly different currency is a planned future audience, so no hard-coded strings or currency and RTL-safe layout. Backend: Express session cookie + CSRF, see `FRONTEND_HANDOFF.md`. Future features are tracked in `theThingsAskedForProject.txt` (supplier credit pages, bank accounts, daily safe, employees with commission/deduction/bonus, partners, stock quantity pages, accounts per role).

## Capabilities and Constraints
Responsive from phone to desktop: sidebar on desktop, bottom tab bar on mobile. Server computes all totals; the UI shows a preview. Money is handled as strings, never float math. Backend gaps (cost hiding, custom price, pagination, user delete, document edit) are flagged, not worked around.

## Brand Commitments
Keep the navy (#43546d family) and cyan (#00E5FF family) identity; clean modern SaaS look built on it. Existing product name in the old UI was "KingStock"; the new name is undecided (using "ManagingStock").

## Evidence on Hand
`FRONTEND_HANDOFF.md` (API contract), `theThingsAskedForProject.txt` (wishlist). No real data, logos or testimonials; demo data is mock-only.

## Product Principles
1. The till is the fastest path: sales never take more than a few taps.
2. Show only what the role may use; the server stays the authority.
3. Money is exact: strings in, strings out, server totals win.
4. Ready for other languages and currencies without rewrites.

## Accessibility & Inclusion
Keyboard operable, visible focus, 4.5:1 text contrast, touch targets for till use, RTL-safe layout.

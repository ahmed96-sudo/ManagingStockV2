# Legacy notes (old JS frontend, removed in the TypeScript rebuild)

The old code is still in git history (commit `9786a54`, branch `main` of the original repo). Only the logic worth remembering:

## Sales / POS (`Sales.jsx`)
- Add-line form: barcode OR reference + quantity + optional discount (flat amount in the old UI; the new API uses `discountPercent`). Barcode wins if both typed. Qty is required.
- Old totals: price x qty - discount, then a hard-coded 14% fee. New API: per-line `tvaRate`, server computes totals.
- "Regelment" (payment) popup: cash vs cheque (cheque shows bank + cheque number), plus a "credit/partial" checkbox. New flow: cash / cheque / credit / mixed, remainder becomes a client credit (needs client).
- Quick "new client" popup inside the sale. New flow: same, with Tax ID (`ice`) because invoices need it.

## Products (`Addproduct.jsx`)
- Unit is kg / m / unit (old UI offered Kg/M), plus `Min QTY Alert` -> low-stock notification.

## Lists
- Every list (invoices, drafts, un-invoiced, delivery notes, sales) searched by date or by client name. New API: `?date=`, `?clientName=`, `?from=&to=`.
- Printable docs (`Factur/Avoire/Devis/Bl`) read the id from the URL (`pathname.substr(8)`) and rendered HTML. New: server PDF at `/documents/:id/pdf`.

## Old terms -> new terms
facture = invoice, devis = draft quote, BL = delivery note, avoire = credit note / return, sans facture = un-invoiced sale, charges = expenses, reglement = payment, ICE = Tax ID, TVA = tax.

## Wishlist
`theThingsAskedForProject.txt` is kept in the repo root: supplier credit pages, client credit checkboxes, bank accounts, daily safe (charges auto-deducted), employees (commission / deduction / bonus), partners, stock quantity pages, accounts per role. Not part of the current rebuild; the structure (`src/features/*`) is meant to take these later.

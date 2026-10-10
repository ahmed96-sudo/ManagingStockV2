# 07. Screens: products, clients, suppliers

## Products (`features/products/`)

### `ProductsPage.tsx`
For everyone who may read products (admin, manager, finance, stock, cashier); write actions appear only for roles with `productsWrite` (admin, manager, stock).
- **Filters**: search (name, barcode or reference, debounced), category, "Low stock only". Paging with Previous/Next, 25 per page.
- **Table/cards**: image + name + reference/barcode, category, stock (with a "Low" badge when `quantity <= minQtyAlert`, plus the unit), cost, selling price. The **Cost** column is shown only to roles that manage products or finance, so cashiers do not see it. (UI-only: the backend still returns `purchasePrice` to every role.)
- **Row actions**: History (stock movements), Restock, Edit, Delete (confirm; refused by the server with 409 if the product is on a document).
- **Header buttons**: Categories (manage them) and Add product (disabled until a category exists, with a tooltip).
- **`RestockModal`**: add quantity and optionally new cost/selling prices (blank keeps current), `POST /products/:id/restock`. This is the only way stock goes up besides returns.
- **`HistoryModal`**: last stock movements (`/products/:id/movements`): type (Restock/Sale/Return/Adjustment), signed quantity (green/red), cost, time.
- **`CategoriesModal`**: add, rename inline, delete categories (the server returns 409 if a category still has products).
- Exports `isLow(product)`.

### `ProductForm.tsx`
Create/edit dialog. Fields: name, barcode, reference, category, supplier (optional), unit (unit/kg/m; quantity inputs allow decimals for kg/m), packaging, cost price, selling price, quote price (hint: used on drafts), low-stock alert level, **opening stock (create only; stock can never be edited directly afterwards)**, image (optional file chosen here and uploaded after the product is saved with `POST /products/:id/image`), description. Save is disabled until the required fields are filled; server validation errors appear under the matching field (e.g. duplicate barcode -> 409 toast).

## Clients (`features/clients/`)

### `ClientsPage.tsx`
Search by name or Tax ID, filter by group. Shows name, Tax ID (or a "No Tax ID" warning badge), group, phone, email. Roles with `clientsWrite` (manager, finance, cashier, admin) can add/edit and manage **Groups** (a small dialog to add/delete groups); `clientsDelete` (manager, finance, admin) can delete (the server refuses clients with documents or credits). Stock staff see the list read-only.

### `ClientForm.tsx`
Create/edit dialog (name, Tax ID, group, phone, email, address). Reused by the POS: with `taxIdRequired` the Tax ID becomes mandatory and focused, which is how "Add Tax ID" works when you try to invoice a client who has none. Returns the saved client via `onSaved`.

### `ClientPicker.tsx`
The client chooser used in the POS and in Returns. Shows the chosen client (with their Tax ID or a warning) with a clear button; otherwise a "Walk-in customer" row with "Choose client", which expands into a search list (`/clients?q=`), and a "New client" button when the role may create clients.

## Suppliers (`features/suppliers/SuppliersPage.tsx`)
For admin, manager, finance, stock. Two tabs:
- **Suppliers**: search by company, add/edit (`SupplierForm`: company, contact, phones, fax, address, activities; company/contact/phone are required) and delete (the server refuses suppliers that have invoices or products).
- **Invoices**: list of supplier purchase invoices (reference, supplier, date, total) filterable by supplier, and **New supplier invoice** (`InvoiceForm`): supplier, reference, total, date, and how much was paid now using `PaymentFields` in supplier mode. Whatever is unpaid becomes a **supplier credit** (shown under Credits). Note this does not change product stock; stock comes in through Restock.

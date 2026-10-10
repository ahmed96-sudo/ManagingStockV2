/** English UI strings. A new language is a file with the same keys (see lib/i18n.ts). Currency/date formats live in lib/locale.ts. */
export const en = {
  // common
  'common.add': 'Add', 'common.address': 'Address', 'common.cancel': 'Cancel', 'common.clear': 'Clear', 'common.close': 'Close',
  'common.confirm': 'Confirm', 'common.delete': 'Delete', 'common.deleted': 'Deleted', 'common.edit': 'Edit', 'common.email': 'Email',
  'common.error': 'Something went wrong', 'common.loading': 'Loading…', 'common.next': 'Next', 'common.noResults': 'No results',
  'common.none': 'None', 'common.page': 'Page {n}', 'common.phone': 'Phone', 'common.prev': 'Previous', 'common.remove': 'Remove',
  'common.retry': 'Retry', 'common.save': 'Save', 'common.saved': 'Saved', 'common.search': 'Search', 'common.skip': 'Skip to content',
  'common.viewAll': 'View all',

  // navigation
  'nav.main': 'Main navigation', 'nav.more': 'More',
  'nav.dashboard': 'Dashboard', 'nav.pos': 'New sale', 'nav.documents': 'Documents', 'nav.returns': 'Returns', 'nav.products': 'Products',
  'nav.suppliers': 'Suppliers', 'nav.clients': 'Clients', 'nav.credits': 'Credits', 'nav.ledger': 'Cash & bank', 'nav.expenses': 'Expenses',
  'nav.users': 'Users', 'nav.settings': 'Settings',
  'nav.group.overview': 'Overview', 'nav.group.sell': 'Sell', 'nav.group.inventory': 'Inventory', 'nav.group.people': 'People',
  'nav.group.finance': 'Finance', 'nav.group.admin': 'Admin',
  'theme.title': 'Theme', 'theme.light': 'Light', 'theme.dark': 'Dark', 'theme.system': 'Auto',
  'user.menu': 'Account menu', 'user.signOut': 'Sign out',
  'role.admin': 'Admin', 'role.manager': 'Manager', 'role.finance': 'Finance', 'role.stock': 'Stock', 'role.cashier': 'Cashier',
  'forbidden.title': 'You do not have access to this page', 'forbidden.hint': 'Your role cannot open this section. Ask an admin if you need access.',
  'notFound.title': 'Page not found', 'notFound.hint': 'The page you are looking for does not exist.',

  // login
  'login.title': 'Sign in', 'login.hint': 'Use your work email and password.', 'login.email': 'Email', 'login.password': 'Password',
  'login.submit': 'Sign in', 'login.serverDown': 'Cannot reach the server. Check your connection or that the backend is running.', 'login.retry': 'Try again',
  'login.sessionExpired': 'Your session ended. Please sign in again.', 'login.firstTime': 'First time here?', 'login.createAdmin': 'Create the first admin',
  'login.headline': 'Run your shop from one clean screen.', 'login.sub': 'Sales, stock, clients, suppliers and cash in one place, with the right tools for each role.',
  'login.point1': 'A sale in a few taps, barcode ready', 'login.point2': 'Each role only sees what it needs', 'login.footer': 'ManagingStock',
  'login.demo': 'Demo mode', 'login.demoHint': 'No backend connected. Pick a role; the password is {password}.', 'login.resetDemo': 'Reset demo data',

  'error.network': 'Cannot reach the server. Check your connection and try again.', 'error.forbidden': 'You are not allowed to do that.',
  'error.tooMany': 'Too many attempts. Please wait a few minutes and try again.', 'error.server': 'The server had a problem. Please try again in a moment.',
  'demo.badge': 'Demo mode', 'demo.badgeHint': 'Sample data in your browser. Nothing is sent to a server.',
  'setup.title': 'Create the first admin', 'setup.hint': 'This account manages users and company settings. Registration should be locked on the server afterwards.',
  'setup.name': 'Full name', 'setup.confirm': 'Confirm password', 'setup.mismatch': 'Passwords do not match.', 'setup.submit': 'Create admin and sign in', 'setup.back': 'Back to sign in',
  'setup.exists': 'That email is already registered. Sign in instead.',

  // dashboard
  'dash.subtitle': 'Today is {date}', 'dash.range': 'Period', 'dash.thisMonth': 'This month', 'dash.lastMonth': 'Last month', 'dash.thisYear': 'This year',
  'dash.sales': 'Sales', 'dash.gross': 'Gross profit', 'dash.expenses': 'Expenses', 'dash.net': 'Net profit', 'dash.owed': 'Owed by clients',
  'dash.owedHint': 'Open credits', 'dash.units': '{n} units sold', 'dash.chartTitle': 'Sales and profit by month', 'dash.year': 'Year', 'dash.month': 'Month',
  'dash.showTable': 'Table', 'dash.showChart': 'Chart', 'dash.chartAria': 'Bar chart of monthly sales and gross profit for {year}',
  'dash.lowStock': 'Low stock', 'dash.stockOk': 'Stock levels look fine', 'dash.recent': 'Recent documents',

  // documents / sales
  'type.invoice': 'Invoice', 'type.draft': 'Draft quote', 'type.delivery_note': 'Delivery note', 'type.uninvoiced': 'Sale without invoice', 'type.credit_note': 'Credit note',
  'type.invoices': 'Invoices', 'type.drafts': 'Drafts', 'type.delivery_notes': 'Delivery notes', 'type.uninvoiceds': 'No invoice',
  'doc.subtitle': 'Search, print, email and convert your sales documents.', 'doc.types': 'Document type', 'doc.searchClient': 'Search by client name',
  'doc.empty': 'No documents found', 'doc.emptyHint': 'Try another filter, or create a sale.', 'doc.number': 'Number', 'doc.date': 'Date',
  'doc.item': 'Item', 'doc.qty': 'Qty', 'doc.price': 'Price', 'doc.discount': 'Discount', 'doc.tax': 'Tax', 'doc.subtotal': 'Subtotal', 'doc.total': 'Total',
  'doc.note': 'Note', 'doc.credit': 'Credit', 'doc.pdf': 'Print / PDF', 'doc.email': 'Email', 'doc.emailed': 'Sent to {to}',
  'doc.delete': 'Delete document', 'doc.deleteMsg': 'The goods go back to stock and its payments and credits are removed. This cannot be undone.',
  'doc.convert': 'Convert to invoice', 'doc.convertTitle': 'Convert {number} to an invoice', 'doc.converted': 'Converted to an invoice',
  'doc.convertDraftHint': 'Stock is taken now. Enter what the client pays; the rest becomes a credit.', 'doc.convertHint': 'The document gets a new invoice number. The client needs a Tax ID.',
  'doc.mockPdfNote': 'Demo preview. The real backend produces the PDF.',

  'pos.subtitle': 'Scan or search products, then complete the sale.', 'pos.docType': 'Sale type', 'pos.scan': 'Barcode, reference or name',
  'pos.scanPlaceholder': 'Scan a barcode or start typing…', 'pos.results': 'Matching products', 'pos.notFound': 'No product matches "{code}"',
  'pos.inStock': '{n} in stock', 'pos.emptyCart': 'The cart is empty', 'pos.emptyCartHint': 'Scan a barcode or search for a product above.',
  'pos.decrease': 'Decrease quantity', 'pos.increase': 'Increase quantity', 'pos.overStock': 'Only {n} in stock.',
  'pos.client': 'Client', 'pos.walkIn': 'Walk-in customer', 'pos.pickClient': 'Choose client',
  'pos.invoiceNeedsClient': 'An invoice needs a client.', 'pos.invoiceNeedsTaxId': 'This client needs a Tax ID to be invoiced.', 'pos.addTaxId': 'Add Tax ID',
  'pos.previewNote': 'Totals are a preview. The server calculates the final amounts.', 'pos.draftNote': 'Drafts take no payment and do not change stock.',
  'pos.complete': 'Complete sale', 'pos.saveDraft': 'Save draft', 'pos.doneTitle': 'Sale saved', 'pos.onCredit': 'On credit',
  'pos.newSale': 'New sale', 'pos.quotePrice': 'Quote price', 'pos.stockUpdated': 'Stock has been updated.',

  'pay.title': 'Payment', 'pay.method': 'Method', 'pay.cash': 'Cash', 'pay.cheque': 'Cheque', 'pay.chequeNumber': 'Cheque number', 'pay.bank': 'Bank',
  'pay.fullCash': 'Full cash', 'pay.fullCheque': 'Full cheque', 'pay.onCredit': 'On credit',
  'pay.remainingClient': 'Remaining (becomes client credit)', 'pay.remainingSupplier': 'Remaining (becomes supplier credit)',
  'pay.over': 'Payments are higher than the total.', 'pay.needCheque': 'Enter the cheque number.',
  'pay.needClient': 'Choose a client to leave the rest on credit.', 'pay.needSupplier': 'Choose a supplier.',
  'method.cash': 'Cash', 'method.cheque': 'Cheque',

  // returns
  'returns.subtitle': 'Credit notes for goods brought back.', 'returns.new': 'New return', 'returns.empty': 'No returns yet', 'returns.emptyHint': 'Returned goods go back into stock automatically.',
  'returns.refunded': 'Refunded', 'returns.step1': 'Client (optional)', 'returns.step2': 'Choose the sale', 'returns.step3': 'Quantities to return', 'returns.step4': 'Refund',
  'returns.noDocs': 'No sales found.', 'returns.sold': '{n} sold', 'returns.qty': 'Return quantity for', 'returns.refundBy': 'Refund by', 'returns.asCredit': 'Reduce client credit',
  'returns.creditHint': 'Reduces what the client owes. Any extra is refunded in cash.', 'returns.submit': 'Create credit note', 'returns.done': 'Return recorded',

  // products
  'products.subtitle': 'Stock levels, prices and categories.', 'products.search': 'Search name, barcode or reference', 'products.allCategories': 'All categories',
  'products.lowOnly': 'Low stock only', 'products.new': 'Add product', 'products.edit': 'Edit product', 'products.needCategory': 'Create a category first',
  'products.categories': 'Categories', 'products.category': 'Category', 'products.categoryName': 'Category name', 'products.name': 'Name',
  'products.barcode': 'Barcode', 'products.reference': 'Reference', 'products.supplier': 'Supplier', 'products.unit': 'Unit', 'products.packaging': 'Packaging',
  'products.purchasePrice': 'Cost price', 'products.sellingPrice': 'Selling price', 'products.quotePrice': 'Quote price', 'products.quotePriceHint': 'Used on draft quotes when set.',
  'products.minAlert': 'Low-stock alert at', 'products.openingStock': 'Opening stock', 'products.image': 'Image', 'products.imageTooLarge': 'That image is too large (maximum 10 MB).', 'products.imageFailed': 'The product was saved, but the image was not uploaded: {reason}', 'products.description': 'Description',
  'products.stock': 'Stock', 'products.cost': 'Cost', 'products.price': 'Price', 'products.low': 'Low',
  'products.empty': 'No products found', 'products.emptyHint': 'Add your first product to start selling.', 'products.saved': 'Product saved',
  'products.restock': 'Restock', 'products.restocked': 'Stock added', 'products.currentStock': 'Current stock: {n}', 'products.addQty': 'Quantity to add',
  'products.newCost': 'New cost price', 'products.newPrice': 'New selling price', 'products.keepHint': 'Leave empty to keep the current price.',
  'products.history': 'History', 'products.noHistory': 'No stock movements yet.', 'products.delete': 'Delete product', 'products.deleteMsg': 'Delete "{name}"? Products used on a document cannot be deleted.',
  'unit.unit': 'unit', 'unit.kg': 'kg', 'unit.m': 'm', 'move.purchase': 'Restock', 'move.sale': 'Sale', 'move.return': 'Return', 'move.adjust': 'Adjustment',

  // clients
  'clients.subtitle': 'Customers, their Tax ID and groups.', 'clients.search': 'Search by name or Tax ID', 'clients.allGroups': 'All groups', 'clients.groups': 'Groups',
  'clients.groupName': 'Group name', 'clients.new': 'New client', 'clients.edit': 'Edit client', 'clients.name': 'Name', 'clients.taxId': 'Tax ID', 'clients.group': 'Group',
  'clients.noTaxId': 'No Tax ID', 'clients.taxIdHint': 'Needed to issue invoices.', 'clients.taxIdNeeded': 'Required for the invoice.', 'clients.saved': 'Client saved',
  'clients.empty': 'No clients found', 'clients.emptyHint': 'Add clients to sell on credit and issue invoices.', 'clients.delete': 'Delete client', 'clients.deleteMsg': 'Delete "{name}"? Clients with documents or credits cannot be deleted.',

  // suppliers
  'suppliers.subtitle': 'Who you buy from, and what you owe them.', 'suppliers.tab': 'Suppliers', 'suppliers.invoices': 'Invoices', 'suppliers.search': 'Search by company',
  'suppliers.new': 'New supplier', 'suppliers.edit': 'Edit supplier', 'suppliers.company': 'Company', 'suppliers.contact': 'Contact', 'suppliers.phone2': 'Second phone', 'suppliers.fax': 'Fax',
  'suppliers.activities': 'Activities', 'suppliers.empty': 'No suppliers found', 'suppliers.emptyHint': 'Add a supplier to record purchase invoices.',
  'suppliers.delete': 'Delete supplier', 'suppliers.deleteMsg': 'Delete "{name}"?', 'suppliers.allSuppliers': 'All suppliers', 'suppliers.newInvoice': 'New supplier invoice',
  'suppliers.reference': 'Invoice reference', 'suppliers.noInvoices': 'No supplier invoices', 'suppliers.noInvoicesHint': 'Record what you buy; unpaid amounts become supplier credits.',
  'suppliers.enterTotal': 'Enter the invoice total to set the payment.',

  // credits
  'credits.subtitle': 'Money clients owe you and money you owe suppliers.', 'credits.clients': 'Client credits', 'credits.suppliers': 'Supplier credits',
  'credits.owedToYou': 'Clients owe you', 'credits.youOwe': 'You owe suppliers', 'credits.openCount': '{n} open', 'credits.search': 'Search by name', 'credits.openOnly': 'Open only',
  'credits.amount': 'Amount', 'credits.paid': 'Paid', 'credits.balance': 'Balance', 'credits.settled': 'Settled', 'credits.collect': 'Collect', 'credits.pay': 'Pay',
  'credits.empty': 'No credits', 'credits.emptyHint': 'Credits appear when a sale or supplier invoice is not paid in full.', 'credits.paymentAmount': 'Payment amount',
  'credits.maxHint': 'Up to {n}', 'credits.record': 'Record payment', 'credits.recorded': 'Payment recorded', 'credits.fullBalance': 'Full balance',
  'credits.history': 'Payment history', 'credits.noPayments': 'No payments yet.', 'credits.offset': 'Return offset',

  // ledger / expenses
  'ledger.subtitle': 'Every payment in and out.', 'ledger.cash': 'Cash', 'ledger.bank': 'Bank (cheques)', 'ledger.in': 'Money in', 'ledger.out': 'Money out', 'ledger.net': 'Net',
  'ledger.from': 'From', 'ledger.to': 'To', 'ledger.party': 'Party', 'ledger.reference': 'Reference', 'ledger.sale': 'Sale', 'ledger.supplierInvoice': 'Supplier invoice',
  'ledger.empty': 'No payments', 'ledger.emptyHint': 'Try another date range.', 'ledger.limit': 'Showing the latest 200 payments. Narrow the dates to see others.',
  'expenses.subtitle': 'Shop costs such as rent, power and supplies.', 'expenses.description': 'Description', 'expenses.added': 'Expense added', 'expenses.total': 'Total in period',
  'expenses.empty': 'No expenses', 'expenses.emptyHint': 'Add a cost above.', 'expenses.delete': 'Delete expense', 'expenses.deleteMsg': 'Delete "{name}"?',

  // notifications
  'notif.title': 'Notifications', 'notif.subtitle': 'Low-stock alerts and updates.', 'notif.markAll': 'Mark all read', 'notif.markRead': 'Mark read', 'notif.none': 'Nothing new',
  'notif.noneHint': 'You will see low-stock alerts here.', 'notif.unread': 'Unread', 'notif.all': 'All', 'notif.viewAll': 'View all notifications', 'notif.openProducts': 'Products',
  'notif.low_stock': 'Low stock', 'notif.info': 'Info',

  // users / settings
  'users.subtitle': 'Who can sign in, and what they can do.', 'users.new': 'New user', 'users.edit': 'Edit user', 'users.empty': 'No users', 'users.role': 'Role', 'users.status': 'Status',
  'users.active': 'Active', 'users.inactive': 'Inactive', 'users.you': 'you', 'users.newPassword': 'New password', 'users.passwordHint': 'At least 8 characters.',
  'users.selfNote': 'You cannot change your own role or deactivate yourself.',
  'settings.subtitle': 'Company details used on every document.', 'settings.logo': 'Logo', 'settings.uploadLogo': 'Upload logo', 'settings.logoHint': 'PNG, JPG, WebP or GIF, up to 2 MB.',
  'settings.saveFirst': 'Save the company details first.', 'settings.logoSaved': 'Logo updated', 'settings.saved': 'Settings saved', 'settings.companyName': 'Company name',
  'settings.taxNumber': 'Tax number', 'settings.commonId': 'Business ID', 'settings.license': 'Business licence', 'settings.register': 'Commercial register', 'settings.socialSecurity': 'Social security no.',
  'settings.defaultTax': 'Default tax rate (%)', 'settings.defaultTaxHint': 'Pre-filled on every sale line.',
} as const satisfies Record<string, string>

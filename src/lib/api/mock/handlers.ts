import { ApiError } from '@/lib/types'
import type { Doc, DocCreateInput, Expense, PaymentInput, Product, Role, User } from '@/lib/types'
import { addMoney, cmpMoney, fromCents, isPositive, subMoney, toCents } from '@/lib/money'
import { nowTs } from '@/lib/dates'
import { getDb, nextId, save, SESSION_KEY } from './db'
import { convertDocument, createDocument, createReturn, creditView, dec, deleteDocument, docRow, err, findProduct, hydrate, moveStock } from './logic'
import type { ReturnInput } from './logic'
import { ensureSeeded } from './seed'

interface Ctx { params: Record<string, string>; query: Record<string, string>; body: any; user: User | null; form: FormData | null } // eslint-disable-line @typescript-eslint/no-explicit-any
type Handler = (c: Ctx) => unknown
const routes: { method: string; re: RegExp; keys: string[]; fn: Handler }[] = []
const on = (method: string, path: string, fn: Handler) => {
  const keys: string[] = []
  const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, k: string) => { keys.push(k); return '([^/]+)' }) + '$')
  routes.push({ method, re, keys, fn })
}

const stripPw = ({ password: _p, ...u }: User & { password?: string }): User => { void _p; return u }
const need = (c: Ctx, ...roles: Role[]): User => {
  if (!c.user) throw err(401, 'Not logged in')
  if (c.user.role !== 'admin' && !roles.includes(c.user.role)) throw err(403, 'Forbidden')
  return c.user
}
const authed = (c: Ctx): User => { if (!c.user) throw err(401, 'Not logged in'); return c.user }
const int = (s: string) => Number(s)
const need400 = (cond: unknown, msg: string) => { if (!cond) throw err(400, msg) }
const like = (hay: string | null | undefined, q?: string) => !q || (hay ?? '').toLowerCase().includes(q.toLowerCase())
const dayOf = (ts: string) => ts.slice(0, 10)
const inRange = (d: string, from?: string, to?: string) => (!from || d >= from) && (!to || d <= to)
const reqStr = (v: unknown, name: string): string => { const s = String(v ?? '').trim(); need400(s, `${name} is required`); return s }
const optStr = (v: unknown): string | null => (v == null || String(v).trim() === '' ? null : String(v).trim())

let csrfCounter = 1
const newCsrf = () => `mock-csrf-${csrfCounter++}`

// ---------- auth ----------
on('GET', '/auth/csrf', () => ({ csrfToken: newCsrf() }))
on('POST', '/auth/login', (c) => {
  const u = getDb().users.find((x) => x.email.toLowerCase() === String(c.body?.email ?? '').toLowerCase())
  if (!u || !u.isActive || u.password !== c.body?.password) throw err(401, 'Invalid email or password')
  try { localStorage.setItem(SESSION_KEY, String(u.id)) } catch { /* ignore */ }
  return { ...stripPw(u), csrfToken: newCsrf() }
})
on('POST', '/auth/logout', () => { try { localStorage.removeItem(SESSION_KEY) } catch { /* ignore */ } return { ok: true } })
on('GET', '/auth/me', (c) => ({ ...authed(c), csrfToken: newCsrf() }))
on('POST', '/auth/register', (c) => {
  const b = c.body ?? {}
  need400(String(b.password ?? '').length >= 8, 'Password must be at least 8 characters')
  const db = getDb()
  if (db.users.some((u) => u.email.toLowerCase() === String(b.email).toLowerCase())) throw err(409, 'Already exists')
  const u = { id: nextId('users'), name: reqStr(b.name, 'Name'), email: reqStr(b.email, 'Email'), role: (b.role ?? 'cashier') as Role, isActive: true, password: b.password as string }
  db.users.push(u); save()
  return stripPw(u)
})

// ---------- users / company ----------
on('GET', '/users', (c) => { need(c); return getDb().users.map(stripPw) })
on('PATCH', '/users/:id', (c) => {
  need(c)
  const u = getDb().users.find((x) => x.id === int(c.params.id))
  if (!u) throw err(404, 'User not found')
  const b = c.body ?? {}
  if (u.id === c.user!.id && ((b.role && b.role !== u.role) || b.isActive === false)) throw err(400, 'You cannot deactivate or demote yourself')
  if (b.password !== undefined) { need400(String(b.password).length >= 8, 'Password must be at least 8 characters'); u.password = b.password }
  if (b.name !== undefined) u.name = reqStr(b.name, 'Name')
  if (b.role !== undefined) u.role = b.role
  if (b.isActive !== undefined) u.isActive = !!b.isActive
  save()
  return stripPw(u)
})
on('GET', '/company', (c) => { authed(c); return getDb().company })
on('PUT', '/company', (c) => {
  need(c)
  const b = c.body ?? {}
  const db = getDb()
  const rate = b.defaultTvaRate ?? db.company?.defaultTvaRate ?? '0'
  need400(Number(rate) >= 0 && Number(rate) <= 100, 'Tax rate must be between 0 and 100')
  db.company = {
    id: 1, companyName: reqStr(b.companyName, 'Company name'), phoneNumber: reqStr(b.phoneNumber, 'Phone number'), address: reqStr(b.address, 'Address'),
    email: optStr(b.email), businessLicense: optStr(b.businessLicense), taxIdNumber: optStr(b.taxIdNumber), commercialRegister: optStr(b.commercialRegister),
    socialSecurityNo: optStr(b.socialSecurityNo), commonBusinessId: optStr(b.commonBusinessId), logoPath: db.company?.logoPath ?? null,
    defaultTvaRate: dec(rate), updatedAt: nowTs(),
  }
  save()
  return db.company
})
on('POST', '/company/logo', async (c) => {
  need(c)
  const db = getDb()
  if (!db.company) throw err(409, 'Save the company details first')
  db.company.logoPath = await fileToDataUrl(c.form)
  save()
  return db.company
})

async function fileToDataUrl(form: FormData | null): Promise<string> {
  const f = form?.get('image')
  if (!(f instanceof Blob)) throw err(400, 'Image is required')
  if (f.size > 2 * 1024 * 1024) throw err(400, 'Image must be 2 MB or smaller')
  const buf = new Uint8Array(await f.arrayBuffer())
  let bin = ''
  buf.forEach((b) => { bin += String.fromCharCode(b) })
  return `data:${f.type || 'image/png'};base64,${btoa(bin)}`
}

// ---------- categories / groups ----------
const simpleCrud = (base: string, table: 'categories' | 'clientGroups', writeRoles: Role[], deleteRoles: Role[], usedBy: (id: number) => boolean) => {
  on('GET', base, (c) => { authed(c); return [...getDb()[table]].sort((a, b) => a.name.localeCompare(b.name)) })
  on('POST', base, (c) => {
    need(c, ...writeRoles)
    const name = reqStr(c.body?.name, 'Name')
    const db = getDb()
    if (db[table].some((x) => x.name.toLowerCase() === name.toLowerCase())) throw err(409, 'Already exists')
    const row = table === 'categories' ? { id: nextId(table), name, createdAt: nowTs() } : { id: nextId(table), name }
    ;(db[table] as { id: number; name: string }[]).push(row); save()
    return row
  })
  on('PATCH', `${base}/:id`, (c) => {
    need(c, ...writeRoles)
    const row = (getDb()[table] as { id: number; name: string }[]).find((x) => x.id === int(c.params.id))
    if (!row) throw err(404, 'Not found')
    row.name = reqStr(c.body?.name, 'Name'); save()
    return row
  })
  on('DELETE', `${base}/:id`, (c) => {
    need(c, ...deleteRoles)
    const id = int(c.params.id)
    if (usedBy(id)) throw err(409, 'Referenced by other records')
    ;(getDb()[table] as { id: number }[]).splice(0, Infinity, ...(getDb()[table] as { id: number }[]).filter((x) => x.id !== id)); save()
    return null
  })
}
simpleCrud('/categories', 'categories', ['manager', 'stock'], ['manager', 'stock'], (id) => getDb().products.some((p) => p.categoryId === id))
simpleCrud('/client-groups', 'clientGroups', ['manager', 'finance', 'cashier'], ['manager', 'finance'], (id) => getDb().clients.some((x) => x.groupId === id))

// ---------- suppliers ----------
const SUP: Role[] = ['manager', 'finance', 'stock']
on('GET', '/suppliers', (c) => { need(c, ...SUP); return getDb().suppliers.filter((s) => like(s.companyName, c.query.q) && like(s.activities, c.query.activity)) })
on('GET', '/suppliers/:id', (c) => { need(c, ...SUP); const s = getDb().suppliers.find((x) => x.id === int(c.params.id)); if (!s) throw err(404, 'Not found'); return s })
on('POST', '/suppliers', (c) => {
  need(c, ...SUP)
  const b = c.body ?? {}
  const s = { id: nextId('suppliers'), companyName: reqStr(b.companyName, 'Company name'), contactName: reqStr(b.contactName, 'Contact name'), phone1: reqStr(b.phone1, 'Phone'), phone2: optStr(b.phone2), fax: optStr(b.fax), address: optStr(b.address), activities: optStr(b.activities), createdAt: nowTs() }
  getDb().suppliers.push(s); save(); return s
})
on('PATCH', '/suppliers/:id', (c) => {
  need(c, ...SUP)
  const s = getDb().suppliers.find((x) => x.id === int(c.params.id))
  if (!s) throw err(404, 'Not found')
  const b = c.body ?? {}
  if (b.companyName !== undefined) s.companyName = reqStr(b.companyName, 'Company name')
  if (b.contactName !== undefined) s.contactName = reqStr(b.contactName, 'Contact name')
  if (b.phone1 !== undefined) s.phone1 = reqStr(b.phone1, 'Phone')
  for (const k of ['phone2', 'fax', 'address', 'activities'] as const) if (b[k] !== undefined) s[k] = optStr(b[k])
  save(); return s
})
on('DELETE', '/suppliers/:id', (c) => {
  need(c, ...SUP)
  const id = int(c.params.id), db = getDb()
  if (db.supplierInvoices.some((i) => i.supplierId === id) || db.products.some((p) => p.supplierId === id)) throw err(409, 'Referenced by other records')
  db.suppliers = db.suppliers.filter((s) => s.id !== id); save(); return null
})

// ---------- clients ----------
on('GET', '/clients', (c) => {
  authed(c)
  const g = c.query.groupId ? int(c.query.groupId) : null
  return getDb().clients.filter((x) => (like(x.name, c.query.q) || like(x.ice, c.query.q)) && (g === null || x.groupId === g))
})
on('GET', '/clients/:id', (c) => { authed(c); const x = getDb().clients.find((k) => k.id === int(c.params.id)); if (!x) throw err(404, 'Not found'); return x })
const CLW: Role[] = ['manager', 'finance', 'cashier']
on('POST', '/clients', (c) => {
  need(c, ...CLW)
  const b = c.body ?? {}, db = getDb()
  const ice = optStr(b.ice)
  if (ice && db.clients.some((x) => x.ice === ice)) throw err(409, 'Already exists')
  const row = { id: nextId('clients'), name: reqStr(b.name, 'Name'), phone: optStr(b.phone), email: optStr(b.email), ice, address: optStr(b.address), groupId: b.groupId ? Number(b.groupId) : null, createdAt: nowTs() }
  db.clients.push(row); save(); return row
})
on('PATCH', '/clients/:id', (c) => {
  need(c, ...CLW)
  const x = getDb().clients.find((k) => k.id === int(c.params.id))
  if (!x) throw err(404, 'Not found')
  const b = c.body ?? {}
  if (b.name !== undefined) x.name = reqStr(b.name, 'Name')
  for (const k of ['phone', 'email', 'address'] as const) if (b[k] !== undefined) x[k] = optStr(b[k])
  if (b.ice !== undefined) {
    const ice = optStr(b.ice)
    if (ice && getDb().clients.some((o) => o.ice === ice && o.id !== x.id)) throw err(409, 'Already exists')
    x.ice = ice
  }
  if (b.groupId !== undefined) x.groupId = b.groupId ? Number(b.groupId) : null
  save(); return x
})
on('DELETE', '/clients/:id', (c) => {
  need(c, 'manager', 'finance')
  const id = int(c.params.id), db = getDb()
  if (db.docs.some((d) => d.clientId === id) || db.credits.some((k) => k.clientId === id)) throw err(409, 'Referenced by other records')
  db.clients = db.clients.filter((x) => x.id !== id); save(); return null
})

// ---------- products ----------
const PW: Role[] = ['manager', 'stock']
const prodFields = (b: Record<string, unknown>, p: Partial<Product>, creating: boolean) => {
  const db = getDb()
  const num = (k: string, min = 0) => { const v = Number(b[k]); need400(!Number.isNaN(v) && v >= min, `${k} must be a number >= ${min}`); return v }
  if (b.barcode !== undefined) { const bc = reqStr(b.barcode, 'Barcode'); if (db.products.some((x) => x.barcode === bc && x.id !== p.id)) throw err(409, 'Already exists'); p.barcode = bc }
  if (b.reference !== undefined) p.reference = reqStr(b.reference, 'Reference')
  if (b.name !== undefined) p.name = reqStr(b.name, 'Name')
  if (b.description !== undefined) p.description = optStr(b.description)
  if (b.packaging !== undefined) p.packaging = optStr(b.packaging)
  if (b.unit !== undefined) { need400(['kg', 'm', 'unit'].includes(String(b.unit)), 'Invalid unit'); p.unit = b.unit as Product['unit'] }
  if (b.purchasePrice !== undefined) p.purchasePrice = dec(num('purchasePrice'))
  if (b.sellingPrice !== undefined) p.sellingPrice = dec(num('sellingPrice'))
  if (b.quotePrice !== undefined) p.quotePrice = dec(num('quotePrice'))
  if (b.minQtyAlert !== undefined) p.minQtyAlert = dec(num('minQtyAlert'), 3)
  if (b.categoryId !== undefined) { need400(db.categories.some((x) => x.id === Number(b.categoryId)), 'Category not found'); p.categoryId = Number(b.categoryId) }
  if (b.supplierId !== undefined) p.supplierId = b.supplierId ? Number(b.supplierId) : null
  if (creating && b.quantity !== undefined) p.quantity = dec(num('quantity'), 3)
}
on('GET', '/products', (c) => {
  authed(c)
  const q = c.query, lim = Math.min(int(q.limit || '100'), 500), off = int(q.offset || '0')
  return getDb().products
    .filter((p) => (!q.q || like(p.name, q.q) || like(p.barcode, q.q) || like(p.reference, q.q)) && (!q.barcode || p.barcode === q.barcode) && (!q.categoryId || p.categoryId === int(q.categoryId)) && (q.lowStock !== 'true' || Number(p.quantity) <= Number(p.minQtyAlert)))
    .slice(off, off + lim)
})
on('GET', '/products/lookup/:code', (c) => {
  authed(c)
  const code = decodeURIComponent(c.params.code).toLowerCase()
  const p = getDb().products.find((x) => x.barcode.toLowerCase() === code || x.reference.toLowerCase() === code)
  if (!p) throw err(404, 'Product not found')
  return p
})
on('GET', '/products/:id/movements', (c) => { authed(c); return getDb().movements.filter((m) => m.productId === int(c.params.id)).sort((a, b) => b.id - a.id).slice(0, 200) })
on('GET', '/products/:id', (c) => { authed(c); return findProduct(int(c.params.id)) })
on('POST', '/products', (c) => {
  need(c, ...PW)
  const b = c.body ?? {}
  for (const k of ['barcode', 'reference', 'name', 'purchasePrice', 'sellingPrice', 'categoryId']) need400(b[k] !== undefined && b[k] !== '', `${k} is required`)
  const p: Product = { id: nextId('products'), barcode: '', reference: '', name: '', description: null, unit: 'unit', packaging: null, imagePath: null, quantity: '0.000', minQtyAlert: '0.000', quotePrice: '0.00', purchasePrice: '0.00', sellingPrice: '0.00', categoryId: 0, supplierId: null, createdAt: nowTs(), updatedAt: nowTs() }
  prodFields(b, p, true)
  getDb().products.push(p); save(); return p
})
on('PATCH', '/products/:id', (c) => { need(c, ...PW); const p = findProduct(int(c.params.id)); prodFields(c.body ?? {}, p, false); p.updatedAt = nowTs(); save(); return p })
on('POST', '/products/:id/restock', (c) => {
  const u = need(c, ...PW)
  const p = findProduct(int(c.params.id)), b = c.body ?? {}
  need400(Number(b.quantity) > 0, 'Quantity must be greater than zero')
  if (b.purchasePrice !== undefined && b.purchasePrice !== '') p.purchasePrice = dec(b.purchasePrice)
  if (b.sellingPrice !== undefined && b.sellingPrice !== '') p.sellingPrice = dec(b.sellingPrice)
  if (b.quotePrice !== undefined && b.quotePrice !== '') p.quotePrice = dec(b.quotePrice)
  moveStock(p, Number(b.quantity), 'purchase', { userId: u.id })
  // Restocking above the alert level clears the unread low-stock notice.
  if (Number(p.quantity) > Number(p.minQtyAlert)) getDb().notifications.forEach((n) => { if (n.productId === p.id) n.isRead = true })
  save(); return p
})
on('POST', '/products/:id/image', async (c) => { need(c, ...PW); const p = findProduct(int(c.params.id)); p.imagePath = await fileToDataUrl(c.form); save(); return p })
on('DELETE', '/products/:id', (c) => {
  need(c, ...PW)
  const id = int(c.params.id), db = getDb()
  if (db.docs.some((d) => d.lines.some((l) => l.productId === id))) throw err(409, 'Referenced by other records')
  db.products = db.products.filter((p) => p.id !== id); save(); return null
})

// ---------- documents ----------
const DOCR: Role[] = ['manager', 'finance', 'cashier']
const withClient = (d: Doc) => { const c = d.clientId ? getDb().clients.find((x) => x.id === d.clientId) : null; return c ? { ...d, client: { id: c.id, name: c.name, ice: c.ice, email: c.email, address: c.address, phone: c.phone } } : d }
on('POST', '/documents', (c) => { const u = need(c, 'manager', 'cashier'); const d = createDocument(u, c.body as DocCreateInput); save(); return d })
on('GET', '/documents', (c) => {
  need(c, ...DOCR)
  const q = c.query, lim = Math.min(int(q.limit || '100'), 500), off = int(q.offset || '0')
  return getDb().docs
    .map(withClient)
    .filter((d) => (!q.type || d.type === q.type) && (!q.clientId || d.clientId === int(q.clientId)) && like(d.client?.name, q.clientName) && (!q.date || d.documentDate === q.date) && inRange(d.documentDate, q.from, q.to))
    .sort((a, b) => b.id - a.id)
    .slice(off, off + lim)
    .map(docRow)
})
on('GET', '/documents/:id', (c) => { need(c, ...DOCR); const d = getDb().docs.find((x) => x.id === int(c.params.id)); if (!d) throw err(404, 'Document not found'); return hydrate(withClient(d)) })
on('POST', '/documents/:id/email', (c) => {
  need(c, ...DOCR)
  const d = getDb().docs.find((x) => x.id === int(c.params.id))
  if (!d) throw err(404, 'Document not found')
  const to = optStr(c.body?.to) ?? withClient(d).client?.email
  if (!to) throw err(400, 'No email address for this client')
  return { sent: true, to }
})
on('POST', '/documents/:id/convert', (c) => { const u = need(c, 'manager', 'finance'); const d = convertDocument(u, int(c.params.id), (c.body?.payments ?? []) as PaymentInput[]); save(); return withClient(d) })
on('DELETE', '/documents/:id', (c) => { const u = need(c, 'manager', 'finance'); deleteDocument(u, int(c.params.id)); save(); return null })
on('POST', '/returns', (c) => { const u = need(c, 'manager', 'finance'); const d = createReturn(u, c.body as ReturnInput); save(); return d })

// ---------- ledger / credits ----------
on('GET', '/ledger', (c) => {
  need(c, 'manager', 'finance')
  const db = getDb(), q = c.query, lim = Math.min(int(q.limit || '200'), 1000)
  return db.payments
    .filter((p) => (!q.method || p.method === q.method) && inRange(dayOf(p.createdAt), q.from, q.to))
    .map((p) => ({ ...p, clientName: db.clients.find((x) => x.id === p.clientId)?.name ?? null, supplierName: db.suppliers.find((x) => x.id === p.supplierId)?.companyName ?? null }))
    .filter((p) => like(p.clientName, q.clientName))
    .sort((a, b) => b.id - a.id)
    .slice(0, lim)
})
on('GET', '/credits', (c) => {
  need(c, 'manager', 'finance')
  const db = getDb(), q = c.query
  return db.credits
    .filter((k) => (q.party === 'supplier' ? k.supplierId !== null : k.clientId !== null))
    .map((k) => ({ ...k, partyName: (k.clientId ? db.clients.find((x) => x.id === k.clientId)?.name : db.suppliers.find((x) => x.id === k.supplierId)?.companyName) ?? '-', ...creditView(k) }))
    .filter((k) => like(k.partyName, q.name) && (q.open !== 'true' || isPositive(k.balance)))
    .sort((a, b) => b.id - a.id)
})
on('GET', '/credits/:id', (c) => {
  need(c, 'manager', 'finance')
  const db = getDb(), k = db.credits.find((x) => x.id === int(c.params.id))
  if (!k) throw err(404, 'Not found')
  return { ...k, partyName: (k.clientId ? db.clients.find((x) => x.id === k.clientId)?.name : db.suppliers.find((x) => x.id === k.supplierId)?.companyName) ?? '-', ...creditView(k), payments: db.creditPayments.filter((p) => p.creditId === k.id) }
})
on('POST', '/credits/:id/payments', (c) => {
  const u = need(c, 'manager', 'finance')
  const db = getDb(), k = db.credits.find((x) => x.id === int(c.params.id)), b = c.body ?? {}
  if (!k) throw err(404, 'Not found')
  need400(['cash', 'cheque'].includes(b.method), 'Payment method is required')
  need400(isPositive(b.amount), 'Amount must be greater than zero')
  if (b.method === 'cheque') need400(String(b.chequeNumber ?? '').trim(), 'Cheque payments need a cheque number')
  if (cmpMoney(b.amount, creditView(k).balance) > 0) throw err(409, 'Amount is higher than the remaining balance')
  const at = nowTs(), amt = dec(b.amount)
  db.creditPayments.push({ id: nextId('creditPayments'), creditId: k.id, amount: amt, method: b.method, createdAt: at })
  db.payments.push({ id: nextId('payments'), method: b.method, amount: k.supplierId ? `-${amt}` : amt, chequeNumber: optStr(b.chequeNumber), bank: optStr(b.bank), documentId: k.documentId, supplierInvoiceId: k.supplierInvoiceId, clientId: k.clientId, supplierId: k.supplierId, userId: u.id, createdAt: at })
  save()
  return { ...k, partyName: '-', ...creditView(k) }
})

// ---------- supplier invoices / expenses ----------
const SI: Role[] = ['manager', 'finance', 'stock']
on('POST', '/supplier-invoices', (c) => {
  const u = need(c, ...SI)
  const db = getDb(), b = c.body ?? {}
  const supplier = db.suppliers.find((s) => s.id === Number(b.supplierId))
  if (!supplier) throw err(404, 'Supplier not found')
  const reference = reqStr(b.reference, 'Reference')
  need400(isPositive(b.total ?? 0), 'Total must be greater than zero')
  const pays = (b.payments ?? []) as PaymentInput[]
  let paid = '0.00'
  for (const p of pays) {
    need400(isPositive(p.amount), 'Payment amount must be greater than zero')
    if (p.method === 'cheque') need400(String(p.chequeNumber ?? '').trim(), 'Cheque payments need a cheque number')
    paid = addMoney(paid, p.amount)
  }
  if (cmpMoney(paid, b.total) > 0) throw err(400, 'Payments exceed the invoice total')
  const at = nowTs(), id = nextId('supplierInvoices')
  const inv = { id, supplierId: supplier.id, reference, total: dec(b.total), invoiceDate: optStr(b.invoiceDate) ?? at.slice(0, 10), createdAt: at }
  db.supplierInvoices.push(inv)
  for (const p of pays) db.payments.push({ id: nextId('payments'), method: p.method, amount: `-${dec(p.amount)}`, chequeNumber: optStr(p.chequeNumber), bank: optStr(p.bank), documentId: null, supplierInvoiceId: id, clientId: null, supplierId: supplier.id, userId: u.id, createdAt: at })
  const rest = subMoney(b.total, paid)
  if (isPositive(rest)) db.credits.push({ id: nextId('credits'), amount: rest, clientId: null, supplierId: supplier.id, documentId: null, supplierInvoiceId: id, createdAt: at })
  save(); return inv
})
on('GET', '/supplier-invoices', (c) => {
  need(c, ...SI)
  const q = c.query
  return getDb().supplierInvoices.filter((i) => (!q.supplierId || i.supplierId === int(q.supplierId)) && inRange(i.invoiceDate, q.from, q.to)).sort((a, b) => b.id - a.id)
})
on('GET', '/supplier-invoices/:id', (c) => {
  need(c, ...SI)
  const db = getDb(), i = db.supplierInvoices.find((x) => x.id === int(c.params.id))
  if (!i) throw err(404, 'Not found')
  return { ...i, payments: db.payments.filter((p) => p.supplierInvoiceId === i.id), credits: db.credits.filter((k) => k.supplierInvoiceId === i.id).map((k) => ({ ...k, ...creditView(k) })) }
})
on('POST', '/expenses', (c) => {
  need(c, 'manager', 'finance')
  const b = c.body ?? {}
  need400(isPositive(b.amount ?? 0), 'Amount must be greater than zero')
  const e: Expense = { id: nextId('expenses'), description: reqStr(b.description, 'Description'), amount: dec(b.amount), expenseDate: optStr(b.expenseDate) ?? nowTs().slice(0, 10) }
  getDb().expenses.push(e); save(); return e
})
on('GET', '/expenses', (c) => { need(c, 'manager', 'finance'); const q = c.query; return getDb().expenses.filter((e) => (!q.date || e.expenseDate === q.date) && inRange(e.expenseDate, q.from, q.to)).sort((a, b) => b.expenseDate.localeCompare(a.expenseDate) || b.id - a.id) })
on('DELETE', '/expenses/:id', (c) => { need(c, 'manager', 'finance'); const db = getDb(); db.expenses = db.expenses.filter((e) => e.id !== int(c.params.id)); save(); return null })

// ---------- dashboard / notifications ----------
const SALE_TYPES = ['invoice', 'delivery_note', 'uninvoiced']
const docEffect = (d: Doc) => {
  const sign = d.type === 'credit_note' ? -1n : 1n
  let profit = 0n, units = 0
  for (const l of d.lines) {
    profit += sign * (toCents(l.lineSubtotal) - BigInt(Math.round(Number(l.unitCost) * Number(l.quantity) * 100)))
    units += Number(sign) * Number(l.quantity)
  }
  return { sales: sign * toCents(d.subtotal), profit, units }
}
on('GET', '/dashboard/summary', (c) => {
  need(c, 'manager', 'finance')
  const now = new Date(), pad = (n: number) => String(n).padStart(2, '0')
  const from = c.query.from || `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`
  const to = c.query.to || `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate())}`
  let sales = 0n, profit = 0n, units = 0
  for (const d of getDb().docs) {
    if ((SALE_TYPES.includes(d.type) || d.type === 'credit_note') && inRange(d.documentDate, from, to)) { const e = docEffect(d); sales += e.sales; profit += e.profit; units += e.units }
  }
  const exp = getDb().expenses.filter((e) => inRange(e.expenseDate, from, to)).reduce((s, e) => s + toCents(e.amount), 0n)
  return { from, to, totalSales: fromCents(sales), unitsSold: dec(units, 3), grossProfit: fromCents(profit), expenses: fromCents(exp), netProfit: fromCents(profit - exp) }
})
on('GET', '/dashboard/chart', (c) => {
  need(c, 'manager', 'finance')
  const year = int(c.query.year || String(new Date().getFullYear()))
  const out = Array.from({ length: 12 }, (_, i) => ({ month: `${year}-${String(i + 1).padStart(2, '0')}`, sales: 0n, profit: 0n }))
  for (const d of getDb().docs) {
    if (!(SALE_TYPES.includes(d.type) || d.type === 'credit_note') || !d.documentDate.startsWith(String(year))) continue
    const m = out[Number(d.documentDate.slice(5, 7)) - 1], e = docEffect(d)
    m.sales += e.sales; m.profit += e.profit
  }
  return out.map((m) => ({ month: m.month, sales: fromCents(m.sales), profit: fromCents(m.profit) }))
})
const NOTIF: Role[] = ['manager', 'finance', 'stock']
on('GET', '/notifications', (c) => { need(c, ...NOTIF); return getDb().notifications.filter((n) => c.query.all === 'true' || !n.isRead).sort((a, b) => b.id - a.id) })
on('POST', '/notifications/read-all', (c) => { need(c, ...NOTIF); getDb().notifications.forEach((n) => { n.isRead = true }); save(); return { ok: true } })
on('PATCH', '/notifications/:id/read', (c) => { need(c, ...NOTIF); const n = getDb().notifications.find((x) => x.id === int(c.params.id)); if (n) n.isRead = true; save(); return { ok: true } })

// ---------- entry ----------
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function mockRequest(method: string, path: string, opts: { body?: unknown; form?: FormData | null; query?: Record<string, string> } = {}): Promise<unknown> {
  ensureSeeded()
  if (import.meta.env.MODE !== 'test') await sleep(60 + Math.random() * 90)
  const route = routes.find((r) => r.method === method && r.re.test(path))
  if (!route) throw new ApiError(404, 'Not found')
  const m = route.re.exec(path)!
  const params = Object.fromEntries(route.keys.map((k, i) => [k, m[i + 1]]))
  let user: User | null = null
  try {
    const sid = localStorage.getItem(SESSION_KEY)
    const u = sid ? getDb().users.find((x) => x.id === Number(sid) && x.isActive) : null
    user = u ? stripPw(u) : null
  } catch { /* storage unavailable: treated as logged out */ }
  // Business rules throw ApiError; anything else is a bug and surfaces as a 500.
  const out = await route.fn({ params, query: opts.query ?? {}, body: opts.body, form: opts.form ?? null, user })
  return out === undefined ? null : structuredClone(out)
}

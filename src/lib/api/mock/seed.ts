import type { PayMethod, Role, Unit, User } from '@/lib/types'
import { toCents, fromCents } from '@/lib/money'
import { getDb, save, nextId, resetDb } from './db'
import { createDocument, dec, priceLines } from './logic'

export const DEMO_PASSWORD = 'password123'
export const DEMO_USERS: { name: string; email: string; role: Role }[] = [
  { name: 'Amira Admin', email: 'admin@demo.com', role: 'admin' },
  { name: 'Mark Manager', email: 'manager@demo.com', role: 'manager' },
  { name: 'Fiona Finance', email: 'finance@demo.com', role: 'finance' },
  { name: 'Sam Stock', email: 'stock@demo.com', role: 'stock' },
  { name: 'Casey Cashier', email: 'cashier@demo.com', role: 'cashier' },
]

// Small deterministic PRNG so demo data is stable between resets.
function rng(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function seedDb() {
  const db = getDb()
  const stamp = (d: Date) => `${iso(d)} 09:00:00+00`
  const now = new Date()
  const ago = (days: number) => { const d = new Date(now); d.setDate(d.getDate() - days); return d }

  for (const u of DEMO_USERS) db.users.push({ id: nextId('users'), ...u, isActive: true, password: DEMO_PASSWORD })
  db.company = {
    id: 1, companyName: 'Northwind Hardware', phoneNumber: '+1 555 0100', email: 'hello@northwind.example',
    address: '12 Market Street, Springfield', businessLicense: 'BL-2020-118', taxIdNumber: 'TX-448812',
    commercialRegister: 'CR-77120', socialSecurityNo: null, commonBusinessId: '002451870000071', logoPath: null,
    defaultTvaRate: '10.00', updatedAt: stamp(now),
  }
  for (const name of ['Hand tools', 'Power tools', 'Paint', 'Electrical', 'Plumbing']) db.categories.push({ id: nextId('categories'), name, createdAt: stamp(ago(300)) })
  const sup = [
    ['Acme Tools Wholesale', 'Dana Ruiz', '+1 555 0111', 'Tools, hardware'],
    ['BrightSpark Electric', 'Lee Chen', '+1 555 0122', 'Electrical supplies'],
    ['ColorWorks Paints', 'Priya Nair', '+1 555 0133', 'Paint and coatings'],
  ]
  for (const [companyName, contactName, phone1, activities] of sup)
    db.suppliers.push({ id: nextId('suppliers'), companyName, contactName, phone1, phone2: null, fax: null, address: null, activities, createdAt: stamp(ago(280)) })
  for (const name of ['Contractors', 'Retail']) db.clientGroups.push({ id: nextId('clientGroups'), name })
  const clients: [string, string | null, number][] = [
    ['Walker Construction', '002451870000101', 1], ['Harbor Builders', '002451870000102', 1], ['Greenline Renovations', '002451870000103', 1],
    ['Jamie Fox', null, 2], ['Oakwood Cafe', '002451870000105', 2], ['Priya Patel', null, 2],
  ]
  for (const [name, ice, groupId] of clients)
    db.clients.push({ id: nextId('clients'), name, phone: '+1 555 02' + String(nextId('ph')).padStart(2, '0'), email: `${name.split(' ')[0].toLowerCase()}@example.com`, ice, address: null, groupId, createdAt: stamp(ago(250)) })

  // name, ref, unit, cost, price, category, supplier, final qty, min alert
  const prods: [string, string, Unit, number, number, number, number, number, number][] = [
    ['Claw Hammer 16oz', 'HT-001', 'unit', 6, 12.5, 1, 1, 84, 10], ['Screwdriver Set 12pc', 'HT-002', 'unit', 8, 19.9, 1, 1, 6, 10],
    ['Measuring Tape 5m', 'HT-003', 'unit', 2.4, 6.5, 1, 1, 120, 20], ['Work Gloves (pair)', 'HT-004', 'unit', 1.8, 4.9, 1, 1, 200, 30],
    ['Cordless Drill 18V', 'PT-001', 'unit', 62, 119, 2, 1, 18, 5], ['Circular Saw 1200W', 'PT-002', 'unit', 48, 94, 2, 1, 4, 5],
    ['Interior Paint White 5L', 'PN-001', 'unit', 14, 32, 3, 3, 45, 10], ['Paint Brush Set', 'PN-002', 'unit', 3.2, 8.9, 3, 3, 60, 15],
    ['Masking Tape 50m', 'PN-003', 'unit', 0.9, 2.4, 3, 3, 9, 25], ['LED Bulb 10W', 'EL-001', 'unit', 1.1, 3.5, 4, 2, 300, 50],
    ['Extension Cord 3m', 'EL-002', 'unit', 4.5, 11, 4, 2, 75, 15], ['Copper Wire 2.5mm', 'EL-003', 'm', 0.6, 1.4, 4, 2, 850, 200],
    ['PVC Pipe 40mm', 'PL-001', 'm', 1.2, 3.1, 5, null as unknown as number, 140, 40], ['Fine Sand', 'PL-002', 'kg', 0.08, 0.25, 5, null as unknown as number, 2400, 500],
  ]
  prods.forEach(([name, reference, unit, cost, price, categoryId, supplierId], i) => {
    db.products.push({
      id: nextId('products'), barcode: `6001${String(1000 + i * 37)}`, reference, name, description: null, unit, packaging: null, imagePath: null,
      quantity: '5000.000', minQtyAlert: dec(prods[i][8], 3), quotePrice: dec(i % 3 === 0 ? price : price * 1.05), purchasePrice: dec(cost), sellingPrice: dec(price),
      categoryId, supplierId: supplierId ?? null, createdAt: stamp(ago(260)), updatedAt: stamp(ago(260)),
    })
  })

  // Back-dated sales across ~8 months.
  const r = rng(42)
  const mgr = db.users[1] as User
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const withIce = db.clients.filter((c) => c.ice)
  for (let day = 235; day >= 0; day--) {
    const n = r() < 0.3 ? 0 : r() < 0.7 ? 1 : 2
    for (let k = 0; k < n; k++) {
      const d = ago(day)
      const roll = r()
      const type = roll < 0.55 ? 'invoice' : roll < 0.8 ? 'uninvoiced' : roll < 0.93 ? 'delivery_note' : 'draft'
      const client = type === 'invoice' ? pick(withIce) : r() < 0.5 ? pick(db.clients) : null
      const lines = Array.from({ length: 1 + Math.floor(r() * 3) }, () => {
        const p = pick(db.products)
        const q = p.unit === 'unit' ? 1 + Math.floor(r() * 6) : 5 + Math.floor(r() * 40)
        return { productId: p.id, quantity: q, discountPercent: r() < 0.2 ? 5 : 0 }
      })
      const at = `${iso(d)} ${String(9 + Math.floor(r() * 8)).padStart(2, '0')}:15:00+00`
      try {
        const total = fromCents(priceLines(type, lines).reduce((s, l) => s + toCents(l.lineTotal), 0n))
        let payments: { method: PayMethod; amount: string; chequeNumber?: string; bank?: string }[] = []
        if (type !== 'draft') {
          const mode = client ? r() : 0
          if (mode < 0.6) payments = [{ method: 'cash', amount: total }]
          else if (mode < 0.8) payments = [{ method: 'cheque', amount: total, chequeNumber: `CH${1000 + Math.floor(r() * 9000)}`, bank: 'First National' }]
          else if (mode < 0.92) payments = [{ method: 'cash', amount: fromCents(toCents(total) / 2n) }]
          else payments = []
        }
        createDocument(mgr, { type, clientId: client?.id ?? null, lines, documentDate: iso(d), payments }, { at, skipStock: true })
      } catch { /* a seed row that violates a rule is simply skipped */ }
    }
  }
  // Settle a couple of credits partially so the credit pages show history.
  db.credits.filter((c) => c.clientId).slice(0, 4).forEach((c, i) => {
    const part = fromCents(toCents(c.amount) / BigInt(2 + i))
    db.creditPayments.push({ id: nextId('creditPayments'), creditId: c.id, amount: part, method: 'cash', createdAt: stamp(ago(10 + i)) })
    db.payments.push({ id: nextId('payments'), method: 'cash', amount: part, chequeNumber: null, bank: null, documentId: c.documentId, supplierInvoiceId: null, clientId: c.clientId, supplierId: null, userId: 2, createdAt: stamp(ago(10 + i)) })
  })

  // Supplier invoices, one with a supplier credit.
  const si = (supplierId: number, reference: string, total: string, paid: string | null, day: number) => {
    const id = nextId('supplierInvoices'), at = stamp(ago(day))
    db.supplierInvoices.push({ id, supplierId, reference, total, invoiceDate: iso(ago(day)), createdAt: at })
    if (paid) db.payments.push({ id: nextId('payments'), method: 'cheque', amount: `-${paid}`, chequeNumber: `SC${id}01`, bank: 'First National', documentId: null, supplierInvoiceId: id, clientId: null, supplierId, userId: 3, createdAt: at })
    const rest = fromCents(toCents(total) - toCents(paid ?? '0'))
    if (toCents(rest) > 0n) db.credits.push({ id: nextId('credits'), amount: rest, clientId: null, supplierId, documentId: null, supplierInvoiceId: id, createdAt: at })
  }
  si(1, 'ACM-2291', '1840.00', '1000.00', 40)
  si(2, 'BSE-0417', '960.00', '960.00', 22)
  si(3, 'CWP-7730', '2150.00', null, 9)

  for (const [description, amount, day] of [['Shop rent', '1200.00', 3], ['Electricity', '184.50', 8], ['Delivery van fuel', '96.20', 12], ['Packaging', '58.00', 20], ['Shop rent', '1200.00', 33], ['Insurance', '310.00', 41]] as const)
    db.expenses.push({ id: nextId('expenses'), description, amount, expenseDate: iso(ago(day)) })

  // Final stock levels (some below their alert) + matching notifications.
  db.movements = []
  db.notifications = []
  db.products.forEach((p, i) => {
    p.quantity = dec(prods[i][7], 3)
    if (Number(p.quantity) <= Number(p.minQtyAlert)) {
      db.notifications.push({ id: nextId('notifications'), type: 'low_stock', productId: p.id, isRead: false, createdAt: stamp(ago(1)), message: `Low stock: ${p.name} (${Number(p.quantity)} left, alert at ${Number(p.minQtyAlert)})` })
    }
    db.movements.push({ id: nextId('movements'), productId: p.id, type: 'purchase', quantity: p.quantity, unitCost: p.purchasePrice, unitPrice: null, documentId: null, userId: 4, createdAt: stamp(ago(60)) })
  })
  save()
}

export function ensureSeeded() {
  const db = getDb()
  if (db.users.length === 0) seedDb()
}
export function resetDemoData() { resetDb(); ensureSeeded() }

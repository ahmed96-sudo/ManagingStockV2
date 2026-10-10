import { ApiError } from '@/lib/types'
import type { Doc, DocCreateInput, DocLine, DocRow, DocType, PaymentInput, Product, User } from '@/lib/types'
import { addMoney, cmpMoney, fromCents, isPositive, lineTotals, subMoney, toCents } from '@/lib/money'
import { nowTs } from '@/lib/dates'
import { getDb, nextId } from './db'
import type { CreditRow } from './db'

const PREFIX: Record<DocType, string> = { invoice: 'INV', draft: 'DRF', delivery_note: 'BL', uninvoiced: 'UNV', credit_note: 'CN' }

export const err = (status: number, message: string) => new ApiError(status, message)

export function docNumber(type: DocType, year: number): { number: string; seq: number } {
  const db = getDb()
  const k = `${type}-${year}`
  db.counters[k] = (db.counters[k] ?? 0) + 1
  const seq = db.counters[k]
  return { number: `${PREFIX[type]}-${year}-${String(seq).padStart(4, '0')}`, seq }
}

export const dec = (n: number | string, scale = 2): string => Number(n).toFixed(scale)

export function findProduct(id: number): Product {
  const p = getDb().products.find((x) => x.id === id)
  if (!p) throw err(404, 'Product not found')
  return p
}

export function moveStock(p: Product, delta: number, type: 'purchase' | 'sale' | 'return' | 'adjust', extra: { unitCost?: string; unitPrice?: string; documentId?: number; userId?: number; at?: string } = {}) {
  const db = getDb()
  p.quantity = dec(Number(p.quantity) + delta, 3)
  p.updatedAt = extra.at ?? nowTs()
  db.movements.push({
    id: nextId('movements'), productId: p.id, type, quantity: dec(delta, 3), unitCost: extra.unitCost ?? p.purchasePrice,
    unitPrice: extra.unitPrice ?? null, documentId: extra.documentId ?? null, userId: extra.userId ?? null, createdAt: extra.at ?? nowTs(),
  })
  if (delta < 0 && Number(p.quantity) <= Number(p.minQtyAlert)) {
    if (!db.notifications.some((n) => n.productId === p.id && !n.isRead)) {
      db.notifications.push({
        id: nextId('notifications'), type: 'low_stock', productId: p.id, isRead: false, createdAt: extra.at ?? nowTs(),
        message: `Low stock: ${p.name} (${Number(p.quantity)} left, alert at ${Number(p.minQtyAlert)})`,
      })
    }
  }
}

function validatePayments(payments: PaymentInput[], total: string, hasClient: boolean) {
  let paid = '0.00'
  for (const p of payments) {
    if (!isPositive(p.amount)) throw err(400, 'Payment amount must be greater than zero')
    if (p.method === 'cheque' && !p.chequeNumber?.trim()) throw err(400, 'Cheque payments need a cheque number')
    paid = addMoney(paid, p.amount)
  }
  if (cmpMoney(paid, total) > 0) throw err(400, 'Payments exceed the document total')
  const remaining = subMoney(total, paid)
  if (isPositive(remaining) && !hasClient) throw err(400, 'A credit sale needs a client')
  return remaining
}

function savePayments(payments: PaymentInput[], ctx: { documentId: number; clientId: number | null; userId: number; at: string }) {
  const db = getDb()
  for (const p of payments) {
    db.payments.push({
      id: nextId('payments'), method: p.method, amount: dec(p.amount), chequeNumber: p.chequeNumber?.trim() || null,
      bank: p.bank?.trim() || null, documentId: ctx.documentId, supplierInvoiceId: null, clientId: ctx.clientId,
      supplierId: null, userId: ctx.userId, createdAt: ctx.at,
    })
  }
}

export function creditView(c: CreditRow) {
  const db = getDb()
  const paid = db.creditPayments.filter((p) => p.creditId === c.id).reduce((s, p) => addMoney(s, p.amount), '0.00')
  return { paid, balance: subMoney(c.amount, paid) }
}

export function priceLines(type: DocCreateInput['type'], input: DocCreateInput['lines']): DocLine[] {
  const defTva = getDb().company?.defaultTvaRate ?? '0.00'
  return input.map((l) => {
    const p = findProduct(l.productId)
    if (!(Number(l.quantity) > 0)) throw err(400, 'Quantity must be greater than zero')
    const price = type === 'draft' && isPositive(p.quotePrice) ? p.quotePrice : p.sellingPrice
    const rate = dec(l.tvaRate ?? defTva)
    const disc = dec(l.discountPercent ?? 0)
    const t = lineTotals({ quantity: l.quantity, unitPrice: price, discountPercent: disc, tvaRate: rate })
    return {
      id: 0, productId: p.id, description: p.name, quantity: dec(l.quantity, 3), unitPrice: price, unitCost: p.purchasePrice,
      discountPercent: disc, tvaRate: rate, lineSubtotal: t.lineSubtotal, tvaAmount: t.tvaAmount, lineTotal: t.lineTotal,
    }
  })
}

/** Build + persist a sale/quote. `opts.at` lets the seeder back-date documents. */
export function createDocument(user: User, input: DocCreateInput, opts: { at?: string; skipStock?: boolean } = {}): Doc {
  const db = getDb()
  const type = input.type
  if (!['invoice', 'draft', 'delivery_note', 'uninvoiced'].includes(type)) throw err(400, 'Validation failed')
  if (!input.lines?.length) throw err(400, 'A document needs at least one line')
  const client = input.clientId ? db.clients.find((c) => c.id === input.clientId) : null
  if (input.clientId && !client) throw err(404, 'Client not found')
  if (type === 'invoice' && !client?.ice) throw err(400, 'The client must have a Tax ID to be invoiced')
  const payments = input.payments ?? []
  if (type === 'draft' && payments.length) throw err(400, 'Drafts do not take payments')
  const at = opts.at ?? nowTs()
  const date = input.documentDate ?? at.slice(0, 10)
  const lines = priceLines(type, input.lines)
  const tot = lines.reduce(
    (a, l) => ({
      sub: a.sub + toCents(l.lineSubtotal), tva: a.tva + toCents(l.tvaAmount),
      disc: a.disc + (toCents(lineTotals({ quantity: l.quantity, unitPrice: l.unitPrice }).lineSubtotal) - toCents(l.lineSubtotal)),
    }),
    { sub: 0n, tva: 0n, disc: 0n },
  )
  const total = fromCents(tot.sub + tot.tva)

  if (type !== 'draft' && !opts.skipStock) {
    const need = new Map<number, number>()
    for (const l of lines) need.set(l.productId, (need.get(l.productId) ?? 0) + Number(l.quantity))
    for (const [pid, q] of need) {
      const p = findProduct(pid)
      if (q > Number(p.quantity)) throw err(409, `Insufficient stock for "${p.name}" (available ${Number(p.quantity)})`)
    }
  }
  const remaining = type === 'draft' ? '0.00' : validatePayments(payments, total, !!client)

  const year = Number(date.slice(0, 4))
  const { number, seq } = docNumber(type, year)
  const id = nextId('docs')
  lines.forEach((l) => { l.id = nextId('lines') })
  const doc: Doc = {
    id, type, number, year, seq, clientId: client?.id ?? null, userId: user.id, documentDate: date,
    subtotal: fromCents(tot.sub), discountTotal: fromCents(tot.disc), tvaTotal: fromCents(tot.tva), total,
    relatedDocumentId: null, note: input.note?.trim() || null, createdAt: at,
    client: client ? { id: client.id, name: client.name, ice: client.ice, email: client.email, address: client.address, phone: client.phone } : null,
    lines, payments: [], credits: [],
  }
  db.docs.push(doc)
  if (type !== 'draft') {
    for (const l of lines) moveStock(findProduct(l.productId), -Number(l.quantity), 'sale', { unitPrice: l.unitPrice, unitCost: l.unitCost, documentId: id, userId: user.id, at })
    savePayments(payments, { documentId: id, clientId: client?.id ?? null, userId: user.id, at })
    if (isPositive(remaining)) {
      db.credits.push({ id: nextId('credits'), amount: remaining, clientId: client!.id, supplierId: null, documentId: id, supplierInvoiceId: null, createdAt: at })
    }
  }
  return hydrate(doc)
}

/** Re-derive payments/credits from the tables so a document always reflects current state. */
export function hydrate(doc: Doc): Doc {
  const db = getDb()
  return {
    ...doc,
    payments: db.payments.filter((p) => p.documentId === doc.id).map((p) => ({ id: p.id, method: p.method, amount: p.amount, chequeNumber: p.chequeNumber, bank: p.bank })),
    credits: db.credits.filter((c) => c.documentId === doc.id).map((c) => ({ id: c.id, amount: c.amount, ...creditView(c), clientId: c.clientId })),
  }
}

export const docRow = (d: Doc): DocRow => {
  const { client, lines: _l, payments: _p, credits: _c, ...rest } = d
  void _l; void _p; void _c
  return { ...rest, clientName: client?.name ?? null }
}

export function convertDocument(user: User, id: number, payments: PaymentInput[] = []): Doc {
  const db = getDb()
  const doc = db.docs.find((d) => d.id === id)
  if (!doc) throw err(404, 'Document not found')
  if (!['draft', 'delivery_note', 'uninvoiced'].includes(doc.type)) throw err(400, 'Only drafts, delivery notes and un-invoiced sales can be converted')
  if (!doc.client?.ice) throw err(400, 'The client must have a Tax ID to be invoiced')
  const wasDraft = doc.type === 'draft'
  if (!wasDraft && payments.length) throw err(400, 'Payments are only accepted when converting a draft')
  const at = nowTs()
  if (wasDraft) {
    for (const l of doc.lines) {
      const p = findProduct(l.productId)
      if (Number(l.quantity) > Number(p.quantity)) throw err(409, `Insufficient stock for "${p.name}" (available ${Number(p.quantity)})`)
    }
    const remaining = validatePayments(payments, doc.total, true)
    for (const l of doc.lines) moveStock(findProduct(l.productId), -Number(l.quantity), 'sale', { unitPrice: l.unitPrice, unitCost: l.unitCost, documentId: doc.id, userId: user.id })
    savePayments(payments, { documentId: doc.id, clientId: doc.clientId, userId: user.id, at })
    if (isPositive(remaining)) db.credits.push({ id: nextId('credits'), amount: remaining, clientId: doc.clientId, supplierId: null, documentId: doc.id, supplierInvoiceId: null, createdAt: at })
  }
  const year = Number(doc.documentDate.slice(0, 4))
  const { number, seq } = docNumber('invoice', year)
  doc.type = 'invoice'; doc.number = number; doc.seq = seq; doc.year = year
  return hydrate(doc)
}

export function deleteDocument(user: User, id: number) {
  const db = getDb()
  const doc = db.docs.find((d) => d.id === id)
  if (!doc) throw err(404, 'Document not found')
  if (doc.type === 'credit_note') throw err(409, 'Credit notes cannot be deleted')
  if (db.docs.some((d) => d.relatedDocumentId === id)) throw err(409, 'Referenced by other records')
  if (doc.type !== 'draft') for (const l of doc.lines) moveStock(findProduct(l.productId), Number(l.quantity), 'adjust', { documentId: id, userId: user.id })
  const credIds = db.credits.filter((c) => c.documentId === id).map((c) => c.id)
  db.creditPayments = db.creditPayments.filter((p) => !credIds.includes(p.creditId))
  db.credits = db.credits.filter((c) => c.documentId !== id)
  db.payments = db.payments.filter((p) => p.documentId !== id)
  db.docs = db.docs.filter((d) => d.id !== id)
}

export interface ReturnInput {
  relatedDocumentId: number; lines: { productId: number; quantity: number | string }[]
  refundMethod: 'cash' | 'cheque' | 'credit'; chequeNumber?: string; bank?: string; note?: string
}

export function createReturn(user: User, input: ReturnInput): Doc {
  const db = getDb()
  const orig = db.docs.find((d) => d.id === input.relatedDocumentId)
  if (!orig) throw err(404, 'Document not found')
  if (!['invoice', 'delivery_note', 'uninvoiced'].includes(orig.type)) throw err(400, 'Returns work against invoices, delivery notes or un-invoiced sales')
  if (!input.lines?.length) throw err(400, 'Pick at least one line to return')
  if (input.refundMethod === 'credit' && !orig.clientId) throw err(400, 'A credit refund needs a client')
  if (input.refundMethod === 'cheque' && !input.chequeNumber?.trim()) throw err(400, 'Cheque refunds need a cheque number')

  const returned = (pid: number) => db.docs.filter((d) => d.type === 'credit_note' && d.relatedDocumentId === orig.id).flatMap((d) => d.lines).filter((l) => l.productId === pid).reduce((s, l) => s + Number(l.quantity), 0)
  const lines: DocLine[] = input.lines.map((r) => {
    const ol = orig.lines.find((l) => l.productId === r.productId)
    if (!ol) throw err(400, 'Product was not on the original document')
    const q = Number(r.quantity)
    if (!(q > 0)) throw err(400, 'Quantity must be greater than zero')
    const left = Number(ol.quantity) - returned(r.productId)
    if (q > left) throw err(409, `Only ${left} of "${ol.description}" can still be returned`)
    const t = lineTotals({ quantity: q, unitPrice: ol.unitPrice, discountPercent: ol.discountPercent, tvaRate: ol.tvaRate })
    return { ...ol, id: nextId('lines'), quantity: dec(q, 3), lineSubtotal: t.lineSubtotal, tvaAmount: t.tvaAmount, lineTotal: t.lineTotal }
  })
  const sub = lines.reduce((s, l) => s + toCents(l.lineSubtotal), 0n)
  const tva = lines.reduce((s, l) => s + toCents(l.tvaAmount), 0n)
  const disc = lines.reduce((s, l) => s + (toCents(lineTotals({ quantity: l.quantity, unitPrice: l.unitPrice }).lineSubtotal) - toCents(l.lineSubtotal)), 0n)
  const total = fromCents(sub + tva)
  const at = nowTs()
  const date = at.slice(0, 10)
  const { number, seq } = docNumber('credit_note', Number(date.slice(0, 4)))
  const id = nextId('docs')
  const cn: Doc = {
    id, type: 'credit_note', number, year: Number(date.slice(0, 4)), seq, clientId: orig.clientId, userId: user.id, documentDate: date,
    subtotal: fromCents(sub), discountTotal: fromCents(disc), tvaTotal: fromCents(tva), total, relatedDocumentId: orig.id,
    note: input.note?.trim() || null, createdAt: at, client: orig.client, lines, payments: [], credits: [],
  }
  db.docs.push(cn)
  for (const l of lines) moveStock(findProduct(l.productId), Number(l.quantity), 'return', { documentId: id, userId: user.id, unitPrice: l.unitPrice, unitCost: l.unitCost })

  let refund = total
  if (input.refundMethod === 'credit') {
    // Reduce what the client still owes: this document's credit first, then their oldest credits.
    const open = db.credits
      .filter((c) => c.clientId === orig.clientId)
      .sort((a, b) => (a.documentId === orig.id ? -1 : 0) - (b.documentId === orig.id ? -1 : 0) || a.id - b.id)
    for (const c of open) {
      if (!isPositive(refund)) break
      const { balance } = creditView(c)
      if (!isPositive(balance)) continue
      const take = cmpMoney(balance, refund) < 0 ? balance : refund
      db.creditPayments.push({ id: nextId('creditPayments'), creditId: c.id, amount: take, method: null, createdAt: at })
      refund = subMoney(refund, take)
    }
  }
  if (isPositive(refund)) {
    const method = input.refundMethod === 'cheque' ? 'cheque' : 'cash'
    db.payments.push({
      id: nextId('payments'), method, amount: `-${refund}`, chequeNumber: method === 'cheque' ? input.chequeNumber!.trim() : null,
      bank: input.bank?.trim() || null, documentId: id, supplierInvoiceId: null, clientId: orig.clientId, supplierId: null, userId: user.id, createdAt: at,
    })
  }
  return hydrate(cn)
}

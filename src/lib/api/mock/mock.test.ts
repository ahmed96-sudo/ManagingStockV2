import { ApiError } from '@/lib/types'
import type { Client, Credit, Doc, Product } from '@/lib/types'
import { SESSION_KEY } from './db'
import { mockRequest } from './handlers'
import { resetDemoData } from './seed'

const call = <T,>(method: string, path: string, body?: unknown, query?: Record<string, string>) => mockRequest(method, path, { body, query }) as Promise<T>
const login = (email: string) => call('POST', '/auth/login', { email, password: 'password123' })
const status = async (p: Promise<unknown>) => { try { await p; return 200 } catch (e) { return e instanceof ApiError ? e.status : -1 } }

beforeEach(() => { resetDemoData() })

describe('mock API mirrors the backend contract', () => {
  it('rejects bad logins and 401s without a session', async () => {
    expect(await status(call('POST', '/auth/login', { email: 'admin@demo.com', password: 'nope' }))).toBe(401)
    expect(await status(call('GET', '/auth/me'))).toBe(401)
    await login('cashier@demo.com')
    expect(((await call('GET', '/auth/me')) as { role: string }).role).toBe('cashier')
    expect(localStorage.getItem(SESSION_KEY)).toBeTruthy()
  })

  it('enforces roles (cashier cannot see the dashboard or ledger, stock cannot create sales)', async () => {
    await login('cashier@demo.com')
    expect(await status(call('GET', '/dashboard/summary'))).toBe(403)
    expect(await status(call('GET', '/ledger'))).toBe(403)
    await login('stock@demo.com')
    expect(await status(call('POST', '/documents', { type: 'uninvoiced', lines: [{ productId: 1, quantity: 1 }] }))).toBe(403)
    await login('manager@demo.com')
    expect(await status(call('GET', '/dashboard/summary'))).toBe(200)
    expect(await status(call('GET', '/users'))).toBe(403)
    await login('admin@demo.com')
    expect(await status(call('GET', '/users'))).toBe(200)
  })

  it('creates a cash sale, takes stock and prices on the server', async () => {
    await login('cashier@demo.com')
    const before = await call<Product>('GET', '/products/1')
    const d = await call<Doc>('POST', '/documents', { type: 'uninvoiced', lines: [{ productId: 1, quantity: 2, discountPercent: 10, tvaRate: 20 }], payments: [{ method: 'cash', amount: '27.00' }] })
    expect(d.number).toMatch(/^UNV-\d{4}-\d{4}$/)
    expect(d.total).toBe('27.00') // 2 x 12.50 x 0.9 = 22.50 + 20% tax = 27.00
    expect(d.credits).toHaveLength(0)
    const after = await call<Product>('GET', '/products/1')
    expect(Number(before.quantity) - Number(after.quantity)).toBe(2)
  })

  it('turns the unpaid part into a client credit, and demands a client for it', async () => {
    await login('cashier@demo.com')
    expect(await status(call('POST', '/documents', { type: 'uninvoiced', lines: [{ productId: 1, quantity: 1 }], payments: [] }))).toBe(400)
    const d = await call<Doc>('POST', '/documents', { type: 'uninvoiced', clientId: 4, lines: [{ productId: 1, quantity: 1, tvaRate: 0 }], payments: [{ method: 'cash', amount: 2 }] })
    expect(d.credits[0].balance).toBe('10.50')
    expect(await status(call('POST', '/documents', { type: 'uninvoiced', clientId: 4, lines: [{ productId: 1, quantity: 1, tvaRate: 0 }], payments: [{ method: 'cash', amount: 99 }] }))).toBe(400) // overpay
  })

  it('requires a Tax ID for invoices and reports insufficient stock without saving', async () => {
    await login('manager@demo.com')
    const noIce = (await call<Client[]>('GET', '/clients')).find((c) => !c.ice)!
    expect(await status(call('POST', '/documents', { type: 'invoice', clientId: noIce.id, lines: [{ productId: 1, quantity: 1 }], payments: [{ method: 'cash', amount: 99 }] }))).toBe(400)
    const stock = Number((await call<Product>('GET', '/products/6')).quantity)
    await expect(call('POST', '/documents', { type: 'uninvoiced', lines: [{ productId: 6, quantity: stock + 1 }], payments: [] })).rejects.toThrow(/Insufficient stock for "Circular Saw 1200W"/)
    expect(Number((await call<Product>('GET', '/products/6')).quantity)).toBe(stock)
  })

  it('drafts do not touch stock; converting one to an invoice takes stock and renumbers', async () => {
    await login('manager@demo.com')
    const before = Number((await call<Product>('GET', '/products/1')).quantity)
    const draft = await call<Doc>('POST', '/documents', { type: 'draft', clientId: 1, lines: [{ productId: 1, quantity: 3, tvaRate: 0 }] })
    expect(draft.number).toMatch(/^DRF-/)
    expect(Number((await call<Product>('GET', '/products/1')).quantity)).toBe(before)
    const inv = await call<Doc>('POST', `/documents/${draft.id}/convert`, { payments: [{ method: 'cash', amount: 1 }] })
    expect(inv.type).toBe('invoice'); expect(inv.number).toMatch(/^INV-/)
    expect(Number((await call<Product>('GET', '/products/1')).quantity)).toBe(before - 3)
    expect(inv.credits[0].balance).not.toBe('0.00')
  })

  it('returns restock goods and refund through credit first, then cash', async () => {
    await login('manager@demo.com')
    const sale = await call<Doc>('POST', '/documents', { type: 'invoice', clientId: 1, lines: [{ productId: 1, quantity: 4, tvaRate: 0 }], payments: [{ method: 'cash', amount: 10 }] }) // total 50, credit 40
    const stock = Number((await call<Product>('GET', '/products/1')).quantity)
    const cn = await call<Doc>('POST', '/returns', { relatedDocumentId: sale.id, lines: [{ productId: 1, quantity: 1 }], refundMethod: 'credit' })
    expect(cn.number).toMatch(/^CN-/); expect(cn.total).toBe('12.50')
    expect(Number((await call<Product>('GET', '/products/1')).quantity)).toBe(stock + 1)
    const credit = (await call<Credit[]>('GET', '/credits', undefined, { party: 'client' })).find((c) => c.documentId === sale.id)!
    expect(credit.balance).toBe('27.50')
    await expect(call('POST', '/returns', { relatedDocumentId: sale.id, lines: [{ productId: 1, quantity: 4 }], refundMethod: 'cash' })).rejects.toThrow(/Only 3 of "Claw Hammer 16oz" can still be returned/)
  })

  it('records credit payments and rejects overpayment', async () => {
    await login('finance@demo.com')
    const open = (await call<Credit[]>('GET', '/credits', undefined, { party: 'client', open: 'true' }))[0]
    expect(await status(call('POST', `/credits/${open.id}/payments`, { method: 'cash', amount: Number(open.balance) + 1 }))).toBe(409)
    const r = await call<Credit>('POST', `/credits/${open.id}/payments`, { method: 'cash', amount: open.balance })
    expect(r.balance).toBe('0.00')
  })

  it('serves dashboard numbers for managers', async () => {
    await login('manager@demo.com')
    const s = await call<{ totalSales: string; netProfit: string }>('GET', '/dashboard/summary', undefined, { from: '2000-01-01', to: '2999-12-31' })
    expect(Number(s.totalSales)).toBeGreaterThan(0)
    const chart = await call<unknown[]>('GET', '/dashboard/chart', undefined, { year: String(new Date().getFullYear()) })
    expect(chart).toHaveLength(12)
  })
})

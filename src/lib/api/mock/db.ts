import type {
  Category, Client, ClientGroup, Company, Doc, Expense, Notification, PayMethod, Product, StockMovement,
  Supplier, SupplierInvoice, User,
} from '@/lib/types'

export interface UserRow extends User { password: string }
export interface PaymentRow {
  id: number; method: PayMethod; amount: string; chequeNumber: string | null; bank: string | null
  documentId: number | null; supplierInvoiceId: number | null; clientId: number | null; supplierId: number | null
  userId: number | null; createdAt: string
}
export interface CreditRow {
  id: number; amount: string; clientId: number | null; supplierId: number | null; documentId: number | null
  supplierInvoiceId: number | null; createdAt: string
}
export interface CreditPaymentRow { id: number; creditId: number; amount: string; method: PayMethod | null; createdAt: string }

export interface DB {
  ids: Record<string, number>
  counters: Record<string, number>
  users: UserRow[]
  company: Company | null
  categories: Category[]
  suppliers: Supplier[]
  clientGroups: ClientGroup[]
  clients: Client[]
  products: Product[]
  movements: StockMovement[]
  docs: Doc[]
  payments: PaymentRow[]
  credits: CreditRow[]
  creditPayments: CreditPaymentRow[]
  supplierInvoices: SupplierInvoice[]
  expenses: Expense[]
  notifications: Notification[]
}

const KEY = 'ms_mock_db_v1'
export const SESSION_KEY = 'ms_mock_session_v1'

let db: DB | null = null

export const emptyDb = (): DB => ({
  ids: {}, counters: {}, users: [], company: null, categories: [], suppliers: [], clientGroups: [], clients: [],
  products: [], movements: [], docs: [], payments: [], credits: [], creditPayments: [], supplierInvoices: [],
  expenses: [], notifications: [],
})

export function getDb(): DB {
  if (db) return db
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) { db = JSON.parse(raw) as DB; return db }
  } catch { /* storage unavailable: fall through to a fresh seed */ }
  db = emptyDb()
  return db
}
export function setDb(next: DB) { db = next; save() }
export function save() {
  try { if (db) localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* ignore */ }
}
export function resetDb() {
  db = null
  try { localStorage.removeItem(KEY); localStorage.removeItem(SESSION_KEY) } catch { /* ignore */ }
}
export function nextId(table: string): number {
  const d = getDb()
  d.ids[table] = (d.ids[table] ?? 0) + 1
  return d.ids[table]
}

export type Role = 'admin' | 'manager' | 'finance' | 'stock' | 'cashier'
export type Unit = 'kg' | 'm' | 'unit'
export type DocType = 'invoice' | 'draft' | 'delivery_note' | 'uninvoiced' | 'credit_note'
export type PayMethod = 'cash' | 'cheque'

/** Money, quantities and rates arrive from the API as strings. */
export type Dec = string

export interface User { id: number; name: string; email: string; role: Role; isActive: boolean }
export interface Company {
  id: number; companyName: string; phoneNumber: string; email: string | null; address: string
  businessLicense: string | null; taxIdNumber: string | null; commercialRegister: string | null
  socialSecurityNo: string | null; commonBusinessId: string | null; logoPath: string | null
  defaultTvaRate: Dec; updatedAt: string
}
export interface Category { id: number; name: string; createdAt: string }
export interface Supplier {
  id: number; companyName: string; contactName: string; phone1: string; phone2: string | null
  fax: string | null; address: string | null; activities: string | null; createdAt: string
}
export interface ClientGroup { id: number; name: string }
export interface Client {
  id: number; name: string; phone: string | null; email: string | null; ice: string | null
  address: string | null; groupId: number | null; createdAt: string
}
export interface Product {
  id: number; barcode: string; reference: string; name: string; description: string | null
  unit: Unit; packaging: string | null; imagePath: string | null; quantity: Dec; minQtyAlert: Dec
  quotePrice: Dec; purchasePrice: Dec; sellingPrice: Dec; categoryId: number; supplierId: number | null
  createdAt: string; updatedAt: string
}
export interface StockMovement {
  id: number; productId: number; type: 'purchase' | 'sale' | 'return' | 'adjust'; quantity: Dec
  unitCost: Dec | null; unitPrice: Dec | null; documentId: number | null; userId: number | null; createdAt: string
}
export interface DocLine {
  id: number; productId: number; description: string; quantity: Dec; unitPrice: Dec; unitCost: Dec
  discountPercent: Dec; tvaRate: Dec; lineSubtotal: Dec; tvaAmount: Dec; lineTotal: Dec
}
export interface DocPayment { id: number; method: PayMethod; amount: Dec; chequeNumber: string | null; bank: string | null }
export interface DocCredit { id: number; amount: Dec; paid: Dec; balance: Dec; clientId: number | null }
export interface DocRow {
  id: number; type: DocType; number: string; year: number; seq: number; clientId: number | null; userId: number
  documentDate: string; subtotal: Dec; discountTotal: Dec; tvaTotal: Dec; total: Dec
  relatedDocumentId: number | null; note: string | null; createdAt: string; clientName: string | null
}
export interface Doc extends Omit<DocRow, 'clientName'> {
  client: Pick<Client, 'id' | 'name' | 'ice' | 'email' | 'address' | 'phone'> | null
  lines: DocLine[]; payments: DocPayment[]; credits: DocCredit[]
}
export interface PaymentInput { method: PayMethod; amount: number | string; chequeNumber?: string; bank?: string }
export interface DocCreateInput {
  type: Exclude<DocType, 'credit_note'>; clientId?: number | null; documentDate?: string; note?: string
  lines: { productId: number; quantity: number | string; discountPercent?: number | string; tvaRate?: number | string }[]
  payments?: PaymentInput[]
}
export interface LedgerRow {
  id: number; method: PayMethod; amount: Dec; chequeNumber: string | null; bank: string | null
  documentId: number | null; supplierInvoiceId: number | null; clientId: number | null; supplierId: number | null
  userId: number | null; createdAt: string; clientName: string | null; supplierName: string | null
}
export interface Credit {
  id: number; amount: Dec; clientId: number | null; supplierId: number | null; documentId: number | null
  supplierInvoiceId: number | null; createdAt: string; partyName: string; paid: Dec; balance: Dec
}
export interface CreditDetail extends Credit {
  payments: { id: number; creditId: number; amount: Dec; method: PayMethod | null; createdAt: string }[]
}
export interface SupplierInvoice {
  id: number; supplierId: number; reference: string; total: Dec; invoiceDate: string; createdAt: string
}
export interface Expense { id: number; description: string; amount: Dec; expenseDate: string }
export interface Notification { id: number; type: 'low_stock' | 'info'; message: string; productId: number | null; isRead: boolean; createdAt: string }
export interface DashSummary { from: string; to: string; totalSales: Dec; unitsSold: Dec; grossProfit: Dec; expenses: Dec; netProfit: Dec }
export interface ChartPoint { month: string; sales: Dec; profit: Dec }
export interface Me extends User { csrfToken: string }

export class ApiError extends Error {
  status: number
  issues?: { path: (string | number)[]; message: string }[]
  constructor(status: number, message: string, issues?: ApiError['issues']) {
    super(message)
    this.status = status
    this.issues = issues
  }
}

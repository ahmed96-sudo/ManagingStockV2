import type { Role } from './types'

/** Areas map to the handoff doc §5 matrix. The server stays the authority. */
export type Area =
  | 'dashboard' | 'notifications' | 'pos' | 'documents' | 'returns' | 'convertDelete'
  | 'productsRead' | 'productsWrite' | 'suppliers' | 'clientsRead' | 'clientsWrite' | 'clientsDelete'
  | 'finance' | 'users' | 'settings'

const M: Record<Area, Role[]> = {
  dashboard: ['manager', 'finance'],
  notifications: ['manager', 'finance', 'stock'],
  pos: ['manager', 'cashier'],
  documents: ['manager', 'finance', 'cashier'],
  returns: ['manager', 'finance'],
  convertDelete: ['manager', 'finance'],
  productsRead: ['manager', 'finance', 'stock', 'cashier'],
  productsWrite: ['manager', 'stock'],
  suppliers: ['manager', 'finance', 'stock'],
  clientsRead: ['manager', 'finance', 'stock', 'cashier'],
  clientsWrite: ['manager', 'finance', 'cashier'],
  clientsDelete: ['manager', 'finance'],
  finance: ['manager', 'finance'], // ledgers, credits, expenses
  users: [],
  settings: [],
}

/** admin always passes. */
export const can = (role: Role | undefined | null, area: Area): boolean => !!role && (role === 'admin' || M[area].includes(role))

export const homeFor = (role: Role): string =>
  role === 'cashier' ? '/pos' : role === 'stock' ? '/products' : '/'

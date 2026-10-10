import { can, homeFor } from './permissions'
import type { Area } from './permissions'
import type { Role } from './types'

const expected: Record<Role, Area[]> = {
  admin: ['dashboard', 'notifications', 'pos', 'documents', 'returns', 'convertDelete', 'productsRead', 'productsWrite', 'suppliers', 'clientsRead', 'clientsWrite', 'clientsDelete', 'finance', 'users', 'settings'],
  manager: ['dashboard', 'notifications', 'pos', 'documents', 'returns', 'convertDelete', 'productsRead', 'productsWrite', 'suppliers', 'clientsRead', 'clientsWrite', 'clientsDelete', 'finance'],
  finance: ['dashboard', 'notifications', 'documents', 'returns', 'convertDelete', 'productsRead', 'suppliers', 'clientsRead', 'clientsWrite', 'clientsDelete', 'finance'],
  stock: ['notifications', 'productsRead', 'productsWrite', 'suppliers', 'clientsRead'],
  cashier: ['pos', 'documents', 'productsRead', 'clientsRead', 'clientsWrite'],
}
const ALL = expected.admin

describe('permissions (handoff §5)', () => {
  for (const role of Object.keys(expected) as Role[]) {
    it(`${role} gets exactly its areas`, () => {
      expect(ALL.filter((a) => can(role, a)).sort()).toEqual([...expected[role]].sort())
    })
  }
  it('has no access without a role', () => { expect(can(undefined, 'dashboard')).toBe(false) })
  it('redirects each role to its home', () => {
    expect(homeFor('admin')).toBe('/'); expect(homeFor('manager')).toBe('/'); expect(homeFor('finance')).toBe('/')
    expect(homeFor('cashier')).toBe('/pos'); expect(homeFor('stock')).toBe('/products')
  })
})

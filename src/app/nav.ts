import { ArrowLeftRight, BanknoteArrowDown, Boxes, Building2, FileText, HandCoins, LayoutDashboard, Settings, ShoppingCart, Undo2, Users, UserCog } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Area } from '@/lib/permissions'
import type { Key } from '@/lib/i18n'

export interface NavItem { path: string; label: Key; icon: LucideIcon; area: Area | null; group: Key }

/** Single source for the sidebar, bottom bar and route guards. `area: null` = any signed-in user. */
export const NAV: NavItem[] = [
  { path: '/', label: 'nav.dashboard', icon: LayoutDashboard, area: 'dashboard', group: 'nav.group.overview' },
  { path: '/pos', label: 'nav.pos', icon: ShoppingCart, area: 'pos', group: 'nav.group.sell' },
  { path: '/documents', label: 'nav.documents', icon: FileText, area: 'documents', group: 'nav.group.sell' },
  { path: '/returns', label: 'nav.returns', icon: Undo2, area: 'returns', group: 'nav.group.sell' },
  { path: '/products', label: 'nav.products', icon: Boxes, area: 'productsRead', group: 'nav.group.inventory' },
  { path: '/suppliers', label: 'nav.suppliers', icon: Building2, area: 'suppliers', group: 'nav.group.inventory' },
  { path: '/clients', label: 'nav.clients', icon: Users, area: 'clientsRead', group: 'nav.group.people' },
  { path: '/credits', label: 'nav.credits', icon: HandCoins, area: 'finance', group: 'nav.group.finance' },
  { path: '/ledger', label: 'nav.ledger', icon: ArrowLeftRight, area: 'finance', group: 'nav.group.finance' },
  { path: '/expenses', label: 'nav.expenses', icon: BanknoteArrowDown, area: 'finance', group: 'nav.group.finance' },
  { path: '/users', label: 'nav.users', icon: UserCog, area: 'users', group: 'nav.group.admin' },
  { path: '/settings', label: 'nav.settings', icon: Settings, area: 'settings', group: 'nav.group.admin' },
]

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { Bell, CheckCheck, Ellipsis, LogOut, Moon, PackageOpen, Sun, SunMoon } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { NAV } from '@/app/nav'
import type { NavItem } from '@/app/nav'
import { api } from '@/lib/api'
import type { Notification } from '@/lib/types'
import { t } from '@/lib/i18n'
import type { Key } from '@/lib/i18n'
import { useAsync } from '@/lib/useAsync'
import { getTheme, setTheme } from '@/lib/theme'
import type { Theme } from '@/lib/theme'
import { formatDateTime } from '@/lib/dates'
import { Modal } from '@/components/ui/Modal'
import DemoBadge from './DemoBadge'
import { Spinner, cx } from '@/components/ui/primitives'

export function useVisibleNav(): NavItem[] {
  const { can } = useAuth()
  return useMemo(() => NAV.filter((n) => n.area === null || can(n.area)), [can])
}

function BrandMark() {
  return <span className="grid size-9 place-items-center rounded-xl bg-accent text-[#06222a]"><PackageOpen className="size-5" strokeWidth={2.4} aria-hidden /></span>
}

function Sidebar({ items }: { items: NavItem[] }) {
  const groups = useMemo(() => {
    const m = new Map<Key, NavItem[]>()
    items.forEach((i) => m.set(i.group, [...(m.get(i.group) ?? []), i]))
    return [...m.entries()]
  }, [items])
  return (
    <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col bg-sidebar lg:flex">
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-sidebar-line px-5">
        <BrandMark />
        <span className="text-[17px] font-extrabold tracking-tight text-white">ManagingStock</span>
      </div>
      <nav aria-label={t('nav.main')} className="flex-1 overflow-y-auto px-3 py-4">
        {groups.map(([g, list]) => (
          <div key={g} className="mb-5">
            <p className="mb-1.5 px-3 text-[11px] font-bold tracking-[0.08em] text-sidebar-fg/70 uppercase">{t(g)}</p>
            <ul className="space-y-0.5">
              {list.map((n) => (
                <li key={n.path}>
                  <NavLink to={n.path} end={n.path === '/'} className={({ isActive }) => cx('relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors', isActive ? 'bg-white/10 text-white' : 'text-sidebar-fg hover:bg-white/5 hover:text-white')}>
                    {({ isActive }) => (<>
                      {isActive && <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-accent" aria-hidden />}
                      <n.icon className={cx('size-[18px] shrink-0', isActive && 'text-accent')} aria-hidden />
                      {t(n.label)}
                    </>)}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  )
}

const MAX_TABS = 5
function BottomBar({ items }: { items: NavItem[] }) {
  const [more, setMore] = useState(false)
  const { pathname } = useLocation()
  const overflow = items.length > MAX_TABS
  const tabs = overflow ? items.slice(0, MAX_TABS - 1) : items
  const rest = overflow ? items.slice(MAX_TABS - 1) : []
  const moreActive = rest.some((n) => n.path !== '/' && pathname.startsWith(n.path))
  const tab = 'relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold transition-colors'
  return (
    <>
      <nav aria-label={t('nav.main')} data-testid="bottom-bar" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-sidebar-line bg-sidebar pb-[env(safe-area-inset-bottom)] lg:hidden">
        {tabs.map((n) => (
          <NavLink key={n.path} to={n.path} end={n.path === '/'} className={({ isActive }) => cx(tab, isActive ? 'text-white' : 'text-sidebar-fg')}>
            {({ isActive }) => (<>
              {isActive && <span className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-accent" aria-hidden />}
              <n.icon className={cx('size-5', isActive && 'text-accent')} aria-hidden />
              <span className="max-w-full truncate">{t(n.label)}</span>
            </>)}
          </NavLink>
        ))}
        {overflow && (
          <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={cx(tab, moreActive ? 'text-white' : 'text-sidebar-fg')}>
            {moreActive && <span className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-accent" aria-hidden />}
            <Ellipsis className={cx('size-5', moreActive && 'text-accent')} aria-hidden />
            {t('nav.more')}
          </button>
        )}
      </nav>
      <Modal open={more} onClose={() => setMore(false)} title={t('nav.more')}>
        <ul className="grid grid-cols-2 gap-2">
          {rest.map((n) => (
            <li key={n.path}>
              <NavLink to={n.path} onClick={() => setMore(false)} className={({ isActive }) => cx('flex min-h-14 items-center gap-3 rounded-xl border px-3.5 text-sm font-semibold', isActive ? 'border-accent-ink bg-accent-soft text-accent-ink' : 'border-line text-ink hover:bg-surface-2')}>
                <n.icon className="size-5 shrink-0" aria-hidden />{t(n.label)}
              </NavLink>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  )
}

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open, close])
  return ref
}

const POLL_MS = 30_000
function NotificationBell() {
  const [open, setOpen] = useState(false)
  const ref = useOutside(open, () => setOpen(false))
  const { data, reload } = useAsync(() => api<Notification[]>('/notifications'), [])
  useEffect(() => { const id = setInterval(reload, POLL_MS); return () => clearInterval(id) }, [reload])
  const list = data ?? []
  const markAll = async () => { await api('/notifications/read-all', { method: 'POST' }); reload() }
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={t('notif.title')} aria-expanded={open} className="relative grid size-10 place-items-center rounded-lg text-muted hover:bg-surface-2">
        <Bell className="size-5" />
        {list.length > 0 && <span className="num absolute end-1 top-1 grid min-w-[18px] place-items-center rounded-full bg-[#d92d20] px-1 text-[10px] font-bold text-white">{list.length > 9 ? '9+' : list.length}</span>}
      </button>
      {open && (
        <div className="anim-rise fixed inset-x-3 top-16 z-50 overflow-hidden rounded-xl border border-line bg-surface shadow-pop sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-bold">{t('notif.title')}</p>
            {list.length > 0 && <button type="button" onClick={markAll} className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-ink hover:underline"><CheckCheck className="size-4" />{t('notif.markAll')}</button>}
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {list.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">{t('notif.none')}</li>}
            {list.slice(0, 8).map((n) => (
              <li key={n.id} className="border-b border-line px-4 py-3 last:border-0">
                <p className="text-sm font-medium">{n.message}</p>
                <p className="mt-0.5 text-xs text-muted">{formatDateTime(n.createdAt)}</p>
              </li>
            ))}
          </ul>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-sm font-semibold text-accent-ink hover:bg-surface-2">{t('notif.viewAll')}</Link>
        </div>
      )}
    </div>
  )
}

function UserMenu() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [theme, setT] = useState<Theme>(getTheme)
  const ref = useOutside(open, () => setOpen(false))
  if (!user) return null
  const initials = user.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  const themes: { v: Theme; icon: ReactNode; label: Key }[] = [
    { v: 'light', icon: <Sun className="size-4" />, label: 'theme.light' },
    { v: 'dark', icon: <Moon className="size-4" />, label: 'theme.dark' },
    { v: 'system', icon: <SunMoon className="size-4" />, label: 'theme.system' },
  ]
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={t('user.menu')} aria-expanded={open} className="flex min-h-10 items-center gap-2.5 rounded-lg ps-1 pe-2 hover:bg-surface-2">
        <span className="grid size-8 place-items-center rounded-full bg-primary text-xs font-bold text-primary-fg">{initials}</span>
        <span className="hidden text-start leading-tight sm:block">
          <span className="block max-w-32 truncate text-[13px] font-bold">{user.name}</span>
          <span className="block text-[11px] text-muted">{t(`role.${user.role}`)}</span>
        </span>
      </button>
      {open && (
        <div className="anim-rise absolute end-0 top-12 z-50 w-64 overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate font-bold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <div className="border-b border-line p-3">
            <p className="mb-1.5 text-xs font-semibold text-muted">{t('theme.title')}</p>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface-2 p-1">
              {themes.map((x) => (
                <button key={x.v} type="button" aria-pressed={theme === x.v} onClick={() => { setTheme(x.v); setT(x.v) }} className={cx('flex min-h-8 items-center justify-center gap-1 rounded-md text-xs font-semibold', theme === x.v ? 'bg-surface shadow-card' : 'text-muted')}>
                  {x.icon}{t(x.label)}
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={async () => { setOpen(false); await logout(); nav('/login') }} className="flex min-h-11 w-full items-center gap-2.5 px-4 text-sm font-semibold text-danger hover:bg-surface-2">
            <LogOut className="size-4" />{t('user.signOut')}
          </button>
        </div>
      )}
    </div>
  )
}

export default function AppShell() {
  const items = useVisibleNav()
  const { can } = useAuth()
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => { mainRef.current?.focus({ preventScroll: true }); window.scrollTo?.(0, 0) }, [pathname])
  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">{t('common.skip')}</a>
      <Sidebar items={items} />
      <div className="lg:ps-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2.5"><div className="lg:hidden"><BrandMark /></div><DemoBadge /></div>
          <div className="flex items-center gap-1.5">
            {can('notifications') && <NotificationBell />}
            <UserMenu />
          </div>
        </header>
        <main id="main" ref={mainRef} tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] outline-none sm:px-6 lg:pt-7 lg:pb-10">
          <Suspense fallback={<div className="grid place-items-center py-24"><Spinner className="size-7" /></div>}><Outlet /></Suspense>
        </main>
      </div>
      <BottomBar items={items} />
    </div>
  )
}

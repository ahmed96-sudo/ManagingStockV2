import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from './auth'
import type { Area } from '@/lib/permissions'
import { homeFor } from '@/lib/permissions'
import { t } from '@/lib/i18n'
import { Spinner } from '@/components/ui/primitives'
import AppShell from '@/components/layout/AppShell'

export function RequireAuth() {
  const { user } = useAuth()
  const loc = useLocation()
  if (user === undefined) return <div className="grid min-h-dvh place-items-center"><Spinner className="size-8" /></div>
  if (user === null) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  return <AppShell />
}

/** Route-level role guard. The server remains the authority; this just keeps pages out of reach in the UI. */
export function Gate({ area, children }: { area: Area; children: ReactNode }) {
  const { can, role } = useAuth()
  const { pathname } = useLocation()
  if (can(area)) return <>{children}</>
  if (pathname === '/' && role) return <Navigate to={homeFor(role)} replace />
  return <Forbidden />
}

export function Forbidden() {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <div className="grid size-14 place-items-center rounded-full bg-warn-soft text-warn"><ShieldAlert className="size-7" /></div>
      <h1 className="text-xl font-extrabold">{t('forbidden.title')}</h1>
      <p className="text-sm text-muted">{t('forbidden.hint')}</p>
    </div>
  )
}

export function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <p className="num text-6xl font-extrabold text-accent-ink">404</p>
      <h1 className="text-xl font-extrabold">{t('notFound.title')}</h1>
      <p className="text-sm text-muted">{t('notFound.hint')}</p>
    </div>
  )
}

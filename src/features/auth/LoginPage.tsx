import { Suspense, lazy, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { PackageOpen, ShieldCheck, Zap } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { homeFor } from '@/lib/permissions'
import { t } from '@/lib/i18n'
import { ENABLE_FIRST_ADMIN_SETUP, USE_MOCK } from '@/config'
import DemoBadge from '@/components/layout/DemoBadge'
import { Button, TextField } from '@/components/ui/primitives'

// Loaded only in demo mode so the mock API and sample data never reach a real-mode build.
const DemoPanel = import.meta.env.VITE_USE_MOCK !== 'false' ? lazy(() => import('./DemoPanel')) : null

export default function LoginPage() {
  const { user, login, serverDown, sessionExpired, retry } = useAuth()
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={from && from !== '/login' ? from : homeFor(user.role)} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      const u = await login(email.trim(), password)
      nav(from && from !== '/login' ? from : homeFor(u.role), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'))
    } finally { setBusy(false) }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-sidebar p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -end-24 -top-24 size-96 rounded-full bg-accent/10 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute start-1/3 -bottom-40 size-[28rem] rounded-full bg-primary/40 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-xl bg-accent text-[#06222a]"><PackageOpen className="size-6" strokeWidth={2.4} /></span>
          <span className="text-xl font-extrabold tracking-tight">ManagingStock</span>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl leading-[1.1] font-extrabold">{t('login.headline')}</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-sidebar-fg">{t('login.sub')}</p>
          <ul className="mt-8 space-y-3 text-sm text-sidebar-fg">
            <li className="flex items-center gap-3"><Zap className="size-4 text-accent" />{t('login.point1')}</li>
            <li className="flex items-center gap-3"><ShieldCheck className="size-4 text-accent" />{t('login.point2')}</li>
          </ul>
        </div>
        <p className="relative text-xs text-sidebar-fg/70">{t('login.footer')}</p>
      </section>

      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-fg"><PackageOpen className="size-6" strokeWidth={2.4} /></span>
            <span className="text-xl font-extrabold">ManagingStock</span>
          </div>
          <DemoBadge className="mb-4" />
          <h1 className="text-3xl font-extrabold">{t('login.title')}</h1>
          <p className="mt-1.5 text-sm text-muted">{t('login.hint')}</p>
          {serverDown && (
            <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
              <span>{t('login.serverDown')}</span><Button size="sm" variant="soft" onClick={retry}>{t('login.retry')}</Button>
            </div>
          )}
          {sessionExpired && !serverDown && <p role="status" className="mt-5 rounded-lg bg-warn-soft px-3 py-2 text-sm font-medium text-warn">{t('login.sessionExpired')}</p>}
          <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
            <TextField label={t('login.email')} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            <TextField label={t('login.password')} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            {error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">{error}</p>}
            <Button type="submit" loading={busy} disabled={!email || !password} className="w-full">{t('login.submit')}</Button>
          </form>

          {USE_MOCK && DemoPanel && (
            <Suspense fallback={null}>
              <DemoPanel onPick={(e, p) => { setEmail(e); setPassword(p); setError('') }} />
            </Suspense>
          )}
          {/* First run only: remove with ENABLE_FIRST_ADMIN_SETUP = false in src/config.ts */}
          {ENABLE_FIRST_ADMIN_SETUP && !USE_MOCK && (
            <p className="mt-6 text-sm text-muted">{t('login.firstTime')} <Link to="/setup" className="font-semibold text-accent-ink hover:underline">{t('login.createAdmin')}</Link></p>
          )}
        </div>
      </section>
    </div>
  )
}

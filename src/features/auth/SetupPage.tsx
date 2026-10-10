import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { PackageOpen } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { api } from '@/lib/api'
import { ApiError } from '@/lib/types'
import { homeFor } from '@/lib/permissions'
import { t } from '@/lib/i18n'
import { Button, TextField } from '@/components/ui/primitives'

/**
 * First-run page: creates the first admin through POST /auth/register (role "admin"), then signs in.
 * Real mode only. Registration is open on the backend until you lock it, so after your first admin exists
 * set ENABLE_FIRST_ADMIN_SETUP = false in src/config.ts (see the notes there).
 */
export default function SetupPage() {
  const { user, login, serverDown, retry } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (user) return <Navigate to={homeFor(user.role)} replace />
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }))
  const mismatch = f.confirm !== '' && f.confirm !== f.password
  const valid = f.name.trim() && f.email.trim() && f.password.length >= 8 && f.password === f.confirm

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      await api('/auth/register', { method: 'POST', body: { name: f.name.trim(), email: f.email.trim(), password: f.password, role: 'admin' }, silent401: true })
      const u = await login(f.email.trim(), f.password)
      nav(homeFor(u.role), { replace: true })
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? t('setup.exists') : err instanceof Error ? err.message : t('common.error'))
    } finally { setBusy(false) }
  }
  return (
    <div className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-fg"><PackageOpen className="size-6" strokeWidth={2.4} /></span>
          <span className="text-xl font-extrabold">ManagingStock</span>
        </div>
        <h1 className="text-2xl font-extrabold">{t('setup.title')}</h1>
        <p className="mt-1.5 text-sm text-muted">{t('setup.hint')}</p>
        {serverDown && (
          <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
            <span>{t('login.serverDown')}</span><Button size="sm" variant="soft" onClick={retry}>{t('login.retry')}</Button>
          </div>
        )}
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <TextField label={t('setup.name')} value={f.name} onChange={set('name')} autoComplete="name" required autoFocus />
          <TextField label={t('login.email')} type="email" value={f.email} onChange={set('email')} autoComplete="username" required />
          <TextField label={t('login.password')} type="password" value={f.password} onChange={set('password')} autoComplete="new-password" hint={t('users.passwordHint')} required />
          <TextField label={t('setup.confirm')} type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" error={mismatch ? t('setup.mismatch') : undefined} required />
          {error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">{error}</p>}
          <Button type="submit" loading={busy} disabled={!valid} className="w-full">{t('setup.submit')}</Button>
        </form>
        <Link to="/login" className="mt-5 inline-block text-sm font-semibold text-accent-ink hover:underline">{t('setup.back')}</Link>
      </div>
    </div>
  )
}

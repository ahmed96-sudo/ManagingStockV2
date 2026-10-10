import { useState } from 'react'
import { Pencil, Plus, UserCog } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { api } from '@/lib/api'
import type { Role, User } from '@/lib/types'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { useAsync } from '@/lib/useAsync'
import { Modal } from '@/components/ui/Modal'
import { DataTable } from '@/components/ui/DataTable'
import type { Column } from '@/components/ui/DataTable'
import { Badge, Button, EmptyState, ErrorNote, PageHeader, SelectField, TextField } from '@/components/ui/primitives'

const ROLES: Role[] = ['admin', 'manager', 'finance', 'stock', 'cashier']
export default function UsersPage() {
  const { user: me } = useAuth()
  const list = useAsync(() => api<User[]>('/users'), [])
  const [edit, setEdit] = useState<User | 'new' | null>(null)
  const cols: Column<User>[] = [
    { key: 'name', header: t('clients.name'), primary: true, cell: (u) => <span className="font-semibold">{u.name}{u.id === me?.id && <span className="ms-2 text-xs font-normal text-muted">({t('users.you')})</span>}</span> },
    { key: 'email', header: t('common.email'), cell: (u) => u.email },
    { key: 'role', header: t('users.role'), cell: (u) => <Badge tone="info">{t(`role.${u.role}`)}</Badge> },
    { key: 'status', header: t('users.status'), cell: (u) => <Badge tone={u.isActive ? 'ok' : 'neutral'}>{u.isActive ? t('users.active') : t('users.inactive')}</Badge> },
  ]
  return (
    <>
      <PageHeader title={t('nav.users')} subtitle={t('users.subtitle')} actions={<Button onClick={() => setEdit('new')}><Plus className="size-4" />{t('users.new')}</Button>} />
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      <DataTable columns={cols} rows={list.data} rowKey={(u) => u.id} loading={list.loading} empty={<EmptyState icon={<UserCog className="size-6" />} title={t('users.empty')} />}
        actions={(u) => <Button size="sm" variant="ghost" onClick={() => setEdit(u)} aria-label={`${t('common.edit')} ${u.name}`}><Pencil className="size-4" />{t('common.edit')}</Button>} />
      {edit && <UserForm key={edit === 'new' ? 'new' : edit.id} user={edit === 'new' ? null : edit} isSelf={edit !== 'new' && edit.id === me?.id} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); list.reload() }} />}
    </>
  )
}

function UserForm({ user, isSelf, onClose, onSaved }: { user: User | null; isSelf: boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: user?.name ?? '', email: user?.email ?? '', role: (user?.role ?? 'cashier') as Role, isActive: user?.isActive ?? true, password: '' })
  const { busy, errors, run } = useAction()
  const submit = async () => {
    const r = await run(() => (user
      ? api(`/users/${user.id}`, { method: 'PATCH', body: { name: f.name, role: f.role, isActive: f.isActive, ...(f.password ? { password: f.password } : {}) } })
      : api('/auth/register', { method: 'POST', body: { name: f.name, email: f.email, password: f.password, role: f.role } })), t('common.saved'))
    if (r.ok) onSaved()
  }
  const valid = f.name.trim() && (user || (f.email.trim() && f.password.length >= 8)) && (!f.password || f.password.length >= 8)
  return (
    <Modal open onClose={onClose} title={user ? t('users.edit') : t('users.new')} footer={<><Button variant="soft" onClick={onClose}>{t('common.cancel')}</Button><Button loading={busy} disabled={!valid} onClick={submit}>{t('common.save')}</Button></>}>
      <form className="grid gap-3.5" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <TextField label={t('clients.name')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={errors.name} autoFocus />
        <TextField label={t('common.email')} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={errors.email} disabled={!!user} />
        <SelectField label={t('users.role')} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })} disabled={isSelf}>
          {ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
        </SelectField>
        <TextField label={user ? t('users.newPassword') : t('login.password')} type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={errors.password} hint={t('users.passwordHint')} />
        {user && <label className="flex min-h-10 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={f.isActive} disabled={isSelf} onChange={(e) => setF({ ...f, isActive: e.target.checked })} className="size-4 accent-[var(--accent-ink)]" />{t('users.active')}</label>}
        {isSelf && <p className="text-xs text-muted">{t('users.selfNote')}</p>}
      </form>
    </Modal>
  )
}

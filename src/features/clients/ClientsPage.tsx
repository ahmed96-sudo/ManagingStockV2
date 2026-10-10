import { useState } from 'react'
import { Pencil, Plus, Tags, Trash2, Users } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { api } from '@/lib/api'
import type { Client, ClientGroup } from '@/lib/types'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { useAsync, useDebounced } from '@/lib/useAsync'
import { ConfirmModal, Modal } from '@/components/ui/Modal'
import { DataTable } from '@/components/ui/DataTable'
import type { Column } from '@/components/ui/DataTable'
import { Badge, Button, EmptyState, ErrorNote, PageHeader, SearchInput, TextField } from '@/components/ui/primitives'
import ClientForm from './ClientForm'

export default function ClientsPage() {
  const { can } = useAuth()
  const write = can('clientsWrite'), del = can('clientsDelete')
  const [q, setQ] = useState('')
  const [groupId, setGroupId] = useState('')
  const dq = useDebounced(q)
  const clients = useAsync(() => api<Client[]>('/clients', { query: { q: dq, groupId } }), [dq, groupId])
  const groups = useAsync(() => api<ClientGroup[]>('/client-groups'), [])
  const [edit, setEdit] = useState<Client | null | 'new'>(null)
  const [remove, setRemove] = useState<Client | null>(null)
  const [groupsOpen, setGroupsOpen] = useState(false)
  const { busy, run } = useAction()
  const gname = (id: number | null) => groups.data?.find((g) => g.id === id)?.name

  const cols: Column<Client>[] = [
    { key: 'name', header: t('clients.name'), primary: true, cell: (c) => <span className="font-semibold">{c.name}</span> },
    { key: 'ice', header: t('clients.taxId'), cell: (c) => (c.ice ? <span className="num">{c.ice}</span> : <Badge tone="warn">{t('clients.noTaxId')}</Badge>) },
    { key: 'group', header: t('clients.group'), cell: (c) => gname(c.groupId) ?? '-' },
    { key: 'phone', header: t('common.phone'), cell: (c) => c.phone ?? '-' },
    { key: 'email', header: t('common.email'), cell: (c) => c.email ?? '-' },
  ]
  return (
    <>
      <PageHeader title={t('nav.clients')} subtitle={t('clients.subtitle')} actions={<>
        {write && <Button variant="soft" onClick={() => setGroupsOpen(true)}><Tags className="size-4" />{t('clients.groups')}</Button>}
        {write && <Button onClick={() => setEdit('new')}><Plus className="size-4" />{t('clients.new')}</Button>}
      </>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_14rem]">
        <SearchInput value={q} onChange={setQ} placeholder={t('clients.search')} />
        <select aria-label={t('clients.group')} className="input" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">{t('clients.allGroups')}</option>
          {groups.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </div>
      {clients.error && <ErrorNote error={clients.error} retry={clients.reload} />}
      <DataTable columns={cols} rows={clients.data} rowKey={(c) => c.id} loading={clients.loading}
        empty={<EmptyState icon={<Users className="size-6" />} title={t('clients.empty')} hint={t('clients.emptyHint')} action={write ? <Button onClick={() => setEdit('new')}>{t('clients.new')}</Button> : undefined} />}
        actions={write ? (c) => (<>
          <Button size="sm" variant="ghost" onClick={() => setEdit(c)} aria-label={`${t('common.edit')} ${c.name}`}><Pencil className="size-4" />{t('common.edit')}</Button>
          {del && <Button size="sm" variant="ghost" onClick={() => setRemove(c)} aria-label={`${t('common.delete')} ${c.name}`}><Trash2 className="size-4 text-danger" /></Button>}
        </>) : undefined} />
      {edit && <ClientForm open key={edit === 'new' ? 'new' : edit.id} client={edit === 'new' ? null : edit} groups={groups.data ?? []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); clients.reload() }} />}
      <ConfirmModal open={!!remove} onClose={() => setRemove(null)} danger loading={busy} title={t('clients.delete')} message={t('clients.deleteMsg', { name: remove?.name ?? '' })} confirmLabel={t('common.delete')}
        onConfirm={async () => { const r = await run(() => api(`/clients/${remove!.id}`, { method: 'DELETE' }), t('common.deleted')); if (r.ok) { setRemove(null); clients.reload() } }} />
      <GroupsModal open={groupsOpen} onClose={() => setGroupsOpen(false)} groups={groups.data ?? []} onChanged={groups.reload} canDelete={del} />
    </>
  )
}

function GroupsModal({ open, onClose, groups, onChanged, canDelete }: { open: boolean; onClose: () => void; groups: ClientGroup[]; onChanged: () => void; canDelete: boolean }) {
  const [name, setName] = useState('')
  const { busy, run } = useAction()
  return (
    <Modal open={open} onClose={onClose} title={t('clients.groups')}>
      <form className="mb-4 flex items-end gap-2" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => api('/client-groups', { method: 'POST', body: { name } }), t('common.saved')); if (r.ok) { setName(''); onChanged() } }}>
        <TextField className="flex-1" label={t('clients.groupName')} value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" loading={busy} disabled={!name.trim()}>{t('common.add')}</Button>
      </form>
      <ul className="divide-y divide-line">
        {groups.map((g) => (
          <li key={g.id} className="flex items-center justify-between py-2">
            <span className="font-medium">{g.name}</span>
            {canDelete && <Button size="sm" variant="ghost" aria-label={`${t('common.delete')} ${g.name}`} onClick={async () => { const r = await run(() => api(`/client-groups/${g.id}`, { method: 'DELETE' }), t('common.deleted')); if (r.ok) onChanged() }}><Trash2 className="size-4 text-danger" /></Button>}
          </li>
        ))}
        {groups.length === 0 && <li className="py-4 text-sm text-muted">{t('common.none')}</li>}
      </ul>
    </Modal>
  )
}

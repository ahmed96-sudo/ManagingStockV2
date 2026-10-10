import { useState } from 'react'
import type { Client, ClientGroup } from '@/lib/types'
import { api } from '@/lib/api'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { Modal } from '@/components/ui/Modal'
import { Button, SelectField, TextField } from '@/components/ui/primitives'

/** Create or edit a client. `taxIdRequired` is used by the POS when an invoice needs a Tax ID. */
export default function ClientForm({ open, client, groups, onClose, onSaved, taxIdRequired }: {
  open: boolean; client?: Client | null; groups: ClientGroup[]; onClose: () => void; onSaved: (c: Client) => void; taxIdRequired?: boolean
}) {
  const [f, setF] = useState(() => init(client))
  const { busy, errors, run } = useAction()
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }))
  const submit = async () => {
    const body = { name: f.name.trim(), phone: f.phone, email: f.email, ice: f.ice, address: f.address, groupId: f.groupId ? Number(f.groupId) : null }
    const r = await run(() => (client ? api<Client>(`/clients/${client.id}`, { method: 'PATCH', body }) : api<Client>('/clients', { method: 'POST', body })), t('clients.saved'))
    if (r.ok) onSaved(r.data)
  }
  return (
    <Modal open={open} onClose={onClose} title={client ? t('clients.edit') : t('clients.new')} footer={<>
      <Button variant="soft" onClick={onClose}>{t('common.cancel')}</Button>
      <Button onClick={submit} loading={busy} disabled={!f.name.trim() || (taxIdRequired && !f.ice.trim())}>{t('common.save')}</Button>
    </>}>
      <form className="grid gap-3.5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <TextField className="sm:col-span-2" label={t('clients.name')} value={f.name} onChange={set('name')} error={errors.name} required autoFocus={!taxIdRequired} />
        <TextField label={t('clients.taxId')} value={f.ice} onChange={set('ice')} error={errors.ice} hint={taxIdRequired ? t('clients.taxIdNeeded') : t('clients.taxIdHint')} autoFocus={taxIdRequired} />
        <SelectField label={t('clients.group')} value={f.groupId} onChange={set('groupId')}>
          <option value="">{t('common.none')}</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </SelectField>
        <TextField label={t('common.phone')} type="tel" value={f.phone} onChange={set('phone')} />
        <TextField label={t('common.email')} type="email" value={f.email} onChange={set('email')} error={errors.email} />
        <TextField className="sm:col-span-2" label={t('common.address')} value={f.address} onChange={set('address')} />
      </form>
    </Modal>
  )
}
const init = (c?: Client | null) => ({ name: c?.name ?? '', phone: c?.phone ?? '', email: c?.email ?? '', ice: c?.ice ?? '', address: c?.address ?? '', groupId: c?.groupId ? String(c.groupId) : '' })

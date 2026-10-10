import { useState } from 'react'
import { Plus, User, UserX, X } from 'lucide-react'
import type { Client, ClientGroup } from '@/lib/types'
import { api } from '@/lib/api'
import { t } from '@/lib/i18n'
import { useAsync, useDebounced } from '@/lib/useAsync'
import { Badge, Button, SearchInput } from '@/components/ui/primitives'
import ClientForm from './ClientForm'

/** Pick a client for a sale or return: search by name or Tax ID, or create one on the spot. */
export default function ClientPicker({ value, onChange, canCreate, optional = true }: { value: Client | null; onChange: (c: Client | null) => void; canCreate: boolean; optional?: boolean }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const dq = useDebounced(q)
  const { data } = useAsync(() => (open ? api<Client[]>('/clients', { query: { q: dq } }) : Promise.resolve([] as Client[])), [dq, open])
  const { data: groups } = useAsync(() => api<ClientGroup[]>('/client-groups'), [])

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-2/60 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <User className="size-4 shrink-0 text-accent-ink" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{value.name}</p>
            <p className="truncate text-xs text-muted">{value.ice ? `${t('clients.taxId')}: ${value.ice}` : t('clients.noTaxId')}</p>
          </div>
        </div>
        <button type="button" onClick={() => onChange(null)} aria-label={t('common.clear')} className="grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-surface"><X className="size-4" /></button>
      </div>
    )
  }
  return (
    <div className="space-y-2">
      {optional && !open && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-line px-3 py-2">
          <span className="flex items-center gap-2 text-sm text-muted"><UserX className="size-4" />{t('pos.walkIn')}</span>
          <Button size="sm" variant="soft" onClick={() => setOpen(true)}>{t('pos.pickClient')}</Button>
        </div>
      )}
      {(open || !optional) && (
        <div className="rounded-lg border border-line p-2">
          <SearchInput value={q} onChange={setQ} placeholder={t('clients.search')} />
          <ul className="mt-2 max-h-48 overflow-y-auto">
            {(data ?? []).slice(0, 20).map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => { onChange(c); setOpen(false); setQ('') }} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 text-start hover:bg-surface-2">
                  <span className="truncate text-sm font-semibold">{c.name}</span>
                  {c.ice ? <span className="num truncate text-xs text-muted">{c.ice}</span> : <Badge tone="warn">{t('clients.noTaxId')}</Badge>}
                </button>
              </li>
            ))}
            {data && data.length === 0 && <li className="px-2 py-3 text-sm text-muted">{t('common.noResults')}</li>}
          </ul>
          <div className="mt-2 flex gap-2">
            {canCreate && <Button size="sm" variant="soft" onClick={() => setCreating(true)}><Plus className="size-4" />{t('clients.new')}</Button>}
            {optional && <Button size="sm" variant="ghost" onClick={() => { setOpen(false); setQ('') }}>{t('common.cancel')}</Button>}
          </div>
        </div>
      )}
      {creating && <ClientForm open groups={groups ?? []} onClose={() => setCreating(false)} onSaved={(c) => { setCreating(false); onChange(c); setOpen(false) }} />}
    </div>
  )
}

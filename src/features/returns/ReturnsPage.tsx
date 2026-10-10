import { useState } from 'react'
import { Plus, Undo2 } from 'lucide-react'
import { api } from '@/lib/api'
import type { Client, Doc, DocRow } from '@/lib/types'
import { formatMoney, formatQty } from '@/lib/money'
import { formatDate } from '@/lib/dates'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { useAsync } from '@/lib/useAsync'
import { Modal } from '@/components/ui/Modal'
import { DataTable } from '@/components/ui/DataTable'
import type { Column } from '@/components/ui/DataTable'
import { Button, EmptyState, ErrorNote, PageHeader, SelectField, TextArea, TextField } from '@/components/ui/primitives'
import ClientPicker from '@/features/clients/ClientPicker'
import { DocModal } from '@/features/documents/DocumentsPage'

export default function ReturnsPage() {
  const list = useAsync(() => api<DocRow[]>('/documents', { query: { type: 'credit_note', limit: 100 } }), [])
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState<number | null>(null)
  const cols: Column<DocRow>[] = [
    { key: 'num', header: t('doc.number'), primary: true, cell: (d) => <span className="num font-bold">{d.number}</span> },
    { key: 'date', header: t('doc.date'), cell: (d) => formatDate(d.documentDate) },
    { key: 'client', header: t('pos.client'), cell: (d) => d.clientName ?? t('pos.walkIn') },
    { key: 'total', header: t('returns.refunded'), align: 'end', cell: (d) => <span className="font-semibold">{formatMoney(d.total)}</span> },
  ]
  return (
    <>
      <PageHeader title={t('nav.returns')} subtitle={t('returns.subtitle')} actions={<Button onClick={() => setCreating(true)}><Plus className="size-4" />{t('returns.new')}</Button>} />
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      <DataTable columns={cols} rows={list.data} rowKey={(d) => d.id} loading={list.loading} onRowClick={(d) => setOpenId(d.id)}
        empty={<EmptyState icon={<Undo2 className="size-6" />} title={t('returns.empty')} hint={t('returns.emptyHint')} action={<Button onClick={() => setCreating(true)}>{t('returns.new')}</Button>} />} />
      {creating && <NewReturn onClose={() => setCreating(false)} onDone={() => { setCreating(false); list.reload() }} />}
      {openId !== null && <DocModal id={openId} onClose={() => setOpenId(null)} onChanged={list.reload} />}
    </>
  )
}

const SOLD = ['invoice', 'delivery_note', 'uninvoiced'] as const
function NewReturn({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [client, setClient] = useState<Client | null>(null)
  const [docId, setDocId] = useState<number | null>(null)
  const [qty, setQty] = useState<Record<number, string>>({})
  const [method, setMethod] = useState<'cash' | 'cheque' | 'credit'>('cash')
  const [chequeNumber, setChequeNumber] = useState('')
  const [bank, setBank] = useState('')
  const [note, setNote] = useState('')
  const { busy, run } = useAction()

  // Sold documents for the chosen client (or the latest ones when none is picked).
  const docs = useAsync(async () => {
    const all = await Promise.all(SOLD.map((type) => api<DocRow[]>('/documents', { query: { type, clientId: client?.id, limit: 30 } })))
    return all.flat().sort((a, b) => b.id - a.id)
  }, [client?.id])
  const doc = useAsync(() => (docId ? api<Doc>(`/documents/${docId}`) : Promise.resolve(null)), [docId])
  const lines = doc.data?.lines ?? []
  const chosen = lines.filter((l) => Number(qty[l.productId]) > 0)
  const needsClient = method === 'credit' && !doc.data?.client
  const valid = chosen.length > 0 && !needsClient && (method !== 'cheque' || chequeNumber.trim())

  const submit = async () => {
    const r = await run(() => api<Doc>('/returns', { method: 'POST', body: { relatedDocumentId: docId, lines: chosen.map((l) => ({ productId: l.productId, quantity: qty[l.productId] })), refundMethod: method, chequeNumber, bank, note } }), t('returns.done'))
    if (r.ok) onDone()
  }
  return (
    <Modal open onClose={onClose} wide title={t('returns.new')} footer={<><Button variant="soft" onClick={onClose}>{t('common.cancel')}</Button><Button loading={busy} disabled={!valid} onClick={submit}>{t('returns.submit')}</Button></>}>
      <div className="space-y-5">
        <section>
          <h3 className="mb-2 text-sm font-bold">1. {t('returns.step1')}</h3>
          <ClientPicker value={client} onChange={(c) => { setClient(c); setDocId(null); setQty({}) }} canCreate={false} />
        </section>
        <section>
          <h3 className="mb-2 text-sm font-bold">2. {t('returns.step2')}</h3>
          {docs.error && <ErrorNote error={docs.error} retry={docs.reload} />}
          <ul className="max-h-44 divide-y divide-line overflow-y-auto rounded-lg border border-line">
            {(docs.data ?? []).map((d) => (
              <li key={d.id}>
                <button type="button" aria-pressed={docId === d.id} onClick={() => { setDocId(d.id); setQty({}) }} className={`flex min-h-11 w-full items-center justify-between gap-3 px-3 text-start text-sm hover:bg-surface-2 ${docId === d.id ? 'bg-accent-soft' : ''}`}>
                  <span><span className="num font-bold">{d.number}</span><span className="ms-2 text-xs text-muted">{formatDate(d.documentDate)} · {d.clientName ?? t('pos.walkIn')}</span></span>
                  <span className="num font-semibold">{formatMoney(d.total)}</span>
                </button>
              </li>
            ))}
            {docs.data?.length === 0 && <li className="px-3 py-4 text-sm text-muted">{t('returns.noDocs')}</li>}
          </ul>
        </section>
        {doc.data && (
          <section>
            <h3 className="mb-2 text-sm font-bold">3. {t('returns.step3')}</h3>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {lines.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{l.description}</p><p className="num text-xs text-muted">{t('returns.sold', { n: formatQty(l.quantity) })} · {formatMoney(l.unitPrice)}</p></div>
                  <input aria-label={`${t('returns.qty')} ${l.description}`} type="number" inputMode="decimal" min="0" max={l.quantity} step="any" placeholder="0" value={qty[l.productId] ?? ''} onChange={(e) => setQty((p) => ({ ...p, [l.productId]: e.target.value }))} className="input num w-24 text-center" />
                </li>
              ))}
            </ul>
          </section>
        )}
        {doc.data && (
          <section className="grid gap-3.5 sm:grid-cols-2">
            <h3 className="text-sm font-bold sm:col-span-2">4. {t('returns.step4')}</h3>
            <SelectField label={t('returns.refundBy')} value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
              <option value="cash">{t('method.cash')}</option><option value="cheque">{t('method.cheque')}</option><option value="credit" disabled={!doc.data.client}>{t('returns.asCredit')}</option>
            </SelectField>
            {method === 'cheque' && <><TextField label={t('pay.chequeNumber')} value={chequeNumber} onChange={(e) => setChequeNumber(e.target.value)} /><TextField label={t('pay.bank')} value={bank} onChange={(e) => setBank(e.target.value)} /></>}
            {method === 'credit' && <p className="self-end text-xs text-muted sm:col-span-1">{t('returns.creditHint')}</p>}
            <TextArea className="sm:col-span-2" label={t('doc.note')} value={note} onChange={(e) => setNote(e.target.value)} />
          </section>
        )}
      </div>
    </Modal>
  )
}

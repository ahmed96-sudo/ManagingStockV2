import { useState } from 'react'
import { ArrowRightLeft, FileText, Mail, Printer, Trash2 } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { api } from '@/lib/api'
import { openPdf } from '@/lib/api/files'
import type { Doc, DocRow, DocType } from '@/lib/types'
import { formatMoney, formatQty } from '@/lib/money'
import { formatDate } from '@/lib/dates'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { useAsync, useDebounced } from '@/lib/useAsync'
import { ConfirmModal, Modal } from '@/components/ui/Modal'
import { DataTable } from '@/components/ui/DataTable'
import type { Column } from '@/components/ui/DataTable'
import { Badge, Button, EmptyState, ErrorNote, PageHeader, SearchInput, Skeleton, Tabs } from '@/components/ui/primitives'
import PaymentFields, { emptyPay, payProblem, toPayments } from '@/features/pos/PaymentFields'
import type { PayState } from '@/features/pos/PaymentFields'

type Tab = Exclude<DocType, 'credit_note'>
const PAGE = 25

export default function DocumentsPage() {
  const [type, setType] = useState<Tab>('invoice')
  const [q, setQ] = useState('')
  const [date, setDate] = useState('')
  const [page, setPage] = useState(0)
  const dq = useDebounced(q)
  const list = useAsync(() => api<DocRow[]>('/documents', { query: { type, clientName: dq, date, limit: PAGE + 1, offset: page * PAGE } }), [type, dq, date, page])
  const [openId, setOpenId] = useState<number | null>(null)
  const rows = list.data?.slice(0, PAGE)
  const hasNext = (list.data?.length ?? 0) > PAGE

  const cols: Column<DocRow>[] = [
    { key: 'num', header: t('doc.number'), primary: true, cell: (d) => <span className="num font-bold">{d.number}</span> },
    { key: 'date', header: t('doc.date'), cell: (d) => formatDate(d.documentDate) },
    { key: 'client', header: t('pos.client'), cell: (d) => d.clientName ?? <span className="text-muted">{t('pos.walkIn')}</span> },
    { key: 'total', header: t('doc.total'), align: 'end', cell: (d) => <span className="font-semibold">{formatMoney(d.total)}</span> },
  ]
  return (
    <>
      <PageHeader title={t('nav.documents')} subtitle={t('doc.subtitle')} />
      <Tabs label={t('doc.types')} value={type} onChange={(v) => { setType(v); setPage(0) }}
        items={(['invoice', 'draft', 'delivery_note', 'uninvoiced'] as Tab[]).map((v) => ({ value: v, label: t(`type.${v}s` as 'type.invoices') }))} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_12rem]">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(0) }} placeholder={t('doc.searchClient')} />
        <input type="date" aria-label={t('doc.date')} className="input" value={date} onChange={(e) => { setDate(e.target.value); setPage(0) }} />
      </div>
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      <DataTable columns={cols} rows={rows} rowKey={(d) => d.id} loading={list.loading} onRowClick={(d) => setOpenId(d.id)}
        empty={<EmptyState icon={<FileText className="size-6" />} title={t('doc.empty')} hint={t('doc.emptyHint')} />} />
      {(page > 0 || hasNext) && (
        <div className="mt-4 flex items-center justify-between">
          <Button variant="soft" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>{t('common.prev')}</Button>
          <span className="num text-sm text-muted">{t('common.page', { n: page + 1 })}</span>
          <Button variant="soft" size="sm" disabled={!hasNext} onClick={() => setPage((p) => p + 1)}>{t('common.next')}</Button>
        </div>
      )}
      {openId !== null && <DocModal id={openId} onClose={() => setOpenId(null)} onChanged={() => list.reload()} />}
    </>
  )
}

export function DocModal({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { can } = useAuth()
  const doc = useAsync(() => api<Doc>(`/documents/${id}`), [id])
  const { busy, run } = useAction()
  const [confirmDel, setConfirmDel] = useState(false)
  const [converting, setConverting] = useState(false)
  const [pay, setPay] = useState<PayState>(emptyPay)
  const d = doc.data
  const manage = can('convertDelete')
  const convertible = d && ['draft', 'delivery_note', 'uninvoiced'].includes(d.type)
  const convertProblem = d && d.type === 'draft' ? payProblem(d.total, pay, true) : d && !d.client?.ice ? t('pos.invoiceNeedsTaxId') : d && !d.client ? t('pos.invoiceNeedsClient') : ''

  return (
    <>
      <Modal open onClose={onClose} wide title={d ? `${t(`type.${d.type}`)} ${d.number}` : t('common.loading')} footer={d && (<>
        {manage && d.type !== 'credit_note' && <Button variant="danger" onClick={() => setConfirmDel(true)}><Trash2 className="size-4" />{t('common.delete')}</Button>}
        {manage && convertible && <Button variant="soft" onClick={() => setConverting(true)}><ArrowRightLeft className="size-4" />{t('doc.convert')}</Button>}
        <Button variant="soft" loading={busy} onClick={() => void run(() => api(`/documents/${d.id}/email`, { method: 'POST', body: {} }), t('doc.emailed', { to: d.client?.email ?? '' }))} disabled={!d.client?.email}><Mail className="size-4" />{t('doc.email')}</Button>
        <Button onClick={() => void openPdf(d)}><Printer className="size-4" />{t('doc.pdf')}</Button>
      </>)}>
        {doc.error && <ErrorNote error={doc.error} retry={doc.reload} />}
        {!d && !doc.error && <div className="space-y-2"><Skeleton className="h-6" /><Skeleton className="h-24" /></div>}
        {d && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div><dt className="text-xs text-muted">{t('doc.date')}</dt><dd className="font-semibold">{formatDate(d.documentDate)}</dd></div>
              <div><dt className="text-xs text-muted">{t('pos.client')}</dt><dd className="font-semibold">{d.client?.name ?? t('pos.walkIn')}</dd></div>
              <div><dt className="text-xs text-muted">{t('clients.taxId')}</dt><dd className="num font-semibold">{d.client?.ice ?? '-'}</dd></div>
            </dl>
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-sm">
                <thead><tr className="bg-surface-2/60 text-xs text-muted"><th className="px-3 py-2 text-start font-semibold">{t('doc.item')}</th><th className="px-3 py-2 text-end font-semibold">{t('doc.qty')}</th><th className="px-3 py-2 text-end font-semibold">{t('doc.price')}</th><th className="px-3 py-2 text-end font-semibold">{t('doc.total')}</th></tr></thead>
                <tbody>{d.lines.map((l) => (
                  <tr key={l.id} className="border-t border-line"><td className="px-3 py-2">{l.description}{(Number(l.discountPercent) > 0) && <span className="ms-1.5 text-xs text-muted">-{Number(l.discountPercent)}%</span>}</td><td className="num px-3 py-2 text-end">{formatQty(l.quantity)}</td><td className="num px-3 py-2 text-end">{formatMoney(l.unitPrice)}</td><td className="num px-3 py-2 text-end font-semibold">{formatMoney(l.lineTotal)}</td></tr>
                ))}</tbody>
              </table>
            </div>
            <div className="ms-auto max-w-xs space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-muted">{t('doc.subtotal')}</span><span className="num">{formatMoney(d.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-muted">{t('doc.tax')}</span><span className="num">{formatMoney(d.tvaTotal)}</span></div>
              <div className="flex justify-between border-t border-line pt-1.5 text-base font-extrabold"><span>{t('doc.total')}</span><span className="num">{formatMoney(d.total)}</span></div>
            </div>
            {(d.payments.length > 0 || d.credits.length > 0) && (
              <div className="flex flex-wrap gap-2">
                {d.payments.map((p) => <Badge key={p.id} tone="ok">{t(`method.${p.method}`)} {formatMoney(p.amount)}{p.chequeNumber ? ` · ${p.chequeNumber}` : ''}</Badge>)}
                {d.credits.map((c) => <Badge key={c.id} tone={Number(c.balance) > 0 ? 'warn' : 'neutral'}>{t('doc.credit')} {formatMoney(c.balance)} / {formatMoney(c.amount)}</Badge>)}
              </div>
            )}
            {d.note && <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm">{d.note}</p>}
          </div>
        )}
      </Modal>
      <ConfirmModal open={confirmDel} onClose={() => setConfirmDel(false)} danger loading={busy} title={t('doc.delete')} message={t('doc.deleteMsg')} confirmLabel={t('common.delete')}
        onConfirm={async () => { const r = await run(() => api(`/documents/${id}`, { method: 'DELETE' }), t('common.deleted')); if (r.ok) { setConfirmDel(false); onChanged(); onClose() } }} />
      {converting && d && convertible && (
        <Modal open onClose={() => setConverting(false)} title={t('doc.convertTitle', { number: d.number })} footer={<>
          <Button variant="soft" onClick={() => setConverting(false)}>{t('common.cancel')}</Button>
          <Button loading={busy} disabled={!!convertProblem} onClick={async () => {
            const r = await run(() => api<Doc>(`/documents/${id}/convert`, { method: 'POST', body: d.type === 'draft' ? { payments: toPayments(pay) } : {} }), t('doc.converted'))
            if (r.ok) { setConverting(false); onChanged(); doc.reload() }
            else { doc.reload(); onChanged() } // e.g. someone else already converted it: show its real state
          }}>{t('doc.convert')}</Button>
        </>}>
          <p className="mb-3 text-sm text-muted">{d.type === 'draft' ? t('doc.convertDraftHint') : t('doc.convertHint')}</p>
          {d.type === 'draft' && <PaymentFields total={d.total} value={pay} onChange={setPay} hasClient={!!d.client} />}
          {convertProblem && d.type !== 'draft' && <p role="alert" className="mt-2 text-sm font-medium text-danger">{convertProblem}</p>}
        </Modal>
      )}
    </>
  )
}

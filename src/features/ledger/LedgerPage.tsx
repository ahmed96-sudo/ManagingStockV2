import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Landmark } from 'lucide-react'
import { api } from '@/lib/api'
import type { LedgerRow } from '@/lib/types'
import { addMoney, formatMoney } from '@/lib/money'
import { formatDateTime } from '@/lib/dates'
import { t } from '@/lib/i18n'
import { useAsync, useDebounced } from '@/lib/useAsync'
import { DataTable } from '@/components/ui/DataTable'
import type { Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorNote, PageHeader, SearchInput, StatCard, Tabs } from '@/components/ui/primitives'

export default function LedgerPage() {
  const [method, setMethod] = useState<'cash' | 'cheque'>('cash')
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const dq = useDebounced(q)
  const list = useAsync(() => api<LedgerRow[]>('/ledger', { query: { method, clientName: dq, from, to, limit: 200 } }), [method, dq, from, to])
  const rows = list.data ?? []
  const inn = rows.filter((r) => Number(r.amount) > 0).reduce((s, r) => addMoney(s, r.amount), '0.00')
  const out = rows.filter((r) => Number(r.amount) < 0).reduce((s, r) => addMoney(s, r.amount), '0.00')
  const cols: Column<LedgerRow>[] = [
    { key: 'date', header: t('doc.date'), primary: true, cell: (r) => formatDateTime(r.createdAt) },
    { key: 'who', header: t('ledger.party'), cell: (r) => r.clientName ?? r.supplierName ?? <span className="text-muted">{t('pos.walkIn')}</span> },
    { key: 'ref', header: t('ledger.reference'), cell: (r) => (r.chequeNumber ? `${r.chequeNumber}${r.bank ? ` · ${r.bank}` : ''}` : r.documentId ? t('ledger.sale') : r.supplierInvoiceId ? t('ledger.supplierInvoice') : '-') },
    { key: 'amount', header: t('credits.amount'), align: 'end', cell: (r) => <span className={`font-bold ${Number(r.amount) < 0 ? 'text-danger' : 'text-ok'}`}>{formatMoney(r.amount)}</span> },
  ]
  return (
    <>
      <PageHeader title={t('nav.ledger')} subtitle={t('ledger.subtitle')} />
      <Tabs value={method} onChange={setMethod} items={[{ value: 'cash', label: t('ledger.cash') }, { value: 'cheque', label: t('ledger.bank') }]} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatCard tone="ok" icon={<ArrowDownLeft className="size-5" />} label={t('ledger.in')} value={formatMoney(inn)} />
        <StatCard tone="danger" icon={<ArrowUpRight className="size-5" />} label={t('ledger.out')} value={formatMoney(out)} />
        <StatCard icon={<Landmark className="size-5" />} label={t('ledger.net')} value={formatMoney(addMoney(inn, out))} />
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_11rem_11rem]">
        <SearchInput value={q} onChange={setQ} placeholder={t('doc.searchClient')} />
        <input type="date" aria-label={t('ledger.from')} className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" aria-label={t('ledger.to')} className="input" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      <DataTable columns={cols} rows={list.data} rowKey={(r) => r.id} loading={list.loading} empty={<EmptyState icon={<Landmark className="size-6" />} title={t('ledger.empty')} hint={t('ledger.emptyHint')} />} />
      {rows.length >= 200 && <p className="mt-3 text-center text-xs text-muted">{t('ledger.limit')}</p>}
    </>
  )
}

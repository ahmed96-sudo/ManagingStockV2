import { useState } from 'react'
import { HandCoins, Wallet } from 'lucide-react'
import { api } from '@/lib/api'
import type { Credit, CreditDetail } from '@/lib/types'
import { addMoney, formatMoney, isPositive } from '@/lib/money'
import { formatDate, formatDateTime } from '@/lib/dates'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { useAsync, useDebounced } from '@/lib/useAsync'
import { Modal } from '@/components/ui/Modal'
import { DataTable } from '@/components/ui/DataTable'
import type { Column } from '@/components/ui/DataTable'
import { Badge, Button, EmptyState, ErrorNote, PageHeader, SearchInput, SelectField, StatCard, Tabs, TextField } from '@/components/ui/primitives'

export default function CreditsPage() {
  const [party, setParty] = useState<'client' | 'supplier'>('client')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(true)
  const dq = useDebounced(q)
  const list = useAsync(() => api<Credit[]>('/credits', { query: { party, name: dq, open: open || undefined } }), [party, dq, open])
  const [sel, setSel] = useState<number | null>(null)
  const owed = (list.data ?? []).reduce((s, c) => addMoney(s, c.balance), '0.00')
  const cols: Column<Credit>[] = [
    { key: 'party', header: party === 'client' ? t('pos.client') : t('suppliers.company'), primary: true, cell: (c) => <span className="font-semibold">{c.partyName}</span> },
    { key: 'date', header: t('doc.date'), cell: (c) => formatDate(c.createdAt.slice(0, 10)) },
    { key: 'amount', header: t('credits.amount'), align: 'end', cell: (c) => formatMoney(c.amount) },
    { key: 'paid', header: t('credits.paid'), align: 'end', cell: (c) => formatMoney(c.paid) },
    { key: 'bal', header: t('credits.balance'), align: 'end', cell: (c) => <span className={isPositive(c.balance) ? 'font-bold text-warn' : 'text-ok'}>{isPositive(c.balance) ? formatMoney(c.balance) : t('credits.settled')}</span> },
  ]
  return (
    <>
      <PageHeader title={t('nav.credits')} subtitle={t('credits.subtitle')} />
      <Tabs value={party} onChange={setParty} items={[{ value: 'client', label: t('credits.clients') }, { value: 'supplier', label: t('credits.suppliers') }]} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatCard tone="warn" icon={<Wallet className="size-5" />} label={party === 'client' ? t('credits.owedToYou') : t('credits.youOwe')} value={formatMoney(owed)} hint={t('credits.openCount', { n: (list.data ?? []).filter((c) => isPositive(c.balance)).length })} />
        <div className="grid gap-3 sm:col-span-2 sm:grid-cols-[1fr_auto] sm:items-end">
          <SearchInput value={q} onChange={setQ} placeholder={t('credits.search')} />
          <label className="flex min-h-10 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} className="size-4 accent-[var(--accent-ink)]" />{t('credits.openOnly')}</label>
        </div>
      </div>
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      <DataTable columns={cols} rows={list.data} rowKey={(c) => c.id} loading={list.loading} onRowClick={(c) => setSel(c.id)}
        empty={<EmptyState icon={<HandCoins className="size-6" />} title={t('credits.empty')} hint={t('credits.emptyHint')} />}
        actions={(c) => isPositive(c.balance) ? <Button size="sm" variant="soft" onClick={() => setSel(c.id)}>{party === 'client' ? t('credits.collect') : t('credits.pay')}</Button> : null} />
      {sel !== null && <CreditModal id={sel} onClose={() => setSel(null)} onChanged={list.reload} />}
    </>
  )
}

function CreditModal({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const credit = useAsync(() => api<CreditDetail>(`/credits/${id}`), [id])
  const c = credit.data
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<'cash' | 'cheque'>('cash')
  const [chequeNumber, setChequeNumber] = useState('')
  const [bank, setBank] = useState('')
  const { busy, run } = useAction()
  const balance = c?.balance ?? '0.00'
  const submit = async () => {
    const r = await run(() => api(`/credits/${id}/payments`, { method: 'POST', body: { method, amount, chequeNumber, bank } }), t('credits.recorded'))
    if (r.ok) { setAmount(''); credit.reload(); onChanged() }
  }
  const valid = Number(amount) > 0 && Number(amount) <= Number(balance) && (method === 'cash' || chequeNumber.trim())
  return (
    <Modal open onClose={onClose} wide title={c ? c.partyName : t('common.loading')}>
      {credit.error && <ErrorNote error={credit.error} retry={credit.reload} />}
      {c && (
        <div className="space-y-5">
          <dl className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-surface-2 p-3"><dt className="text-xs text-muted">{t('credits.amount')}</dt><dd className="num font-extrabold">{formatMoney(c.amount)}</dd></div>
            <div className="rounded-lg bg-surface-2 p-3"><dt className="text-xs text-muted">{t('credits.paid')}</dt><dd className="num font-extrabold text-ok">{formatMoney(c.paid)}</dd></div>
            <div className="rounded-lg bg-surface-2 p-3"><dt className="text-xs text-muted">{t('credits.balance')}</dt><dd className="num font-extrabold text-warn">{formatMoney(c.balance)}</dd></div>
          </dl>
          {isPositive(c.balance) && (
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void submit() }}>
              <SelectField label={t('pay.method')} value={method} onChange={(e) => setMethod(e.target.value as 'cash' | 'cheque')}><option value="cash">{t('method.cash')}</option><option value="cheque">{t('method.cheque')}</option></SelectField>
              <TextField label={t('credits.paymentAmount')} type="number" inputMode="decimal" min="0" max={balance} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} hint={t('credits.maxHint', { n: formatMoney(balance) })} />
              {method === 'cheque' && <><TextField label={t('pay.chequeNumber')} value={chequeNumber} onChange={(e) => setChequeNumber(e.target.value)} /><TextField label={t('pay.bank')} value={bank} onChange={(e) => setBank(e.target.value)} /></>}
              <div className="flex gap-2 sm:col-span-2"><Button type="submit" loading={busy} disabled={!valid}>{t('credits.record')}</Button><Button variant="soft" onClick={() => setAmount(balance)}>{t('credits.fullBalance')}</Button></div>
            </form>
          )}
          <section>
            <h3 className="mb-2 text-sm font-bold">{t('credits.history')}</h3>
            {c.payments.length === 0 ? <p className="text-sm text-muted">{t('credits.noPayments')}</p> : (
              <ul className="divide-y divide-line rounded-lg border border-line">
                {c.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                    <span className="text-muted">{formatDateTime(p.createdAt)}</span>
                    <span className="flex items-center gap-2"><Badge tone={p.method ? 'ok' : 'info'}>{p.method ? t(`method.${p.method}`) : t('credits.offset')}</Badge><span className="num font-bold">{formatMoney(p.amount)}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  )
}

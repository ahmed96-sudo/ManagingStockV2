import { useState } from 'react'
import { Plus, Receipt, Trash2 } from 'lucide-react'
import { api } from '@/lib/api'
import type { Expense } from '@/lib/types'
import { addMoney, formatMoney } from '@/lib/money'
import { formatDate, today } from '@/lib/dates'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { useAsync } from '@/lib/useAsync'
import { ConfirmModal } from '@/components/ui/Modal'
import { DataTable } from '@/components/ui/DataTable'
import type { Column } from '@/components/ui/DataTable'
import { Button, EmptyState, ErrorNote, PageHeader, StatCard, TextField } from '@/components/ui/primitives'

const monthStart = () => today().slice(0, 8) + '01'
export default function ExpensesPage() {
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState('')
  const list = useAsync(() => api<Expense[]>('/expenses', { query: { from, to } }), [from, to])
  const [f, setF] = useState({ description: '', amount: '', expenseDate: today() })
  const [remove, setRemove] = useState<Expense | null>(null)
  const { busy, errors, run } = useAction()
  const total = (list.data ?? []).reduce((s, e) => addMoney(s, e.amount), '0.00')
  const add = async () => { const r = await run(() => api('/expenses', { method: 'POST', body: f }), t('expenses.added')); if (r.ok) { setF({ description: '', amount: '', expenseDate: today() }); list.reload() } }
  const cols: Column<Expense>[] = [
    { key: 'desc', header: t('expenses.description'), primary: true, cell: (e) => <span className="font-semibold">{e.description}</span> },
    { key: 'date', header: t('doc.date'), cell: (e) => formatDate(e.expenseDate) },
    { key: 'amount', header: t('credits.amount'), align: 'end', cell: (e) => <span className="font-semibold">{formatMoney(e.amount)}</span> },
  ]
  return (
    <>
      <PageHeader title={t('nav.expenses')} subtitle={t('expenses.subtitle')} />
      <form className="card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_9rem_11rem_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); void add() }}>
        <TextField label={t('expenses.description')} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} error={errors.description} />
        <TextField label={t('credits.amount')} type="number" inputMode="decimal" min="0" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} error={errors.amount} />
        <TextField label={t('doc.date')} type="date" value={f.expenseDate} onChange={(e) => setF({ ...f, expenseDate: e.target.value })} />
        <Button type="submit" loading={busy} disabled={!f.description.trim() || !(Number(f.amount) > 0)}><Plus className="size-4" />{t('common.add')}</Button>
      </form>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_11rem_11rem]">
        <StatCard tone="danger" icon={<Receipt className="size-5" />} label={t('expenses.total')} value={formatMoney(total)} />
        <TextField label={t('ledger.from')} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label={t('ledger.to')} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      <DataTable columns={cols} rows={list.data} rowKey={(e) => e.id} loading={list.loading} empty={<EmptyState icon={<Receipt className="size-6" />} title={t('expenses.empty')} hint={t('expenses.emptyHint')} />}
        actions={(e) => <Button size="sm" variant="ghost" aria-label={`${t('common.delete')} ${e.description}`} onClick={() => setRemove(e)}><Trash2 className="size-4 text-danger" /></Button>} />
      <ConfirmModal open={!!remove} onClose={() => setRemove(null)} danger loading={busy} title={t('expenses.delete')} message={t('expenses.deleteMsg', { name: remove?.description ?? '' })} confirmLabel={t('common.delete')}
        onConfirm={async () => { const r = await run(() => api(`/expenses/${remove!.id}`, { method: 'DELETE' }), t('common.deleted')); if (r.ok) { setRemove(null); list.reload() } }} />
    </>
  )
}

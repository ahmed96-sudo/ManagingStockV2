import { useState } from 'react'
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '@/lib/api'
import type { Supplier, SupplierInvoice } from '@/lib/types'
import { formatMoney } from '@/lib/money'
import { formatDate, today } from '@/lib/dates'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { useAsync, useDebounced } from '@/lib/useAsync'
import { ConfirmModal, Modal } from '@/components/ui/Modal'
import { DataTable } from '@/components/ui/DataTable'
import type { Column } from '@/components/ui/DataTable'
import { Button, EmptyState, ErrorNote, PageHeader, SearchInput, SelectField, Tabs, TextField } from '@/components/ui/primitives'
import PaymentFields, { emptyPay, payProblem, toPayments } from '@/features/pos/PaymentFields'
import type { PayState } from '@/features/pos/PaymentFields'

export default function SuppliersPage() {
  const [tab, setTab] = useState<'suppliers' | 'invoices'>('suppliers')
  return (
    <>
      <PageHeader title={t('nav.suppliers')} subtitle={t('suppliers.subtitle')} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'suppliers', label: t('suppliers.tab') }, { value: 'invoices', label: t('suppliers.invoices') }]} />
      {tab === 'suppliers' ? <SupplierList /> : <InvoiceList />}
    </>
  )
}

function SupplierList() {
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const list = useAsync(() => api<Supplier[]>('/suppliers', { query: { q: dq } }), [dq])
  const [edit, setEdit] = useState<Supplier | null | 'new'>(null)
  const [remove, setRemove] = useState<Supplier | null>(null)
  const { busy, run } = useAction()
  const cols: Column<Supplier>[] = [
    { key: 'name', header: t('suppliers.company'), primary: true, cell: (s) => <span className="font-semibold">{s.companyName}</span> },
    { key: 'contact', header: t('suppliers.contact'), cell: (s) => s.contactName },
    { key: 'phone', header: t('common.phone'), cell: (s) => <span className="num">{s.phone1}</span> },
    { key: 'act', header: t('suppliers.activities'), cell: (s) => s.activities ?? '-' },
  ]
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput className="min-w-56 flex-1" value={q} onChange={setQ} placeholder={t('suppliers.search')} />
        <Button onClick={() => setEdit('new')}><Plus className="size-4" />{t('suppliers.new')}</Button>
      </div>
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      <DataTable columns={cols} rows={list.data} rowKey={(s) => s.id} loading={list.loading}
        empty={<EmptyState icon={<Building2 className="size-6" />} title={t('suppliers.empty')} hint={t('suppliers.emptyHint')} action={<Button onClick={() => setEdit('new')}>{t('suppliers.new')}</Button>} />}
        actions={(s) => (<>
          <Button size="sm" variant="ghost" onClick={() => setEdit(s)} aria-label={`${t('common.edit')} ${s.companyName}`}><Pencil className="size-4" />{t('common.edit')}</Button>
          <Button size="sm" variant="ghost" onClick={() => setRemove(s)} aria-label={`${t('common.delete')} ${s.companyName}`}><Trash2 className="size-4 text-danger" /></Button>
        </>)} />
      {edit && <SupplierForm key={edit === 'new' ? 'new' : edit.id} supplier={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); list.reload() }} />}
      <ConfirmModal open={!!remove} onClose={() => setRemove(null)} danger loading={busy} title={t('suppliers.delete')} message={t('suppliers.deleteMsg', { name: remove?.companyName ?? '' })} confirmLabel={t('common.delete')}
        onConfirm={async () => { const r = await run(() => api(`/suppliers/${remove!.id}`, { method: 'DELETE' }), t('common.deleted')); if (r.ok) { setRemove(null); list.reload() } }} />
    </>
  )
}

function SupplierForm({ supplier, onClose, onSaved }: { supplier: Supplier | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ companyName: supplier?.companyName ?? '', contactName: supplier?.contactName ?? '', phone1: supplier?.phone1 ?? '', phone2: supplier?.phone2 ?? '', fax: supplier?.fax ?? '', address: supplier?.address ?? '', activities: supplier?.activities ?? '' })
  const { busy, errors, run } = useAction()
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }))
  const submit = async () => { const r = await run(() => (supplier ? api(`/suppliers/${supplier.id}`, { method: 'PATCH', body: f }) : api('/suppliers', { method: 'POST', body: f })), t('common.saved')); if (r.ok) onSaved() }
  return (
    <Modal open onClose={onClose} title={supplier ? t('suppliers.edit') : t('suppliers.new')} footer={<><Button variant="soft" onClick={onClose}>{t('common.cancel')}</Button><Button loading={busy} disabled={!f.companyName.trim() || !f.contactName.trim() || !f.phone1.trim()} onClick={submit}>{t('common.save')}</Button></>}>
      <form className="grid gap-3.5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <TextField className="sm:col-span-2" label={t('suppliers.company')} value={f.companyName} onChange={set('companyName')} error={errors.companyName} required autoFocus />
        <TextField label={t('suppliers.contact')} value={f.contactName} onChange={set('contactName')} error={errors.contactName} required />
        <TextField label={t('common.phone')} type="tel" value={f.phone1} onChange={set('phone1')} error={errors.phone1} required />
        <TextField label={t('suppliers.phone2')} type="tel" value={f.phone2} onChange={set('phone2')} />
        <TextField label={t('suppliers.fax')} value={f.fax} onChange={set('fax')} />
        <TextField className="sm:col-span-2" label={t('common.address')} value={f.address} onChange={set('address')} />
        <TextField className="sm:col-span-2" label={t('suppliers.activities')} value={f.activities} onChange={set('activities')} />
      </form>
    </Modal>
  )
}

function InvoiceList() {
  const [supplierId, setSupplierId] = useState('')
  const list = useAsync(() => api<SupplierInvoice[]>('/supplier-invoices', { query: { supplierId } }), [supplierId])
  const suppliers = useAsync(() => api<Supplier[]>('/suppliers'), [])
  const [creating, setCreating] = useState(false)
  const name = (id: number) => suppliers.data?.find((s) => s.id === id)?.companyName ?? '-'
  const cols: Column<SupplierInvoice>[] = [
    { key: 'ref', header: t('suppliers.reference'), primary: true, cell: (i) => <span className="num font-bold">{i.reference}</span> },
    { key: 'sup', header: t('suppliers.company'), cell: (i) => name(i.supplierId) },
    { key: 'date', header: t('doc.date'), cell: (i) => formatDate(i.invoiceDate) },
    { key: 'total', header: t('doc.total'), align: 'end', cell: (i) => <span className="font-semibold">{formatMoney(i.total)}</span> },
  ]
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select aria-label={t('suppliers.company')} className="input max-w-64 flex-1" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
          <option value="">{t('suppliers.allSuppliers')}</option>
          {suppliers.data?.map((s) => <option key={s.id} value={s.id}>{s.companyName}</option>)}
        </select>
        <Button onClick={() => setCreating(true)} disabled={!suppliers.data?.length}><Plus className="size-4" />{t('suppliers.newInvoice')}</Button>
      </div>
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      <DataTable columns={cols} rows={list.data} rowKey={(i) => i.id} loading={list.loading} empty={<EmptyState icon={<Building2 className="size-6" />} title={t('suppliers.noInvoices')} hint={t('suppliers.noInvoicesHint')} />} />
      {creating && <InvoiceForm suppliers={suppliers.data ?? []} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); list.reload() }} />}
    </>
  )
}

function InvoiceForm({ suppliers, onClose, onSaved }: { suppliers: Supplier[]; onClose: () => void; onSaved: () => void }) {
  const [supplierId, setSupplierId] = useState(String(suppliers[0]?.id ?? ''))
  const [reference, setReference] = useState('')
  const [total, setTotal] = useState('')
  const [date, setDate] = useState(today())
  const [pay, setPay] = useState<PayState>(emptyPay)
  const { busy, errors, run } = useAction()
  const totalOk = Number(total) > 0
  const problem = totalOk ? payProblem(Number(total).toFixed(2), pay, true, 'supplier') : ''
  const submit = async () => { const r = await run(() => api('/supplier-invoices', { method: 'POST', body: { supplierId: Number(supplierId), reference, total, invoiceDate: date, payments: toPayments(pay) } }), t('common.saved')); if (r.ok) onSaved() }
  return (
    <Modal open onClose={onClose} wide title={t('suppliers.newInvoice')} footer={<><Button variant="soft" onClick={onClose}>{t('common.cancel')}</Button><Button loading={busy} disabled={!reference.trim() || !totalOk || !!problem} onClick={submit}>{t('common.save')}</Button></>}>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <SelectField label={t('suppliers.company')} value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.companyName}</option>)}</SelectField>
        <TextField label={t('suppliers.reference')} value={reference} onChange={(e) => setReference(e.target.value)} error={errors.reference} autoFocus />
        <TextField label={t('doc.total')} type="number" inputMode="decimal" min="0" step="0.01" value={total} onChange={(e) => setTotal(e.target.value)} error={errors.total} />
        <TextField label={t('doc.date')} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <div className="sm:col-span-2">{totalOk ? <PaymentFields total={Number(total).toFixed(2)} value={pay} onChange={setPay} hasClient creditWho="supplier" /> : <p className="text-sm text-muted">{t('suppliers.enterTotal')}</p>}</div>
      </div>
    </Modal>
  )
}

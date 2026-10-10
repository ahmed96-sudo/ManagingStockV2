import { useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { AlertTriangle, Mail, Minus, Plus, ScanBarcode, ShoppingCart, Trash2, Printer } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { ApiError } from '@/lib/types'
import type { Client, ClientGroup, Company, Doc, DocCreateInput, Product } from '@/lib/types'
import { api } from '@/lib/api'
import { openPdf } from '@/lib/api/files'
import { addQty, docTotals, formatMoney, formatQty, lineTotals } from '@/lib/money'
import { t } from '@/lib/i18n'
import { today } from '@/lib/dates'
import { useAction } from '@/lib/useAction'
import { useAsync, useDebounced } from '@/lib/useAsync'
import { Modal } from '@/components/ui/Modal'
import { AuthImage } from '@/components/ui/AuthImage'
import { useToast } from '@/components/ui/Toast'
import { Badge, Button, EmptyState, PageHeader, Tabs, TextArea, TextField, cx } from '@/components/ui/primitives'
import ClientPicker from '@/features/clients/ClientPicker'
import ClientForm from '@/features/clients/ClientForm'
import PaymentFields, { emptyPay, payProblem, toPayments } from './PaymentFields'
import type { PayState } from './PaymentFields'

type SaleType = Exclude<DocCreateInput['type'], never>
interface CartLine { product: Product; quantity: string; discount: string; tax: string }

export default function PosPage() {
  const { can } = useAuth()
  const toast = useToast()
  const company = useAsync(() => api<Company | null>('/company'), [])
  const defaultTax = company.data?.defaultTvaRate ?? '0.00'
  const groups = useAsync(() => api<ClientGroup[]>('/client-groups'), [])

  const [type, setType] = useState<SaleType>('invoice')
  const [client, setClient] = useState<Client | null>(null)
  const [cart, setCart] = useState<CartLine[]>([])
  const [pay, setPay] = useState<PayState>(emptyPay)
  const [note, setNote] = useState('')
  const [date, setDate] = useState(today())
  const [code, setCode] = useState('')
  const [fixTax, setFixTax] = useState(false)
  const [done, setDone] = useState<Doc | null>(null)
  const [serverError, setServerError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const { busy, run } = useAction()

  const dq = useDebounced(code, 200)
  const results = useAsync(() => (dq.trim() ? api<Product[]>('/products', { query: { q: dq, limit: 8 } }) : Promise.resolve([] as Product[])), [dq])

  const priceOf = (p: Product) => (type === 'draft' && Number(p.quotePrice) > 0 ? p.quotePrice : p.sellingPrice)
  const totals = useMemo(() => docTotals(cart.map((l) => ({ quantity: l.quantity || 0, unitPrice: priceOf(l.product), discountPercent: l.discount || 0, tvaRate: l.tax || 0 }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cart, type])
  const isDraft = type === 'draft'
  const problem = isDraft ? '' : payProblem(totals.total, pay, !!client)
  const needsTaxId = type === 'invoice' && !!client && !client.ice
  const needsClientForInvoice = type === 'invoice' && !client
  const stockProblem = cart.find((l) => type !== 'draft' && Number(l.quantity) > Number(l.product.quantity))
  const canSubmit = cart.length > 0 && cart.every((l) => Number(l.quantity) > 0) && !problem && !needsTaxId && !needsClientForInvoice && !stockProblem

  const add = (p: Product) => {
    setServerError('')
    setCart((c) => {
      const i = c.findIndex((l) => l.product.id === p.id)
      if (i >= 0) return c.map((l, k) => (k === i ? { ...l, quantity: addQty(l.quantity, 1) } : l))
      return [...c, { product: p, quantity: '1', discount: '0', tax: defaultTax }]
    })
    setCode('')
    input.current?.focus()
  }
  const onScan = async (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || !code.trim()) return
    e.preventDefault()
    try { add(await api<Product>(`/products/lookup/${encodeURIComponent(code.trim())}`)) } catch (err) {
      if (err instanceof ApiError && err.status === 404) { if (results.data?.length === 1) add(results.data[0]); else toast.error(t('pos.notFound', { code })) } else toast.error((err as Error).message)
    }
  }
  const patch = (i: number, p: Partial<CartLine>) => setCart((c) => c.map((l, k) => (k === i ? { ...l, ...p } : l)))
  const step = (l: CartLine) => (l.product.unit === 'unit' ? 1 : 0.5)

  const reset = () => { setCart([]); setPay(emptyPay); setNote(''); setClient(null); setServerError(''); setDate(today()); setDone(null); input.current?.focus() }
  const submit = async () => {
    setServerError('')
    const body: DocCreateInput = {
      type, clientId: client?.id ?? null, documentDate: date, note: note || undefined,
      lines: cart.map((l) => ({ productId: l.product.id, quantity: l.quantity, discountPercent: l.discount || 0, tvaRate: l.tax || 0 })),
      payments: isDraft ? [] : toPayments(pay),
    }
    try {
      const d = await api<Doc>('/documents', { method: 'POST', body })
      setDone(d)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setServerError(msg); toast.error(msg)
    }
  }

  const types: { value: SaleType; label: string }[] = [
    { value: 'invoice', label: t('type.invoice') }, { value: 'uninvoiced', label: t('type.uninvoiced') },
    { value: 'delivery_note', label: t('type.delivery_note') }, { value: 'draft', label: t('type.draft') },
  ]
  return (
    <>
      <PageHeader title={t('nav.pos')} subtitle={t('pos.subtitle')} />
      <Tabs label={t('pos.docType')} value={type} onChange={(v) => { setType(v); setServerError('') }} items={types} />
      <div className="grid gap-5 lg:grid-cols-[1fr_24rem] xl:grid-cols-[1fr_26rem]">
        <section className="min-w-0 space-y-4">
          <div className="card p-4">
            <label htmlFor="pos-code" className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold"><ScanBarcode className="size-4 text-accent-ink" />{t('pos.scan')}</label>
            <input id="pos-code" ref={input} className="input h-12 text-base" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={onScan} placeholder={t('pos.scanPlaceholder')} autoComplete="off" autoFocus />
            {code.trim() && (
              <ul className="mt-2 grid gap-1.5 sm:grid-cols-2" aria-label={t('pos.results')}>
                {(results.data ?? []).map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => add(p)} disabled={type !== 'draft' && Number(p.quantity) <= 0} className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-line p-2 text-start hover:border-accent-ink hover:bg-accent-soft disabled:opacity-50">
                      <AuthImage path={p.imagePath} alt="" className="size-10 shrink-0 rounded-md" />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.name}</span><span className="num block text-xs text-muted">{p.reference} · {t('pos.inStock', { n: formatQty(p.quantity) })}</span></span>
                      <span className="num text-sm font-bold">{formatMoney(priceOf(p))}</span>
                    </button>
                  </li>
                ))}
                {results.data && results.data.length === 0 && <li className="px-1 py-2 text-sm text-muted">{t('common.noResults')}</li>}
              </ul>
            )}
          </div>

          <div className="card">
            {cart.length === 0 ? (
              <EmptyState icon={<ShoppingCart className="size-6" />} title={t('pos.emptyCart')} hint={t('pos.emptyCartHint')} />
            ) : (
              <ul className="divide-y divide-line">
                {cart.map((l, i) => {
                  const lt = lineTotals({ quantity: l.quantity || 0, unitPrice: priceOf(l.product), discountPercent: l.discount || 0, tvaRate: l.tax || 0 })
                  const over = type !== 'draft' && Number(l.quantity) > Number(l.product.quantity)
                  return (
                    <li key={l.product.id} className="p-3.5 sm:p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-bold">{l.product.name}</p>
                          <p className="num text-xs text-muted">{formatMoney(priceOf(l.product))} / {t(`unit.${l.product.unit}`)} · {t('pos.inStock', { n: formatQty(l.product.quantity) })}{isDraft && priceOf(l.product) !== l.product.sellingPrice && <Badge tone="info" className="ms-2">{t('pos.quotePrice')}</Badge>}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="num text-base font-extrabold">{formatMoney(lt.lineTotal)}</span>
                          <button type="button" onClick={() => setCart((c) => c.filter((_, k) => k !== i))} aria-label={`${t('common.remove')} ${l.product.name}`} className="grid size-9 place-items-center rounded-md text-muted hover:bg-danger-soft hover:text-danger"><Trash2 className="size-4" /></button>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-end gap-3">
                        <div>
                          <span className="mb-1 block text-xs font-semibold text-muted">{t('doc.qty')}</span>
                          <div className="flex items-center">
                            <button type="button" aria-label={t('pos.decrease')} onClick={() => patch(i, { quantity: addQty(l.quantity, -step(l)) })} className="grid size-10 place-items-center rounded-s-lg border border-e-0 border-line hover:bg-surface-2"><Minus className="size-4" /></button>
                            <input aria-label={`${t('doc.qty')} ${l.product.name}`} type="number" inputMode="decimal" min="0" step={l.product.unit === 'unit' ? 1 : 0.001} value={l.quantity} onChange={(e) => patch(i, { quantity: e.target.value })} className={cx('num h-10 w-20 border border-line bg-surface text-center text-sm font-bold', over && 'border-danger text-danger')} />
                            <button type="button" aria-label={t('pos.increase')} onClick={() => patch(i, { quantity: addQty(l.quantity, step(l)) })} className="grid size-10 place-items-center rounded-e-lg border border-s-0 border-line hover:bg-surface-2"><Plus className="size-4" /></button>
                          </div>
                        </div>
                        <TextField className="w-24" label={t('doc.discount') + ' %'} type="number" inputMode="decimal" min="0" max="100" step="0.5" value={l.discount} onChange={(e) => patch(i, { discount: e.target.value })} />
                        <TextField className="w-24" label={t('doc.tax') + ' %'} type="number" inputMode="decimal" min="0" max="100" step="0.5" value={l.tax} onChange={(e) => patch(i, { tax: e.target.value })} />
                      </div>
                      {over && <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-danger"><AlertTriangle className="size-3.5" />{t('pos.overStock', { n: formatQty(l.product.quantity) })}</p>}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card space-y-4 p-4">
            <div>
              <p className="mb-1.5 text-[13px] font-semibold">{t('pos.client')}</p>
              <ClientPicker value={client} onChange={setClient} canCreate={can('clientsWrite')} />
              {needsClientForInvoice && <p role="alert" className="mt-2 text-xs font-medium text-warn">{t('pos.invoiceNeedsClient')}</p>}
              {needsTaxId && (
                <div role="alert" className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warn-soft px-3 py-2 text-xs font-medium text-warn">
                  <span>{t('pos.invoiceNeedsTaxId')}</span>
                  <Button size="sm" variant="soft" onClick={() => setFixTax(true)}>{t('pos.addTaxId')}</Button>
                </div>
              )}
            </div>
            <TextField label={t('doc.date')} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <dl className="space-y-1.5 border-t border-line pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-muted">{t('doc.subtotal')}</dt><dd className="num font-semibold">{formatMoney(totals.subtotal)}</dd></div>
              {Number(totals.discountTotal) > 0 && <div className="flex justify-between"><dt className="text-muted">{t('doc.discount')}</dt><dd className="num font-semibold">-{formatMoney(totals.discountTotal)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">{t('doc.tax')}</dt><dd className="num font-semibold">{formatMoney(totals.tvaTotal)}</dd></div>
              <div className="flex items-baseline justify-between border-t border-line pt-2.5"><dt className="font-bold">{t('doc.total')}</dt><dd className="num text-2xl font-extrabold">{formatMoney(totals.total)}</dd></div>
            </dl>
            <p className="text-[11px] text-muted">{t('pos.previewNote')}</p>
          </div>
          {isDraft ? <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">{t('pos.draftNote')}</p> : (
            <div className="card p-4"><PaymentFields total={totals.total} value={pay} onChange={setPay} hasClient={!!client} /></div>
          )}
          <TextArea label={t('doc.note')} value={note} onChange={(e) => setNote(e.target.value)} className="[&_textarea]:min-h-16" />
          {serverError && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">{serverError}</p>}
          <Button className="h-12 w-full text-base" loading={busy} disabled={!canSubmit} onClick={() => void run(submit)}>
            {isDraft ? t('pos.saveDraft') : t('pos.complete')} · {formatMoney(totals.total)}
          </Button>
        </aside>
      </div>

      {fixTax && client && <ClientForm open client={client} taxIdRequired groups={groups.data ?? []} onClose={() => setFixTax(false)} onSaved={(c) => { setClient(c); setFixTax(false) }} />}
      {done && <DoneModal doc={done} onNew={reset} />}
    </>
  )
}

function DoneModal({ doc, onNew }: { doc: Doc; onNew: () => void }) {
  const { busy, run } = useAction()
  const credit = doc.credits[0]
  return (
    <Modal open onClose={onNew} title={t('pos.doneTitle')} footer={<Button onClick={onNew}>{t('pos.newSale')}</Button>}>
      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-xl bg-ok-soft px-4 py-3">
          <div><p className="text-xs font-semibold text-ok">{t(`type.${doc.type}`)}</p><p className="num text-lg font-extrabold">{doc.number}</p></div>
          <p className="num text-xl font-extrabold">{formatMoney(doc.total)}</p>
        </div>
        {credit && <p className="flex items-center gap-2 text-sm"><Badge tone="warn">{t('pos.onCredit')}</Badge><span className="num font-semibold">{formatMoney(credit.balance)}</span></p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="soft" onClick={() => void openPdf(doc)}><Printer className="size-4" />{t('doc.pdf')}</Button>
          {doc.client?.email && <Button variant="soft" loading={busy} onClick={() => void run(() => api(`/documents/${doc.id}/email`, { method: 'POST', body: {} }), t('doc.emailed', { to: doc.client!.email! }))}><Mail className="size-4" />{t('doc.email')}</Button>}
        </div>
        <p className="text-xs text-muted">{t('pos.stockUpdated')}</p>
      </div>
    </Modal>
  )
}

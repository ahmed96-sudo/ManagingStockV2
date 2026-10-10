import { useState } from 'react'
import { History, PackagePlus, Pencil, Plus, Tags, Trash2, Boxes } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { api } from '@/lib/api'
import type { Category, Product, StockMovement, Supplier } from '@/lib/types'
import { formatMoney, formatQty } from '@/lib/money'
import { formatDateTime } from '@/lib/dates'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { useAsync, useDebounced } from '@/lib/useAsync'
import { ConfirmModal, Modal } from '@/components/ui/Modal'
import { AuthImage } from '@/components/ui/AuthImage'
import { DataTable } from '@/components/ui/DataTable'
import type { Column } from '@/components/ui/DataTable'
import { Badge, Button, EmptyState, ErrorNote, PageHeader, SearchInput, TextField } from '@/components/ui/primitives'
import ProductForm from './ProductForm'

const PAGE = 25
export const isLow = (p: Product) => Number(p.quantity) <= Number(p.minQtyAlert)

export default function ProductsPage() {
  const { can } = useAuth()
  const write = can('productsWrite')
  const showCost = can('productsWrite') || can('finance') // cashiers never see cost in the UI (the API still returns it)
  const [q, setQ] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [low, setLow] = useState(false)
  const [page, setPage] = useState(0)
  const dq = useDebounced(q)
  const products = useAsync(() => api<Product[]>('/products', { query: { q: dq, categoryId, lowStock: low || undefined, limit: PAGE + 1, offset: page * PAGE } }), [dq, categoryId, low, page])
  const categories = useAsync(() => api<Category[]>('/categories'), [])
  const suppliers = useAsync(() => (can('suppliers') ? api<Supplier[]>('/suppliers') : Promise.resolve([] as Supplier[])), [])
  const [edit, setEdit] = useState<Product | null | 'new'>(null)
  const [restock, setRestock] = useState<Product | null>(null)
  const [history, setHistory] = useState<Product | null>(null)
  const [remove, setRemove] = useState<Product | null>(null)
  const [catsOpen, setCatsOpen] = useState(false)
  const { busy, run } = useAction()
  const catName = (id: number) => categories.data?.find((c) => c.id === id)?.name ?? '-'
  const rows = products.data?.slice(0, PAGE)
  const hasNext = (products.data?.length ?? 0) > PAGE
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(0) }

  const cols: Column<Product>[] = [
    { key: 'name', header: t('products.name'), primary: true, cell: (p) => (
      <div className="flex items-center gap-3">
        <AuthImage path={p.imagePath} alt="" className="hidden size-10 shrink-0 rounded-lg md:block" />
        <div className="min-w-0"><p className="truncate font-semibold">{p.name}</p><p className="num truncate text-xs font-normal text-muted">{p.reference} · {p.barcode}</p></div>
      </div>) },
    { key: 'cat', header: t('products.category'), cell: (p) => catName(p.categoryId) },
    { key: 'stock', header: t('products.stock'), align: 'end', cell: (p) => (
      <span className="inline-flex items-center gap-2">{isLow(p) && <Badge tone="warn">{t('products.low')}</Badge>}<span className="num font-semibold">{formatQty(p.quantity)}</span><span className="text-xs text-muted">{t(`unit.${p.unit}`)}</span></span>) },
    ...(showCost ? [{ key: 'cost', header: t('products.cost'), align: 'end' as const, cell: (p: Product) => formatMoney(p.purchasePrice) }] : []),
    { key: 'price', header: t('products.price'), align: 'end', cell: (p) => <span className="font-semibold">{formatMoney(p.sellingPrice)}</span> },
  ]
  return (
    <>
      <PageHeader title={t('nav.products')} subtitle={t('products.subtitle')} actions={<>
        {write && <Button variant="soft" onClick={() => setCatsOpen(true)}><Tags className="size-4" />{t('products.categories')}</Button>}
        {write && <Button onClick={() => setEdit('new')} disabled={!categories.data?.length} title={!categories.data?.length ? t('products.needCategory') : undefined}><Plus className="size-4" />{t('products.new')}</Button>}
      </>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_14rem_auto]">
        <SearchInput value={q} onChange={reset(setQ)} placeholder={t('products.search')} />
        <select aria-label={t('products.category')} className="input" value={categoryId} onChange={(e) => reset(setCategoryId)(e.target.value)}>
          <option value="">{t('products.allCategories')}</option>
          {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label className="flex min-h-10 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={low} onChange={(e) => reset(setLow)(e.target.checked)} className="size-4 accent-[var(--accent-ink)]" />{t('products.lowOnly')}</label>
      </div>
      {products.error && <ErrorNote error={products.error} retry={products.reload} />}
      <DataTable columns={cols} rows={rows} rowKey={(p) => p.id} loading={products.loading}
        empty={<EmptyState icon={<Boxes className="size-6" />} title={t('products.empty')} hint={t('products.emptyHint')} action={write && categories.data?.length ? <Button onClick={() => setEdit('new')}>{t('products.new')}</Button> : undefined} />}
        actions={(p) => (<>
          <Button size="sm" variant="ghost" onClick={() => setHistory(p)} aria-label={`${t('products.history')} ${p.name}`}><History className="size-4" />{t('products.history')}</Button>
          {write && <Button size="sm" variant="ghost" onClick={() => setRestock(p)} aria-label={`${t('products.restock')} ${p.name}`}><PackagePlus className="size-4" />{t('products.restock')}</Button>}
          {write && <Button size="sm" variant="ghost" onClick={() => setEdit(p)} aria-label={`${t('common.edit')} ${p.name}`}><Pencil className="size-4" /></Button>}
          {write && <Button size="sm" variant="ghost" onClick={() => setRemove(p)} aria-label={`${t('common.delete')} ${p.name}`}><Trash2 className="size-4 text-danger" /></Button>}
        </>)} />
      {(page > 0 || hasNext) && (
        <div className="mt-4 flex items-center justify-between">
          <Button variant="soft" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>{t('common.prev')}</Button>
          <span className="num text-sm text-muted">{t('common.page', { n: page + 1 })}</span>
          <Button variant="soft" size="sm" disabled={!hasNext} onClick={() => setPage((p) => p + 1)}>{t('common.next')}</Button>
        </div>
      )}
      {edit && <ProductForm open key={edit === 'new' ? 'new' : edit.id} product={edit === 'new' ? null : edit} categories={categories.data ?? []} suppliers={suppliers.data ?? []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); products.reload() }} />}
      {restock && <RestockModal product={restock} onClose={() => setRestock(null)} onDone={() => { setRestock(null); products.reload() }} />}
      {history && <HistoryModal product={history} onClose={() => setHistory(null)} />}
      <ConfirmModal open={!!remove} onClose={() => setRemove(null)} danger loading={busy} title={t('products.delete')} message={t('products.deleteMsg', { name: remove?.name ?? '' })} confirmLabel={t('common.delete')}
        onConfirm={async () => { const r = await run(() => api(`/products/${remove!.id}`, { method: 'DELETE' }), t('common.deleted')); if (r.ok) { setRemove(null); products.reload() } }} />
      <CategoriesModal open={catsOpen} onClose={() => setCatsOpen(false)} categories={categories.data ?? []} onChanged={categories.reload} />
    </>
  )
}

function RestockModal({ product, onClose, onDone }: { product: Product; onClose: () => void; onDone: () => void }) {
  const [qty, setQty] = useState('')
  const [cost, setCost] = useState('')
  const [price, setPrice] = useState('')
  const { busy, errors, run } = useAction()
  const submit = async () => {
    const r = await run(() => api<Product>(`/products/${product.id}/restock`, { method: 'POST', body: { quantity: qty, purchasePrice: cost || undefined, sellingPrice: price || undefined } }), t('products.restocked'))
    if (r.ok) onDone()
  }
  return (
    <Modal open onClose={onClose} title={`${t('products.restock')}: ${product.name}`} footer={<><Button variant="soft" onClick={onClose}>{t('common.cancel')}</Button><Button onClick={submit} loading={busy} disabled={!(Number(qty) > 0)}>{t('products.restock')}</Button></>}>
      <p className="mb-3 text-sm text-muted">{t('products.currentStock', { n: formatQty(product.quantity) })}</p>
      <form className="grid gap-3.5" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <TextField label={t('products.addQty')} type="number" inputMode="decimal" min="0" step={product.unit === 'unit' ? '1' : '0.001'} value={qty} onChange={(e) => setQty(e.target.value)} error={errors.quantity} autoFocus />
        <div className="grid grid-cols-2 gap-3">
          <TextField label={t('products.newCost')} type="number" inputMode="decimal" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} placeholder={product.purchasePrice} hint={t('products.keepHint')} />
          <TextField label={t('products.newPrice')} type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={product.sellingPrice} />
        </div>
      </form>
    </Modal>
  )
}

function HistoryModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const { data, loading, error } = useAsync(() => api<StockMovement[]>(`/products/${product.id}/movements`), [product.id])
  return (
    <Modal open onClose={onClose} wide title={`${t('products.history')}: ${product.name}`}>
      {error && <ErrorNote error={error} />}
      {loading && !data && <p className="text-sm text-muted">{t('common.loading')}</p>}
      {data && data.length === 0 && <p className="text-sm text-muted">{t('products.noHistory')}</p>}
      <ul className="divide-y divide-line">
        {data?.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <div className="min-w-0"><Badge tone={m.type === 'sale' ? 'info' : m.type === 'purchase' ? 'ok' : 'neutral'}>{t(`move.${m.type}`)}</Badge><p className="mt-1 text-xs text-muted">{formatDateTime(m.createdAt)}</p></div>
            <div className="text-end"><p className={`num font-bold ${Number(m.quantity) < 0 ? 'text-danger' : 'text-ok'}`}>{Number(m.quantity) > 0 ? '+' : ''}{formatQty(m.quantity)}</p>{m.unitCost && <p className="num text-xs text-muted">{t('products.cost')} {formatMoney(m.unitCost)}</p>}</div>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

function CategoriesModal({ open, onClose, categories, onChanged }: { open: boolean; onClose: () => void; categories: Category[]; onChanged: () => void }) {
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null)
  const { busy, run } = useAction()
  return (
    <Modal open={open} onClose={onClose} title={t('products.categories')}>
      <form className="mb-4 flex items-end gap-2" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => api('/categories', { method: 'POST', body: { name } }), t('common.saved')); if (r.ok) { setName(''); onChanged() } }}>
        <TextField className="flex-1" label={t('products.categoryName')} value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" loading={busy} disabled={!name.trim()}>{t('common.add')}</Button>
      </form>
      <ul className="divide-y divide-line">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2 py-2">
            {editing?.id === c.id ? (
              <form className="flex flex-1 items-center gap-2" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => api(`/categories/${c.id}`, { method: 'PATCH', body: { name: editing.name } }), t('common.saved')); if (r.ok) { setEditing(null); onChanged() } }}>
                <input className="input" aria-label={t('products.categoryName')} value={editing.name} onChange={(e) => setEditing({ id: c.id, name: e.target.value })} autoFocus />
                <Button type="submit" size="sm" loading={busy}>{t('common.save')}</Button>
              </form>
            ) : (<>
              <span className="font-medium">{c.name}</span>
              <span className="flex">
                <Button size="sm" variant="ghost" aria-label={`${t('common.edit')} ${c.name}`} onClick={() => setEditing({ id: c.id, name: c.name })}><Pencil className="size-4" /></Button>
                <Button size="sm" variant="ghost" aria-label={`${t('common.delete')} ${c.name}`} onClick={async () => { const r = await run(() => api(`/categories/${c.id}`, { method: 'DELETE' }), t('common.deleted')); if (r.ok) onChanged() }}><Trash2 className="size-4 text-danger" /></Button>
              </span>
            </>)}
          </li>
        ))}
        {categories.length === 0 && <li className="py-4 text-sm text-muted">{t('common.none')}</li>}
      </ul>
    </Modal>
  )
}

import { useState } from 'react'
import type { Category, Product, Supplier, Unit } from '@/lib/types'
import { api } from '@/lib/api'
import { MAX_IMAGE_BYTES } from '@/lib/api/files'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { useToast } from '@/components/ui/Toast'
import { Modal } from '@/components/ui/Modal'
import { AuthImage } from '@/components/ui/AuthImage'
import { Button, SelectField, TextArea, TextField } from '@/components/ui/primitives'

const blank = { name: '', barcode: '', reference: '', categoryId: '', supplierId: '', unit: 'unit' as Unit, packaging: '', purchasePrice: '', sellingPrice: '', quotePrice: '', quantity: '0', minQtyAlert: '0', description: '' }
const fromProduct = (p: Product) => ({ name: p.name, barcode: p.barcode, reference: p.reference, categoryId: String(p.categoryId), supplierId: p.supplierId ? String(p.supplierId) : '', unit: p.unit, packaging: p.packaging ?? '', purchasePrice: p.purchasePrice, sellingPrice: p.sellingPrice, quotePrice: p.quotePrice, quantity: p.quantity, minQtyAlert: p.minQtyAlert, description: p.description ?? '' })

export default function ProductForm({ open, product, categories, suppliers, onClose, onSaved }: {
  open: boolean; product: Product | null; categories: Category[]; suppliers: Supplier[]; onClose: () => void; onSaved: () => void
}) {
  const [f, setF] = useState(() => (product ? fromProduct(product) : { ...blank, categoryId: categories[0] ? String(categories[0].id) : '' }))
  const [file, setFile] = useState<File | null>(null)
  const { busy, errors, run } = useAction()
  const toast = useToast()
  const [fileError, setFileError] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }))
  const step = f.unit === 'unit' ? '1' : '0.001'

  const submit = async () => {
    const body: Record<string, unknown> = {
      name: f.name.trim(), barcode: f.barcode.trim(), reference: f.reference.trim(), categoryId: Number(f.categoryId), supplierId: f.supplierId ? Number(f.supplierId) : null,
      unit: f.unit, packaging: f.packaging, purchasePrice: f.purchasePrice, sellingPrice: f.sellingPrice, quotePrice: f.quotePrice || '0', minQtyAlert: f.minQtyAlert || '0', description: f.description,
    }
    if (!product) body.quantity = f.quantity || '0'
    const r = await run(async () => {
      const saved = product ? await api<Product>(`/products/${product.id}`, { method: 'PATCH', body }) : await api<Product>('/products', { method: 'POST', body })
      // The product exists now: a rejected image must not make the user save again (that would create a duplicate).
      let imageError = ''
      if (file) {
        try { const form = new FormData(); form.append('image', file); await api(`/products/${saved.id}/image`, { method: 'POST', form }) }
        catch (e) { imageError = e instanceof Error ? e.message : t('common.error') }
      }
      return { saved, imageError }
    }, t('products.saved'))
    if (r.ok) {
      if (r.data.imageError) toast.error(t('products.imageFailed', { reason: r.data.imageError }))
      onSaved()
    }
  }
  const valid = f.name.trim() && f.barcode.trim() && f.reference.trim() && f.categoryId && f.purchasePrice !== '' && f.sellingPrice !== ''
  return (
    <Modal open={open} onClose={onClose} wide title={product ? t('products.edit') : t('products.new')} footer={<>
      <Button variant="soft" onClick={onClose}>{t('common.cancel')}</Button>
      <Button onClick={submit} loading={busy} disabled={!valid}>{t('common.save')}</Button>
    </>}>
      <form className="grid gap-3.5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <TextField className="sm:col-span-2" label={t('products.name')} value={f.name} onChange={set('name')} error={errors.name} required autoFocus />
        <TextField label={t('products.barcode')} value={f.barcode} onChange={set('barcode')} error={errors.barcode} required />
        <TextField label={t('products.reference')} value={f.reference} onChange={set('reference')} error={errors.reference} required />
        <SelectField label={t('products.category')} value={f.categoryId} onChange={set('categoryId')} error={errors.categoryId} required>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        <SelectField label={t('products.supplier')} value={f.supplierId} onChange={set('supplierId')}>
          <option value="">{t('common.none')}</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.companyName}</option>)}
        </SelectField>
        <SelectField label={t('products.unit')} value={f.unit} onChange={set('unit')}>
          <option value="unit">{t('unit.unit')}</option><option value="kg">{t('unit.kg')}</option><option value="m">{t('unit.m')}</option>
        </SelectField>
        <TextField label={t('products.packaging')} value={f.packaging} onChange={set('packaging')} />
        <TextField label={t('products.purchasePrice')} type="number" inputMode="decimal" min="0" step="0.01" value={f.purchasePrice} onChange={set('purchasePrice')} error={errors.purchasePrice} required />
        <TextField label={t('products.sellingPrice')} type="number" inputMode="decimal" min="0" step="0.01" value={f.sellingPrice} onChange={set('sellingPrice')} error={errors.sellingPrice} required />
        <TextField label={t('products.quotePrice')} type="number" inputMode="decimal" min="0" step="0.01" value={f.quotePrice} onChange={set('quotePrice')} hint={t('products.quotePriceHint')} />
        <TextField label={t('products.minAlert')} type="number" inputMode="decimal" min="0" step={step} value={f.minQtyAlert} onChange={set('minQtyAlert')} />
        {!product && <TextField label={t('products.openingStock')} type="number" inputMode="decimal" min="0" step={step} value={f.quantity} onChange={set('quantity')} />}
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[13px] font-semibold">{t('products.image')}</p>
          <div className="flex items-center gap-3">
            {product && !file && <AuthImage path={product.imagePath} alt={product.name} className="size-14 rounded-lg" />}
            {file && <img src={URL.createObjectURL(file)} alt="" className="size-14 rounded-lg object-cover" />}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label={t('products.image')} onChange={(e) => {
              const f = e.target.files?.[0] ?? null
              if (f && f.size > MAX_IMAGE_BYTES) { setFile(null); setFileError(t('products.imageTooLarge')); e.target.value = ''; return }
              setFileError(''); setFile(f)
            }} className="text-sm file:me-3 file:min-h-9 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:text-sm file:font-semibold" />
          </div>
          {fileError && <p role="alert" className="mt-1.5 text-sm font-medium text-danger">{fileError}</p>}
        </div>
        <TextArea className="sm:col-span-2" label={t('products.description')} value={f.description} onChange={set('description')} />
      </form>
    </Modal>
  )
}

import { useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { api } from '@/lib/api'
import type { Company } from '@/lib/types'
import { t } from '@/lib/i18n'
import { useAction } from '@/lib/useAction'
import { useAsync } from '@/lib/useAsync'
import { AuthImage } from '@/components/ui/AuthImage'
import { MAX_IMAGE_BYTES } from '@/lib/api/files'
import { useToast } from '@/components/ui/Toast'
import { Button, ErrorNote, PageHeader, Skeleton, TextField } from '@/components/ui/primitives'

const blank = { companyName: '', phoneNumber: '', address: '', email: '', businessLicense: '', taxIdNumber: '', commercialRegister: '', socialSecurityNo: '', commonBusinessId: '', defaultTvaRate: '0' }
type F = typeof blank
const toForm = (c: Company | null): F => c ? { companyName: c.companyName, phoneNumber: c.phoneNumber, address: c.address, email: c.email ?? '', businessLicense: c.businessLicense ?? '', taxIdNumber: c.taxIdNumber ?? '', commercialRegister: c.commercialRegister ?? '', socialSecurityNo: c.socialSecurityNo ?? '', commonBusinessId: c.commonBusinessId ?? '', defaultTvaRate: c.defaultTvaRate } : blank

export default function SettingsPage() {
  const co = useAsync(() => api<Company | null>('/company'), [])
  return (
    <>
      <PageHeader title={t('nav.settings')} subtitle={t('settings.subtitle')} />
      {co.error && <ErrorNote error={co.error} retry={co.reload} />}
      {co.loading && !co.error ? <Skeleton className="h-64" /> : !co.error && <SettingsForm key={co.data?.updatedAt ?? 'new'} company={co.data ?? null} onSaved={co.reload} />}
    </>
  )
}

function SettingsForm({ company, onSaved }: { company: Company | null; onSaved: () => void }) {
  const [f, setF] = useState<F>(() => toForm(company))
  const { busy, errors, run } = useAction()
  const logo = useAction()
  const toast = useToast()
  const set = (k: keyof F) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }))
  const save = async () => { const r = await run(() => api<Company>('/company', { method: 'PUT', body: f }), t('settings.saved')); if (r.ok) onSaved() }
  const upload = async (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_IMAGE_BYTES) { toast.error(t('products.imageTooLarge')); return }
    const form = new FormData(); form.append('image', file)
    const r = await logo.run(() => api<Company>('/company/logo', { method: 'POST', form }), t('settings.logoSaved'))
    if (r.ok) onSaved()
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
      <section className="card h-fit p-5">
        <h2 className="mb-3 text-sm font-bold">{t('settings.logo')}</h2>
        <AuthImage path={company?.logoPath} alt={t('settings.logo')} className="mb-3 aspect-video w-full rounded-lg object-contain" />
        <label className="btn btn-soft w-full cursor-pointer has-[:disabled]:opacity-50">
          <ImagePlus className="size-4" />{t('settings.uploadLogo')}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={!company || logo.busy} onChange={(e) => void upload(e.target.files?.[0])} />
        </label>
        <p className="mt-2 text-xs text-muted">{company ? t('settings.logoHint') : t('settings.saveFirst')}</p>
      </section>
      <form className="card grid gap-3.5 p-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <TextField className="sm:col-span-2" label={t('settings.companyName')} value={f.companyName} onChange={set('companyName')} error={errors.companyName} required />
        <TextField label={t('common.phone')} value={f.phoneNumber} onChange={set('phoneNumber')} error={errors.phoneNumber} required />
        <TextField label={t('common.email')} type="email" value={f.email} onChange={set('email')} error={errors.email} />
        <TextField className="sm:col-span-2" label={t('common.address')} value={f.address} onChange={set('address')} error={errors.address} required />
        <TextField label={t('settings.taxNumber')} value={f.taxIdNumber} onChange={set('taxIdNumber')} />
        <TextField label={t('settings.commonId')} value={f.commonBusinessId} onChange={set('commonBusinessId')} />
        <TextField label={t('settings.license')} value={f.businessLicense} onChange={set('businessLicense')} />
        <TextField label={t('settings.register')} value={f.commercialRegister} onChange={set('commercialRegister')} />
        <TextField label={t('settings.socialSecurity')} value={f.socialSecurityNo} onChange={set('socialSecurityNo')} />
        <TextField label={t('settings.defaultTax')} type="number" inputMode="decimal" min="0" max="100" step="0.01" value={f.defaultTvaRate} onChange={set('defaultTvaRate')} error={errors.defaultTvaRate} hint={t('settings.defaultTaxHint')} />
        <div className="sm:col-span-2"><Button type="submit" loading={busy} disabled={!f.companyName.trim() || !f.phoneNumber.trim() || !f.address.trim()}>{t('common.save')}</Button></div>
      </form>
    </div>
  )
}

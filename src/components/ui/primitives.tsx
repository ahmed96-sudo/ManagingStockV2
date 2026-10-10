import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { useId } from 'react'
import { Loader2, Search, X } from 'lucide-react'
import { t } from '@/lib/i18n'

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

type Variant = 'primary' | 'soft' | 'ghost' | 'danger'
export function Button({ variant = 'primary', size, loading, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm'; loading?: boolean }) {
  return (
    <button type="button" {...p} disabled={p.disabled || loading} className={cx('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', className)}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export function Spinner({ className }: { className?: string }) { return <Loader2 className={cx('animate-spin text-muted', className ?? 'size-5')} aria-label={t('common.loading')} /> }

const tones = { neutral: 'bg-surface-2 text-muted', info: 'bg-accent-soft text-accent-ink', ok: 'bg-ok-soft text-ok', warn: 'bg-warn-soft text-warn', danger: 'bg-danger-soft text-danger' }
export function Badge({ tone = 'neutral', children, className }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) {
  return <span className={cx('badge', tones[tone], className)}>{children}</span>
}

interface FieldProps { label: string; error?: string; hint?: string; className?: string; children: (id: string) => ReactNode }
export function Field({ label, error, hint, className, children }: FieldProps) {
  const id = useId()
  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">{label}</label>
      {children(id)}
      {error ? <p role="alert" className="text-xs text-danger">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  )
}
export function TextField({ label, error, hint, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }) {
  return <Field label={label} error={error} hint={hint} className={className}>{(id) => <input id={id} {...p} aria-invalid={!!error} className="input" />}</Field>
}
export function TextArea({ label, error, className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string }) {
  return <Field label={label} error={error} className={className}>{(id) => <textarea id={id} rows={3} {...p} className="input py-2" />}</Field>
}
export function SelectField({ label, error, className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string }) {
  return <Field label={label} error={error} className={className}>{(id) => <select id={id} {...p} className="input">{children}</select>}</Field>
}

export function SearchInput({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cx('relative min-w-0', className)}>
      <Search className="pointer-events-none absolute inset-s-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? t('common.search')} aria-label={placeholder ?? t('common.search')} className="input ps-9 pe-9 [&::-webkit-search-cancel-button]:hidden" />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label={t('common.clear')} className="absolute inset-e-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted hover:bg-surface-2">
          <X className="size-4" />
        </button>
      )}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold text-ink">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: string }[]; label?: string }) {
  return (
    <div role="tablist" aria-label={label} className="mb-4 inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-surface-2 p-1">
      {items.map((i) => (
        <button key={i.value} role="tab" type="button" aria-selected={value === i.value} onClick={() => onChange(i.value)}
          className={cx('min-h-9 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition-colors', value === i.value ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink')}>
          {i.label}
        </button>
      ))}
    </div>
  )
}

export function EmptyState({ icon, title, hint, action }: { icon?: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      {icon && <div className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent-ink">{icon}</div>}
      <p className="font-bold text-ink">{title}</p>
      {hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) { return <div className={cx('animate-pulse rounded-md bg-surface-2', className ?? 'h-4 w-full')} /> }

export function ErrorNote({ error, retry }: { error: Error; retry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-danger-soft px-4 py-3 text-sm text-danger">
      <span>{error.message}</span>
      {retry && <Button size="sm" variant="soft" onClick={retry}>{t('common.retry')}</Button>}
    </div>
  )
}

export function StatCard({ label, value, hint, icon, tone = 'info' }: { label: string; value: string; hint?: string; icon: ReactNode; tone?: 'info' | 'ok' | 'warn' | 'danger' }) {
  return (
    <div className="card flex items-start gap-3 p-4">
      <div className={cx('grid size-10 shrink-0 place-items-center rounded-lg', tone === 'info' && 'bg-accent-soft text-accent-ink', tone === 'ok' && 'bg-ok-soft text-ok', tone === 'warn' && 'bg-warn-soft text-warn', tone === 'danger' && 'bg-danger-soft text-danger')}>{icon}</div>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-muted">{label}</p>
        <p className="num mt-0.5 truncate text-2xl font-extrabold text-ink">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
    </div>
  )
}

import { FlaskConical } from 'lucide-react'
import { SHOW_DEMO_BADGE, USE_MOCK } from '@/config'
import { t } from '@/lib/i18n'
import { cx } from '@/components/ui/primitives'

/** "Demo mode" pill. Shown only with VITE_USE_MOCK=true. Hide it with SHOW_DEMO_BADGE=false in src/config.ts. */
export default function DemoBadge({ className }: { className?: string }) {
  if (!USE_MOCK || !SHOW_DEMO_BADGE) return null
  return (
    <span title={t('demo.badgeHint')} className={cx('inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-bold text-accent-ink', className)}>
      <FlaskConical className="size-3.5" aria-hidden />{t('demo.badge')}
    </span>
  )
}

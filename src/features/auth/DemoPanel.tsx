import { t } from '@/lib/i18n'
import type { Key } from '@/lib/i18n'
import { DEMO_PASSWORD, DEMO_USERS, resetDemoData } from '@/lib/api/mock/seed'

/** Demo-mode helper on the login page: one button per role. Loaded only when VITE_USE_MOCK=true. */
export default function DemoPanel({ onPick }: { onPick: (email: string, password: string) => void }) {
  return (
    <div className="mt-8 rounded-xl border border-dashed border-line p-4">
      <p className="text-xs font-bold tracking-wide text-muted uppercase">{t('login.demo')}</p>
      <p className="mt-1 text-xs text-muted">{t('login.demoHint', { password: DEMO_PASSWORD })}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {DEMO_USERS.map((d) => (
          <button key={d.role} type="button" onClick={() => onPick(d.email, DEMO_PASSWORD)} className="min-h-9 rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold hover:border-accent-ink hover:bg-accent-soft">
            {t(`role.${d.role}` as Key)}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => { resetDemoData(); window.location.reload() }} className="mt-3 text-xs font-semibold text-accent-ink hover:underline">{t('login.resetDemo')}</button>
    </div>
  )
}

import { useState } from 'react'
import { Bell, CheckCheck } from 'lucide-react'
import { Link } from 'react-router'
import { api } from '@/lib/api'
import type { Notification } from '@/lib/types'
import { formatDateTime } from '@/lib/dates'
import { t } from '@/lib/i18n'
import { useAsync } from '@/lib/useAsync'
import { Badge, Button, EmptyState, ErrorNote, PageHeader, Tabs } from '@/components/ui/primitives'

export default function NotificationsPage() {
  const [view, setView] = useState<'unread' | 'all'>('unread')
  const list = useAsync(() => api<Notification[]>('/notifications', { query: { all: view === 'all' || undefined } }), [view])
  const mark = async (id: number) => { await api(`/notifications/${id}/read`, { method: 'PATCH' }); list.reload() }
  const markAll = async () => { await api('/notifications/read-all', { method: 'POST' }); list.reload() }
  return (
    <>
      <PageHeader title={t('notif.title')} subtitle={t('notif.subtitle')} actions={<Button variant="soft" onClick={markAll} disabled={!list.data?.some((n) => !n.isRead)}><CheckCheck className="size-4" />{t('notif.markAll')}</Button>} />
      <Tabs value={view} onChange={setView} items={[{ value: 'unread', label: t('notif.unread') }, { value: 'all', label: t('notif.all') }]} />
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      <div className="card">
        {list.data?.length === 0 && <EmptyState icon={<Bell className="size-6" />} title={t('notif.none')} hint={t('notif.noneHint')} />}
        <ul className="divide-y divide-line">
          {list.data?.map((n) => (
            <li key={n.id} className="flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="mb-1 flex items-center gap-2"><Badge tone={n.type === 'low_stock' ? 'warn' : 'info'}>{t(`notif.${n.type}`)}</Badge>{!n.isRead && <span className="size-2 rounded-full bg-accent-ink" aria-label={t('notif.unread')} />}</div>
                <p className="text-sm font-medium">{n.message}</p>
                <p className="mt-0.5 text-xs text-muted">{formatDateTime(n.createdAt)}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                {n.productId && <Link to="/products" className="btn btn-ghost btn-sm">{t('notif.openProducts')}</Link>}
                {!n.isRead && <Button size="sm" variant="soft" onClick={() => void mark(n.id)}>{t('notif.markRead')}</Button>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

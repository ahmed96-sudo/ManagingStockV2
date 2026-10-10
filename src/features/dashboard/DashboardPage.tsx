import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, Coins, HandCoins, Package, PiggyBank, Receipt, TrendingUp } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { api } from '@/lib/api'
import type { ChartPoint, Credit, DashSummary, DocRow, Product } from '@/lib/types'
import { addMoney, formatMoney, formatQty } from '@/lib/money'
import { formatDate, monthLabel, today } from '@/lib/dates'
import { locale } from '@/lib/locale'
import { t } from '@/lib/i18n'
import { useAsync } from '@/lib/useAsync'
import { Badge, EmptyState, ErrorNote, PageHeader, Skeleton, StatCard, Tabs } from '@/components/ui/primitives'

type Range = 'month' | 'last' | 'year'
const pad = (n: number) => String(n).padStart(2, '0')
function rangeDates(r: Range): { from: string; to: string } {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth()
  const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  if (r === 'year') return { from: `${y}-01-01`, to: `${y}-12-31` }
  if (r === 'last') return { from: ymd(new Date(y, m - 1, 1)), to: ymd(new Date(y, m, 0)) }
  return { from: ymd(new Date(y, m, 1)), to: ymd(new Date(y, m + 1, 0)) }
}
const compact = (v: number) => new Intl.NumberFormat(locale.intl, { notation: 'compact', style: 'currency', currency: locale.currency, maximumFractionDigits: 1 }).format(v)

export default function DashboardPage() {
  const { can } = useAuth()
  const [range, setRange] = useState<Range>('month')
  const [year, setYear] = useState(new Date().getFullYear())
  const { from, to } = rangeDates(range)
  const sum = useAsync(() => api<DashSummary>('/dashboard/summary', { query: { from, to } }), [from, to])
  const chart = useAsync(() => api<ChartPoint[]>('/dashboard/chart', { query: { year } }), [year])
  const low = useAsync(() => api<Product[]>('/products', { query: { lowStock: true, limit: 6 } }), [])
  const recent = useAsync(() => (can('documents') ? api<DocRow[]>('/documents', { query: { limit: 6 } }) : Promise.resolve([] as DocRow[])), [])
  const owed = useAsync(() => api<Credit[]>('/credits', { query: { party: 'client', open: true } }), [])
  const owedTotal = (owed.data ?? []).reduce((s, c) => addMoney(s, c.balance), '0.00')
  const s = sum.data
  const [asTable, setAsTable] = useState(false)
  const data = useMemo(() => (chart.data ?? []).map((p) => ({ month: monthLabel(p.month), sales: Number(p.sales), profit: Number(p.profit) })), [chart.data])
  const years = [new Date().getFullYear(), new Date().getFullYear() - 1]

  return (
    <>
      <PageHeader title={t('nav.dashboard')} subtitle={t('dash.subtitle', { date: formatDate(today()) })} />
      <Tabs label={t('dash.range')} value={range} onChange={setRange} items={[{ value: 'month', label: t('dash.thisMonth') }, { value: 'last', label: t('dash.lastMonth') }, { value: 'year', label: t('dash.thisYear') }]} />
      {sum.error && <ErrorNote error={sum.error} retry={sum.reload} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {!s ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24" />) : (<>
          <StatCard icon={<Coins className="size-5" />} label={t('dash.sales')} value={formatMoney(s.totalSales)} hint={t('dash.units', { n: formatQty(s.unitsSold) })} />
          <StatCard tone="ok" icon={<TrendingUp className="size-5" />} label={t('dash.gross')} value={formatMoney(s.grossProfit)} />
          <StatCard tone="danger" icon={<Receipt className="size-5" />} label={t('dash.expenses')} value={formatMoney(s.expenses)} />
          <StatCard tone="ok" icon={<PiggyBank className="size-5" />} label={t('dash.net')} value={formatMoney(s.netProfit)} />
          <StatCard tone="warn" icon={<HandCoins className="size-5" />} label={t('dash.owed')} value={formatMoney(owedTotal)} hint={t('dash.owedHint')} />
        </>)}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_22rem]">
        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="chart-h">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="chart-h" className="text-base font-bold">{t('dash.chartTitle')}</h2>
            <div className="flex items-center gap-2">
              <select aria-label={t('dash.year')} className="input w-auto min-w-24" value={year} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
              <button type="button" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable} className="btn btn-soft btn-sm">{asTable ? t('dash.showChart') : t('dash.showTable')}</button>
            </div>
          </div>
          {chart.error && <ErrorNote error={chart.error} retry={chart.reload} />}
          {!chart.data ? <Skeleton className="h-72" /> : asTable ? (
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-xs text-muted"><th className="py-2 text-start font-semibold">{t('dash.month')}</th><th className="py-2 text-end font-semibold">{t('dash.sales')}</th><th className="py-2 text-end font-semibold">{t('dash.gross')}</th></tr></thead>
              <tbody>{chart.data.map((p) => <tr key={p.month} className="border-t border-line"><td className="py-1.5">{monthLabel(p.month)}</td><td className="num py-1.5 text-end">{formatMoney(p.sales)}</td><td className="num py-1.5 text-end">{formatMoney(p.profit)}</td></tr>)}</tbody></table></div>
          ) : (
            <div className="h-72 w-full" role="img" aria-label={t('dash.chartAria', { year })}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%">
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                  <YAxis tickFormatter={compact} tickLine={false} axisLine={false} width={56} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                  <Tooltip cursor={{ fill: 'var(--surface-2)' }} formatter={(v) => formatMoney(Number(v))} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, color: 'var(--text)', fontSize: 13 }} labelStyle={{ fontWeight: 700 }} />
                  <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 13, color: 'var(--text)' }} />
                  <Bar dataKey="sales" name={t('dash.sales')} fill="var(--chart-1)" radius={[4, 4, 0, 0]} stroke="var(--surface)" strokeWidth={2} />
                  <Bar dataKey="profit" name={t('dash.gross')} fill="var(--chart-2)" radius={[4, 4, 0, 0]} stroke="var(--surface)" strokeWidth={2} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <div className="space-y-5">
          <section className="card p-4" aria-labelledby="low-h">
            <div className="mb-2 flex items-center justify-between"><h2 id="low-h" className="flex items-center gap-2 text-base font-bold"><AlertTriangle className="size-4 text-warn" />{t('dash.lowStock')}</h2><Link to="/products" className="text-xs font-semibold text-accent-ink hover:underline">{t('common.viewAll')}</Link></div>
            {low.data?.length === 0 && <EmptyState icon={<Package className="size-5" />} title={t('dash.stockOk')} />}
            <ul className="divide-y divide-line">{low.data?.map((p) => <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span className="truncate font-medium">{p.name}</span><Badge tone="warn" className="num shrink-0">{formatQty(p.quantity)} / {formatQty(p.minQtyAlert)}</Badge></li>)}</ul>
          </section>
          {can('documents') && (
            <section className="card p-4" aria-labelledby="rec-h">
              <div className="mb-2 flex items-center justify-between"><h2 id="rec-h" className="text-base font-bold">{t('dash.recent')}</h2><Link to="/documents" className="text-xs font-semibold text-accent-ink hover:underline">{t('common.viewAll')}</Link></div>
              <ul className="divide-y divide-line">{recent.data?.map((d) => <li key={d.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span className="min-w-0"><span className="num block font-semibold">{d.number}</span><span className="block truncate text-xs text-muted">{d.clientName ?? t('pos.walkIn')} · {formatDate(d.documentDate)}</span></span><span className="num font-bold">{formatMoney(d.total)}</span></li>)}</ul>
            </section>
          )}
        </div>
      </div>
    </>
  )
}

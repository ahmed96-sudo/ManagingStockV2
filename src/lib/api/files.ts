import { API, USE_MOCK, api } from './index'
import type { Doc } from '@/lib/types'
import { formatDate, formatDateTime } from '@/lib/dates'
import { formatMoney, formatQty } from '@/lib/money'
import { t } from '@/lib/i18n'

/** Product images and the logo are stored as data URLs in mock mode and as protected files on the real API. */
/** The backend refuses larger uploads (and answers 500), so check before sending. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const isInline = (p: string) => p.startsWith('data:')
export const fileUrl = (name: string) => `${API}/files/${encodeURIComponent(name)}`

const esc = (s: string | null | undefined) => (s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Real API: server PDF in a new tab. Mock: a printable HTML view of the same document. */
export async function openPdf(doc: Pick<Doc, 'id'>): Promise<void> {
  if (!USE_MOCK) { window.open(`${API}/documents/${doc.id}/pdf`, '_blank', 'noopener'); return }
  const d = await api<Doc>(`/documents/${doc.id}`)
  const co = await api<{ companyName: string; address: string; phoneNumber: string } | null>('/company')
  const rows = d.lines.map((l) => `<tr><td>${esc(l.description)}</td><td class="n">${formatQty(l.quantity)}</td><td class="n">${formatMoney(l.unitPrice)}</td><td class="n">${l.discountPercent}%</td><td class="n">${l.tvaRate}%</td><td class="n">${formatMoney(l.lineTotal)}</td></tr>`).join('')
  const html = `<!doctype html><meta charset="utf-8"><title>${esc(d.number)}</title>
<style>body{font:14px system-ui,sans-serif;margin:40px;color:#1b2431}h1{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:24px 0}th,td{padding:8px;border-bottom:1px solid #dde2eb;text-align:start}.n{text-align:end;font-variant-numeric:tabular-nums}.t{margin-inline-start:auto;width:260px}.t div{display:flex;justify-content:space-between;padding:3px 0}.b{font-weight:700;font-size:16px;border-top:2px solid #43546d;margin-top:6px;padding-top:8px}.m{color:#566376}</style>
<h1>${esc(co?.companyName)}</h1><div class="m">${esc(co?.address)} · ${esc(co?.phoneNumber)}</div>
<h2>${esc(d.number)}</h2><div class="m">${formatDate(d.documentDate)} · ${esc(d.client?.name ?? t('pos.walkIn'))}${d.client?.ice ? ` · ${esc(d.client.ice)}` : ''}</div>
<table><thead><tr><th>${t('doc.item')}</th><th class="n">${t('doc.qty')}</th><th class="n">${t('doc.price')}</th><th class="n">${t('doc.discount')}</th><th class="n">${t('doc.tax')}</th><th class="n">${t('doc.total')}</th></tr></thead><tbody>${rows}</tbody></table>
<div class="t"><div><span>${t('doc.subtotal')}</span><span>${formatMoney(d.subtotal)}</span></div><div><span>${t('doc.tax')}</span><span>${formatMoney(d.tvaTotal)}</span></div><div class="b"><span>${t('doc.total')}</span><span>${formatMoney(d.total)}</span></div></div>
<p class="m">${formatDateTime(d.createdAt)} · ${t('doc.mockPdfNote')}</p><script>window.onload=()=>window.print()</script>`
  const w = window.open('', '_blank')
  if (w) { w.document.write(html); w.document.close() }
}

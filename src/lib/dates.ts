import { locale } from './locale'

/** API timestamps look like "2026-10-06 14:51:10.522728+00". */
export const parseTs = (s: string): Date => new Date(s.replace(' ', 'T').replace(/\+00$/, 'Z'))
export const today = (): string => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const formatDate = (s: string | null | undefined): string => {
  if (!s) return '-'
  const d = s.length === 10 ? new Date(`${s}T00:00:00`) : parseTs(s)
  return isNaN(+d) ? s : new Intl.DateTimeFormat(locale.intl, { dateStyle: 'medium' }).format(d)
}
export const formatDateTime = (s: string): string => {
  const d = parseTs(s)
  return isNaN(+d) ? s : new Intl.DateTimeFormat(locale.intl, { dateStyle: 'medium', timeStyle: 'short' }).format(d)
}
export const monthLabel = (ym: string): string =>
  new Intl.DateTimeFormat(locale.intl, { month: 'short' }).format(new Date(`${ym}-01T00:00:00`))
/** Mock/server-side style timestamp for new rows. */
export const nowTs = (): string => new Date().toISOString().replace('T', ' ').replace('Z', '+00')

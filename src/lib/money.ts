import { locale } from './locale'

/** Exact decimal helpers on strings. No float math on money. */
const toBig = (v: number | string, scale: number): bigint => {
  const s = String(v).trim() || '0'
  const neg = s.startsWith('-')
  const [i = '0', f = ''] = s.replace(/^[-+]/, '').split('.')
  const frac = (f + '0'.repeat(scale)).slice(0, scale)
  const extra = f.length > scale && Number(f[scale]) >= 5 ? 1n : 0n // round half up
  const n = BigInt((i || '0') + frac) + extra
  return neg ? -n : n
}
const divRound = (n: bigint, d: bigint): bigint => {
  const neg = n < 0n
  const a = neg ? -n : n
  const q = (a * 2n + d) / (d * 2n)
  return neg ? -q : q
}
export const toCents = (v: number | string): bigint => toBig(v, 2)
export const fromCents = (c: bigint): string => {
  const neg = c < 0n
  const a = (neg ? -c : c).toString().padStart(3, '0')
  return `${neg ? '-' : ''}${a.slice(0, -2)}.${a.slice(-2)}`
}
export const addMoney = (...vals: (number | string)[]): string => fromCents(vals.reduce<bigint>((s, v) => s + toCents(v), 0n))
export const subMoney = (a: number | string, b: number | string): string => fromCents(toCents(a) - toCents(b))
export const cmpMoney = (a: number | string, b: number | string): number => {
  const d = toCents(a) - toCents(b)
  return d === 0n ? 0 : d > 0n ? 1 : -1
}
/** Quantity maths on strings, exact to 3 decimals, never below 0. Avoids float noise such as 0.118 + 1 = 1.1179999999999999. */
const toMilli = (v: number | string): bigint => { const n = Number(v); return toBig(Number.isFinite(n) ? n.toFixed(3) : '0', 3) }
export const addQty = (a: number | string, b: number | string): string => {
  const n = toMilli(a) + toMilli(b)
  if (n <= 0n) return '0'
  const s = n.toString().padStart(4, '0')
  const frac = s.slice(-3).replace(/0+$/, '')
  return frac ? `${s.slice(0, -3)}.${frac}` : s.slice(0, -3)
}
export const isPositive = (v: number | string): boolean => toCents(v) > 0n

export interface LineInput { quantity: number | string; unitPrice: number | string; discountPercent?: number | string; tvaRate?: number | string }
export interface LineTotals { lineSubtotal: string; discount: string; tvaAmount: string; lineTotal: string }

/** Mirrors the server: subtotal = qty x price x (1 - disc/100), tva = subtotal x rate/100, each rounded to cents. */
export function lineTotals(l: LineInput): LineTotals {
  const qty = toBig(l.quantity, 3) // thousandths
  const price = toCents(l.unitPrice) // cents
  const disc = toBig(l.discountPercent ?? 0, 2) // hundredths of a percent
  const rate = toBig(l.tvaRate ?? 0, 2)
  const gross = divRound(qty * price, 1000n)
  const sub = divRound(qty * price * (10000n - disc), 1000n * 10000n)
  const tva = divRound(sub * rate, 10000n)
  return { lineSubtotal: fromCents(sub), discount: fromCents(gross - sub), tvaAmount: fromCents(tva), lineTotal: fromCents(sub + tva) }
}

export function docTotals(lines: LineInput[]) {
  let sub = 0n, disc = 0n, tva = 0n
  for (const l of lines) {
    const t = lineTotals(l)
    sub += toCents(t.lineSubtotal); disc += toCents(t.discount); tva += toCents(t.tvaAmount)
  }
  return { subtotal: fromCents(sub), discountTotal: fromCents(disc), tvaTotal: fromCents(tva), total: fromCents(sub + tva) }
}

const fmtCache = new Map<string, Intl.NumberFormat>()
export function formatMoney(v: number | string | null | undefined, opts?: { intl?: string; currency?: string }): string {
  const intl = opts?.intl ?? locale.intl
  const currency = opts?.currency ?? locale.currency
  const key = intl + currency
  let f = fmtCache.get(key)
  if (!f) { f = new Intl.NumberFormat(intl, { style: 'currency', currency }); fmtCache.set(key, f) }
  return f.format(Number(v ?? 0)) // display only; the string value stays authoritative
}
export function formatQty(v: number | string | null | undefined): string {
  return new Intl.NumberFormat(locale.intl, { maximumFractionDigits: 3 }).format(Number(v ?? 0))
}

import { ApiError } from '@/lib/types'
import type { Me } from '@/lib/types'
import { API_ORIGIN, USE_MOCK } from '@/config'
import { t } from '@/lib/i18n'
import type { Key } from '@/lib/i18n'

export { USE_MOCK }
export const API = `${API_ORIGIN}/api`

let csrf: string | null = null
export const setCsrf = (token: string | null) => { csrf = token }

let onUnauthorized: (() => void) | null = null
export const setUnauthorizedHandler = (fn: (() => void) | null) => { onUnauthorized = fn }

/** Called when the server refuses an action for the signed-in user's role, so the app can re-read the user (role may have changed). */
let onForbidden: (() => void) | null = null
export const setForbiddenHandler = (fn: (() => void) | null) => { onForbidden = fn }

type Query = Record<string, string | number | boolean | null | undefined>
interface Opts { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; form?: FormData; query?: Query; silent401?: boolean }

const cleanQuery = (q?: Query): Record<string, string> =>
  Object.fromEntries(Object.entries(q ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, String(v)]))

/** Turns raw statuses into messages a shop owner can act on. 400/404/409 keep the server's own wording. */
function friendly(status: number, serverMessage: string): string {
  if (status === 403 && !/csrf|origin/i.test(serverMessage)) return t('error.forbidden')
  if (status === 429) return t('error.tooMany')
  if (status >= 500) return t('error.server')
  return serverMessage
}

const FIELD_LABELS: Record<string, Key> = {
  quantity: 'doc.qty', discountPercent: 'doc.discount', tvaRate: 'doc.tax', amount: 'credits.amount', total: 'doc.total',
  documentDate: 'doc.date', invoiceDate: 'doc.date', expenseDate: 'doc.date', defaultTvaRate: 'settings.defaultTax',
  purchasePrice: 'products.purchasePrice', sellingPrice: 'products.sellingPrice', quotePrice: 'products.quotePrice',
  minQtyAlert: 'products.minAlert',
}

/** "Validation failed" alone does not say what to fix: name the first field (and line number) that the server refused. */
function describeIssues(issues: NonNullable<ApiError['issues']>): string {
  const [first] = issues
  if (!first) return t('common.error')
  const field = [...first.path].reverse().find((p) => typeof p === 'string') as string | undefined
  const line = first.path.find((p) => typeof p === 'number') as number | undefined
  const label = field ? (FIELD_LABELS[field] ? t(FIELD_LABELS[field]) : field) : ''
  const where = [line !== undefined ? `#${line + 1}` : '', label].filter(Boolean).join(' ')
  const more = issues.length > 1 ? ` (+${issues.length - 1})` : ''
  return `${where ? `${where}: ` : ''}${first.message}${more}`
}

/**
 * The backend validates optional fields with zod, where "absent" is valid but "" or null may not be.
 * Forms send "" / null for blanks, so drop them (recursively) before sending. 0 and false are kept.
 * Limit: a PATCH cannot clear a field back to empty this way (the backend contract has no "clear" value).
 */
export function prune(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(prune)
  if (v && typeof v === 'object' && !(v instanceof FormData)) {
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '' && x !== null && x !== undefined).map(([k, x]) => [k, prune(x)]))
  }
  return v
}

async function realRequest<T>(path: string, { method = 'GET', body, form, query }: Opts): Promise<T> {
  const qs = new URLSearchParams(cleanQuery(query)).toString()
  const send = async (): Promise<Response> => {
    const headers: Record<string, string> = {}
    if (method !== 'GET' && csrf) headers['X-CSRF-Token'] = csrf
    if (body !== undefined) headers['Content-Type'] = 'application/json' // never set it for FormData: the browser adds the boundary
    try {
      return await fetch(`${API}${path}${qs ? `?${qs}` : ''}`, { method, credentials: 'include', headers, body: form ?? (body !== undefined ? JSON.stringify(prune(body)) : undefined) })
    } catch {
      throw new ApiError(0, t('error.network'))
    }
  }
  let res = await send()
  let data = res.status === 204 ? null : await res.json().catch(() => null)
  // A stale CSRF token (e.g. the session was regenerated) is rejected before anything runs, so one retry with a fresh token is safe.
  if (res.status === 403 && method !== 'GET' && /csrf/i.test(data?.error ?? '')) {
    await initCsrf()
    res = await send()
    data = res.status === 204 ? null : await res.json().catch(() => null)
  }
  if (res.status === 204) return null as T
  if (!res.ok) {
    const issues = res.status === 400 && Array.isArray(data?.issues) && data.issues.length ? (data.issues as ApiError['issues']) : undefined
    throw new ApiError(res.status, issues ? describeIssues(issues!) : friendly(res.status, data?.error ?? res.statusText), data?.issues)
  }
  return data as T
}

/** The one place every request goes through: demo mode uses the mock API, real mode uses fetch with cookies + CSRF. */
export async function api<T = unknown>(path: string, opts: Opts = {}): Promise<T> {
  try {
    // The literal env check lets the bundler drop the whole mock API from real-mode builds.
    if (import.meta.env.VITE_USE_MOCK !== 'false') {
      const { mockRequest } = await import('./mock/handlers')
      return (await mockRequest(opts.method ?? 'GET', path, { body: opts.body, form: opts.form, query: cleanQuery(opts.query) })) as T
    }
    return await realRequest<T>(path, opts)
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && !opts.silent401) onUnauthorized?.()
    if (e instanceof ApiError && e.status === 403 && e.message === t('error.forbidden')) onForbidden?.() // not the CSRF/origin 403s
    throw e
  }
}

export async function initCsrf(): Promise<void> {
  const r = await api<{ csrfToken: string }>('/auth/csrf', { silent401: true })
  csrf = r.csrfToken
}
export async function fetchMe(): Promise<Me | null> {
  try {
    const me = await api<Me>('/auth/me', { silent401: true })
    csrf = me.csrfToken
    return me
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null
    throw e
  }
}
export { ApiError }

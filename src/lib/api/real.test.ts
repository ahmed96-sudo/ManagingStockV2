import { afterEach, beforeEach, vi } from 'vitest'

type Reply = { status?: number; json?: unknown } | Error
let replies: Reply[] = []
let calls: { url: string; init: RequestInit }[] = []

const res = (r: { status?: number; json?: unknown }) => {
  const status = r.status ?? 200
  return { status, ok: status >= 200 && status < 300, statusText: 'x', json: async () => { if (r.json === undefined) throw new Error('no body'); return r.json } } as Response
}

// Load the api module in REAL mode (VITE_USE_MOCK=false) with a scripted fetch.
async function load() {
  vi.resetModules()
  vi.stubEnv('VITE_USE_MOCK', 'false')
  vi.stubEnv('VITE_API_URL', 'http://api.test')
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    const r = replies.shift()
    if (!r) throw new Error(`unexpected fetch ${url}`)
    if (r instanceof Error) throw r
    return res(r)
  }))
  return import('./index')
}
const hdr = (i: number, k: string) => (calls[i].init.headers as Record<string, string>)[k]

beforeEach(() => { replies = []; calls = [] })
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

describe('real mode (stubbed fetch, no backend)', () => {
  it('uses fetch with cookies, never the mock API', async () => {
    const { api, USE_MOCK } = await load()
    expect(USE_MOCK).toBe(false)
    replies = [{ json: [{ id: 1 }] }]
    expect(await api('/clients', { query: { q: 'ann', groupId: '', lowStock: undefined } })).toEqual([{ id: 1 }])
    expect(calls[0].url).toBe('http://api.test/api/clients?q=ann')
    expect(calls[0].init.credentials).toBe('include')
    expect(hdr(0, 'X-CSRF-Token')).toBeUndefined()
  })

  it('sends the CSRF token on every mutating method, and none on GET', async () => {
    const { api, setCsrf } = await load()
    setCsrf('tok-1')
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'] as const) { replies.push({ json: {} }); await api('/x', { method, body: { a: 1 } }) }
    replies.push({ json: {} }); await api('/x')
    calls.slice(0, 4).forEach((_, i) => { expect(hdr(i, 'X-CSRF-Token')).toBe('tok-1'); expect(hdr(i, 'Content-Type')).toBe('application/json') })
    expect(hdr(4, 'X-CSRF-Token')).toBeUndefined()
    expect(calls[0].init.body).toBe('{"a":1}')
  })

  it('replaces the CSRF token after login and after /auth/me', async () => {
    const { api, setCsrf, fetchMe, initCsrf } = await load()
    replies = [{ json: { csrfToken: 'a' } }]; await initCsrf()
    replies = [{ json: { id: 1, csrfToken: 'b' } }]; await api('/auth/login', { method: 'POST', body: {} }).then((m) => setCsrf((m as { csrfToken: string }).csrfToken))
    expect(hdr(1, 'X-CSRF-Token')).toBe('a') // login itself carries the pre-login token
    replies = [{ json: {} }]; await api('/x', { method: 'POST' })
    expect(hdr(2, 'X-CSRF-Token')).toBe('b')
    replies = [{ json: { id: 1, csrfToken: 'c' } }]; await fetchMe()
    replies = [{ json: {} }]; await api('/x', { method: 'POST' })
    expect(hdr(4, 'X-CSRF-Token')).toBe('c')
  })

  it('uploads FormData without forcing a content type', async () => {
    const { api, setCsrf } = await load()
    setCsrf('t'); replies = [{ json: {} }]
    const form = new FormData(); form.append('image', new Blob(['x']), 'a.png')
    await api('/company/logo', { method: 'POST', form })
    expect(calls[0].init.body).toBe(form)
    expect(hdr(0, 'Content-Type')).toBeUndefined()
  })

  it('drops blank optional fields from JSON bodies but keeps zeros and false', async () => {
    const { api, setCsrf } = await load(); setCsrf('t'); replies = [{ json: {} }]
    await api('/documents', { method: 'POST', body: { type: 'invoice', clientId: null, note: '', lines: [{ productId: 1, quantity: '2', discountPercent: 0 }], payments: [{ method: 'cheque', amount: '5', chequeNumber: 'CH1', bank: '' }], flag: false } })
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ type: 'invoice', lines: [{ productId: 1, quantity: '2', discountPercent: 0 }], payments: [{ method: 'cheque', amount: '5', chequeNumber: 'CH1' }], flag: false })
  })

  it('returns null for 204', async () => {
    const { api, setCsrf } = await load(); setCsrf('t'); replies = [{ status: 204 }]
    expect(await api('/products/1', { method: 'DELETE' })).toBeNull()
  })

  it('maps validation issues (naming the field) and keeps 404/409 messages verbatim', async () => {
    const { api, ApiError } = await load()
    replies = [{ status: 400, json: { error: 'Validation failed', issues: [{ path: ['name'], message: 'Required' }] } }]
    await expect(api('/clients', { method: 'POST', body: {} })).rejects.toMatchObject({ status: 400, message: 'name: Required', issues: [{ path: ['name'], message: 'Required' }] }) // names the field; issues kept for per-field display
    replies = [{ status: 409, json: { error: 'Insufficient stock for "Hammer" (available 3)' } }]
    await expect(api('/documents', { method: 'POST', body: {} })).rejects.toThrow('Insufficient stock for "Hammer" (available 3)')
    replies = [{ status: 404, json: { error: 'Not found' } }]
    await expect(api('/products/9')).rejects.toBeInstanceOf(ApiError)
  })

  it('401 triggers the unauthorized handler unless silenced (login / session restore)', async () => {
    const { api, setUnauthorizedHandler, fetchMe } = await load()
    const h = vi.fn(); setUnauthorizedHandler(h)
    replies = [{ status: 401, json: { error: 'Invalid email or password' } }]
    await expect(api('/auth/login', { method: 'POST', body: {}, silent401: true })).rejects.toThrow('Invalid email or password')
    expect(h).not.toHaveBeenCalled()
    replies = [{ status: 401, json: { error: 'Not logged in' } }]
    expect(await fetchMe()).toBeNull(); expect(h).not.toHaveBeenCalled()
    replies = [{ status: 401, json: { error: 'Not logged in' } }]
    await expect(api('/products')).rejects.toMatchObject({ status: 401 }); expect(h).toHaveBeenCalledTimes(1)
  })

  it('shows friendly messages for 403, 429, 5xx and a down server', async () => {
    const { api } = await load()
    replies = [{ status: 403, json: { error: 'Forbidden' } }]
    await expect(api('/ledger')).rejects.toThrow('You are not allowed to do that.')
    replies = [{ status: 429, json: { error: 'Too many requests' } }]
    await expect(api('/auth/login', { method: 'POST', silent401: true })).rejects.toThrow(/Too many attempts/)
    replies = [{ status: 500, json: { error: 'boom' } }]
    await expect(api('/products')).rejects.toThrow(/server had a problem/)
    replies = [new TypeError('Failed to fetch')]
    await expect(api('/products')).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/Cannot reach the server/) })
  })

  it('refreshes a stale CSRF token once and retries the request', async () => {
    const { api, setCsrf } = await load()
    setCsrf('old')
    replies = [{ status: 403, json: { error: 'Invalid CSRF token' } }, { json: { csrfToken: 'fresh' } }, { json: { ok: true } }]
    expect(await api('/documents', { method: 'POST', body: { type: 'invoice' } })).toEqual({ ok: true })
    expect(calls.map((c) => c.url.replace('http://api.test/api', ''))).toEqual(['/documents', '/auth/csrf', '/documents'])
    expect(hdr(2, 'X-CSRF-Token')).toBe('fresh')
    // a second CSRF failure is not retried again
    replies = [{ status: 403, json: { error: 'Invalid CSRF token' } }, { json: { csrfToken: 'f2' } }, { status: 403, json: { error: 'Invalid CSRF token' } }]
    await expect(api('/x', { method: 'POST' })).rejects.toThrow(/CSRF/)
  })

  it('names the field and line that the server refused instead of just "Validation failed"', async () => {
    const { api } = await load()
    replies = [{ status: 400, json: { error: 'Validation failed', issues: [{ path: ['lines', 1, 'tvaRate'], message: 'must be a non-negative number with at most 3 digits and 2 decimals' }, { path: ['note'], message: 'x' }] } }]
    await expect(api('/documents', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 400,
      message: '#2 Tax: must be a non-negative number with at most 3 digits and 2 decimals (+1)',
      issues: expect.any(Array),
    })
    replies = [{ status: 400, json: { error: 'Invalid JSON' } }]
    await expect(api('/documents', { method: 'POST', body: {} })).rejects.toThrow('Invalid JSON') // no issues: server wording kept
  })

  it('asks the app to re-read the user on a role 403, but not on CSRF 403s or other statuses', async () => {
    const { api, setForbiddenHandler, setCsrf } = await load()
    const h = vi.fn(); setForbiddenHandler(h); setCsrf('t')
    replies = [{ status: 403, json: { error: 'Forbidden' } }]
    await expect(api('/ledger')).rejects.toThrow('You are not allowed to do that.')
    expect(h).toHaveBeenCalledTimes(1)
    replies = [{ status: 403, json: { error: 'Origin not allowed' } }]
    await expect(api('/x', { method: 'POST' })).rejects.toThrow(/Origin/)
    replies = [{ status: 409, json: { error: 'nope' } }]
    await expect(api('/x')).rejects.toThrow('nope')
    expect(h).toHaveBeenCalledTimes(1)
  })
})

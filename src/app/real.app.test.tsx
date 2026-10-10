import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, vi } from 'vitest'

type Handler = (url: string, init: RequestInit) => { status?: number; json?: unknown } | Error
const calls: { path: string; method: string; body: unknown; csrf?: string }[] = []

async function renderReal(path: string, handler: Handler) {
  vi.resetModules()
  vi.stubEnv('VITE_USE_MOCK', 'false')
  vi.stubEnv('VITE_API_URL', 'http://api.test')
  calls.length = 0
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    const path = url.replace('http://api.test/api', '')
    calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body as string) : undefined, csrf: (init.headers as Record<string, string>)['X-CSRF-Token'] })
    const r = handler(path, init)
    if (r instanceof Error) throw r
    const status = r.status ?? 200
    return { status, ok: status < 300, statusText: 'x', json: async () => r.json } as Response
  }))
  const [{ default: App }, { AuthProvider }, { ToastProvider }] = await Promise.all([import('./App'), import('./auth'), import('@/components/ui/Toast')])
  return render(<MemoryRouter initialEntries={[path]}><ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider></MemoryRouter>)
}
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

describe('real mode screens', () => {
  it('shows a server-down notice with retry, and no demo panel', async () => {
    await renderReal('/login', () => new TypeError('Failed to fetch'))
    expect(await screen.findByText(/Cannot reach the server/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.queryByText('Demo mode')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cashier' })).not.toBeInTheDocument()
  })

  it('first-admin setup registers an admin with the CSRF token, then signs in', async () => {
    const user = { id: 1, name: 'Ada', email: 'ada@x.com', role: 'admin', isActive: true }
    await renderReal('/setup', (path) => {
      if (path === '/auth/csrf') return { json: { csrfToken: 'pre' } }
      if (path === '/auth/me') return { status: 401, json: { error: 'Not logged in' } }
      if (path === '/auth/register') return { status: 201, json: user }
      if (path === '/auth/login') return { json: { ...user, csrfToken: 'post' } }
      if (path.startsWith('/dashboard') || path.startsWith('/notifications') || path.startsWith('/products') || path.startsWith('/documents') || path.startsWith('/credits')) return { json: path.includes('summary') ? { totalSales: '0', unitsSold: '0', grossProfit: '0', expenses: '0', netProfit: '0' } : [] }
      return { json: [] }
    })
    const u = userEvent.setup()
    await u.type(await screen.findByLabelText('Full name'), 'Ada')
    await u.type(screen.getByLabelText('Email'), 'ada@x.com')
    await u.type(screen.getByLabelText('Password'), 'password123')
    await u.type(screen.getByLabelText('Confirm password'), 'password123')
    await u.click(screen.getByRole('button', { name: 'Create admin and sign in' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/auth/login')).toBe(true))
    const reg = calls.find((c) => c.path === '/auth/register')!
    expect(reg.method).toBe('POST'); expect(reg.csrf).toBe('pre')
    expect(reg.body).toEqual({ name: 'Ada', email: 'ada@x.com', password: 'password123', role: 'admin' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  it('does not offer setup or demo roles on the login page when disabled/real', async () => {
    await renderReal('/login', (path) => (path === '/auth/csrf' ? { json: { csrfToken: 't' } } : { status: 401, json: { error: 'Not logged in' } }))
    expect(await screen.findByRole('link', { name: 'Create the first admin' })).toHaveAttribute('href', '/setup')
    expect(screen.queryByText('Demo mode')).not.toBeInTheDocument()
  })

  it('shows the backend message for a wrong password', async () => {
    await renderReal('/login', (path) => path === '/auth/csrf' ? { json: { csrfToken: 't' } } : path === '/auth/login' ? { status: 401, json: { error: 'Invalid email or password' } } : { status: 401, json: { error: 'Not logged in' } })
    const u = userEvent.setup()
    await u.type(await screen.findByLabelText('Email'), 'a@b.com')
    await u.type(screen.getByLabelText('Password'), 'nope')
    await u.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument()
  })
})

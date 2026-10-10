import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '@/app/App'
import { AuthProvider } from '@/app/auth'
import { ToastProvider } from '@/components/ui/Toast'
import { resetDemoData } from '@/lib/api/mock/seed'
import { setCsrf } from '@/lib/api'

/** Fresh seeded mock DB, optionally already signed in as `email`. */
export function renderApp(path = '/', email?: string) {
  resetDemoData()
  setCsrf(null)
  if (email) {
    // mirror what the mock login stores
    const id = ['admin', 'manager', 'finance', 'stock', 'cashier'].findIndex((r) => email.startsWith(r)) + 1
    localStorage.setItem('ms_mock_session_v1', String(id))
  }
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider>
    </MemoryRouter>,
  )
}

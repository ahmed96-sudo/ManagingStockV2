import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { api, fetchMe, initCsrf, setCsrf, setForbiddenHandler, setUnauthorizedHandler } from '@/lib/api'
import { ApiError } from '@/lib/types'
import type { Me, Role, User } from '@/lib/types'
import { can } from '@/lib/permissions'
import type { Area } from '@/lib/permissions'

interface AuthApi {
  /** undefined while the session is being restored */
  user: User | null | undefined
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  can: (area: Area) => boolean
  role: Role | undefined
  /** The backend could not be reached while restoring the session. */
  serverDown: boolean
  /** The session ended while the app was in use (401). */
  sessionExpired: boolean
  retry: () => void
}
const Ctx = createContext<AuthApi | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [serverDown, setServerDown] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const refreshing = useRef(false)

  useEffect(() => {
    let live = true
    setUnauthorizedHandler(() => { setSessionExpired(true); setUser(null) })
    // The server refused an action: the role or active flag may have changed since login, so re-read the user once.
    setForbiddenHandler(() => {
      if (refreshing.current) return
      refreshing.current = true
      void fetchMe()
        .then((me) => {
          if (!live) return
          if (!me) { setSessionExpired(true); setUser(null); return }
          const u = strip(me)
          setUser((p) => (p && p.id === u.id && p.role === u.role && p.isActive === u.isActive && p.name === u.name ? p : u))
        })
        .catch(() => { /* keep the current user; the next request will tell */ })
        .finally(() => { refreshing.current = false })
    })
    ;(async () => {
      try {
        await initCsrf()
        const me = await fetchMe()
        if (live) { setServerDown(false); setUser(me ? strip(me) : null) }
      } catch (e) {
        // Network failures and 5xx mean the backend is down; anything else just means "not signed in".
        if (live) { setServerDown(e instanceof ApiError && (e.status === 0 || e.status >= 500)); setUser(null) }
      }
    })()
    return () => { live = false; setUnauthorizedHandler(null); setForbiddenHandler(null) }
  }, [attempt])
  const retry = useCallback(() => { setUser(undefined); setAttempt((n) => n + 1) }, [])

  const login = useCallback(async (email: string, password: string) => {
    const me = await api<Me>('/auth/login', { method: 'POST', body: { email, password }, silent401: true })
    setCsrf(me.csrfToken) // the session is regenerated on login, so the token changes
    const u = strip(me)
    setServerDown(false); setSessionExpired(false)
    setUser(u)
    return u
  }, [])
  const logout = useCallback(async () => {
    try { await api('/auth/logout', { method: 'POST', silent401: true }) } catch { /* already logged out */ }
    setSessionExpired(false)
    setUser(null)
    try { await initCsrf() } catch { /* the next login will fetch a token again */ }
  }, [])

  const value = useMemo<AuthApi>(() => ({ user, login, logout, role: user?.role, can: (a) => can(user?.role, a), serverDown, sessionExpired, retry }), [user, login, logout, serverDown, sessionExpired, retry])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

const strip = ({ csrfToken: _c, ...u }: Me): User => { void _c; return u }

export function useAuth(): AuthApi {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth outside AuthProvider')
  return c
}

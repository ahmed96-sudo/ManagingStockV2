/**
 * Project switches. Everything here is safe to edit.
 *
 * VITE_USE_MOCK (in .env.local / .env):
 *   true  (default) -> DEMO MODE: runs on the in-browser mock API with sample data and demo users on the login page.
 *   false           -> REAL MODE: every request goes to the backend at VITE_API_URL.
 *   Vite bakes this in when the app starts/builds, so restart `npm run dev` (or rebuild) after changing it.
 */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

/** Backend origin without a trailing slash, e.g. http://localhost:3000 (real mode only). */
export const API_ORIGIN: string = (import.meta.env.VITE_API_URL as string | undefined) ?? ''

/**
 * "Demo mode" pill in the top bar and on the login page (demo mode only).
 * TO REMOVE IT: set this to false. (To delete it for good, also delete components/layout/DemoBadge.tsx
 * and its two usages in components/layout/AppShell.tsx and features/auth/LoginPage.tsx.)
 */
export const SHOW_DEMO_BADGE = true

/**
 * First-run "Create the first admin" page at /setup (real mode only). It calls POST /auth/register with role "admin".
 * TO REMOVE IT after you have registered your first admin: set this to false. That removes the login-page link and the route.
 * (To delete it for good: remove features/auth/SetupPage.tsx, its <Route path="setup"> in app/App.tsx and the link in
 * features/auth/LoginPage.tsx. Also lock down registration on the backend as the handoff describes.)
 */
export const ENABLE_FIRST_ADMIN_SETUP = true

# 02. Entry point and app wiring (`src/main.tsx`, `src/config.ts`, `src/app/*`)

This is how the app boots, who is signed in, which pages exist and who may open them.

## `src/main.tsx`: the start of everything
1. Calls `applyLocaleToDocument()` (sets `<html lang dir>` from `lib/locale.ts`) and `applyTheme(getTheme())` (re-applies the saved light/dark choice before the first paint, so there is no flash).
2. Mounts React into `#root` inside four wrappers, outermost first:
   - `StrictMode`: development-only double-checks that surface bugs.
   - `BrowserRouter`: gives the app URL-based navigation.
   - `ToastProvider`: makes `useToast()` available (the small pop-up messages).
   - `AuthProvider`: holds the signed-in user (`useAuth()`).
3. Renders `<App />` (the route table) and imports `styles/index.css`, which is how Tailwind and the design tokens get into the page.

The order matters: `AuthProvider` is inside `ToastProvider` and the router because it navigates/toasts; tests copy this exact nesting in `src/test/render.tsx`.

## `src/config.ts`: the switches
The only file you normally edit to change behaviour:
- `USE_MOCK`: `import.meta.env.VITE_USE_MOCK !== 'false'`. Anything except the literal string `false` means demo mode (a safe default: forgetting the variable gives the demo, not a broken app).
- `API_ORIGIN`: `VITE_API_URL`, the backend origin for real mode.
- `SHOW_DEMO_BADGE`: show/hide the "Demo mode" pill (demo mode only).
- `ENABLE_FIRST_ADMIN_SETUP`: show/hide the `/setup` page and its login link (real mode only).
Comments in the file say exactly what to delete if you want to remove those features for good.

## `src/app/App.tsx`: the route table
Declares every URL:
- Public: `/login`, and `/setup` (only when `ENABLE_FIRST_ADMIN_SETUP && !USE_MOCK`).
- Everything else is nested inside `<RequireAuth />`, which renders the app shell (sidebar, top bar) and the matching page through `<Outlet />`.
- Each page is wrapped in `<Gate area="...">` naming the permission needed (for example `pos` needs the `pos` area).
- Pages are `lazy()`-loaded: the browser downloads a screen's code only when you open it. This is also why the dashboard's chart library (large) does not slow the login page.
- `*` shows the 404 page; `/forbidden` shows the no-access page; `/index.html` redirects to `/`.

## `src/app/auth.tsx`: who is signed in
Exports `AuthProvider` and the `useAuth()` hook. The context value contains:

| Field | Meaning |
|---|---|
| `user` | `undefined` while the session is being restored, `null` when signed out, otherwise `{ id, name, email, role, isActive }` |
| `role`, `can(area)` | The role and a function that asks the permission table whether this role may use an area |
| `login(email, password)` | `POST /auth/login`, then stores the **new** CSRF token the server returns (the session is regenerated on login), then sets the user |
| `logout()` | `POST /auth/logout`, clears the user, fetches a fresh CSRF token for the next login |
| `serverDown` | True if restoring the session failed because the server could not be reached (network error or 5xx). The login page shows a retry notice |
| `sessionExpired` | True if any later request returned 401 (the session ended while using the app). The login page shows "Your session ended" |
| `retry()` | Re-runs the startup check (used by the "Try again" button) |

Startup flow (inside one `useEffect`): `initCsrf()` -> `fetchMe()` -> set the user or `null`. It also registers a global "on 401" handler with the API layer that sets `sessionExpired` and clears the user; `RequireAuth` then redirects to `/login` and remembers the page you were on. `live` flags prevent state updates after unmount. The `strip` helper removes `csrfToken` from the user object so the token is never kept in React state.

## `src/app/guards.tsx`: protection and error pages
- `RequireAuth`: shows a spinner while the session restores; redirects to `/login` (passing the current path in router state as `from`) if signed out; otherwise renders `AppShell`.
- `Gate`: if `can(area)` is false it either redirects (only for `/`, sending e.g. a cashier to `/pos` using `homeFor(role)`) or shows `Forbidden`. This is UI protection only; the server still checks every request.
- `Forbidden`: "You do not have access to this page".
- `NotFound`: the 404 page.

## `src/app/nav.ts`: the navigation list
One array, `NAV`, describing every menu entry: `path`, translated `label` key, `icon`, the permission `area` needed, and a `group` heading for the sidebar ("Sell", "Inventory", ...). The sidebar and the mobile bottom bar both filter this list with `can(area)`, so a role never sees a link it cannot open. To add a screen: add a route in `App.tsx`, a line here, translations in `locales/en.ts`, and (if it needs a new permission) a row in `lib/permissions.ts`.

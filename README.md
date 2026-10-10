# ManagingStock (frontend)

React 19 + TypeScript + Vite + Tailwind 4. A small ERP: sales/POS, documents, returns, products, clients, suppliers, credits, cash & bank ledgers, expenses, users and settings, with five roles (admin, manager, finance, stock, cashier).

```bash
npm install
npm run dev      # uses .env.local (copy it from .env.example)
npm test         # vitest
npm run build    # type-check + production build
npm run lint
```

## Two modes, one switch
Set `VITE_USE_MOCK` in `.env.local` (Vite reads it at start/build, so restart `npm run dev` or rebuild after changing it).

| | `VITE_USE_MOCK=true` (demo) | `VITE_USE_MOCK=false` (real) |
|---|---|---|
| Data | in-browser mock API with sample data (kept in localStorage) | your backend at `VITE_API_URL` |
| Login page | demo role buttons (password `password123`), "Reset demo data" | normal sign-in, plus the first-admin link |
| Top bar | "Demo mode" badge | none |
| In the bundle | mock API + seed data | **neither** (verified: the real build contains no mock code) |

Use demo mode to show the product to companies (e.g. deploy it to Vercel with `VITE_USE_MOCK=true` in the project's environment variables), and real mode for actual use.

### Using the real backend
1. Start the backend (see `FRONTEND_HANDOFF.md` §2) and set `VITE_USE_MOCK=false`, `VITE_API_URL=http://localhost:3000` in `.env.local`, then restart `npm run dev`.
2. The backend's `FRONTEND_URL` must equal this app's origin exactly (`http://localhost:5173`, no trailing slash), otherwise cookies, CORS and the CSRF origin check fail.
3. First run: open the login page and use **Create the first admin** (`/setup`). It calls `POST /auth/register` with role `admin` and signs you in.
4. Once your admin exists, remove the setup page and lock down registration (below). More users are created from **Users** while signed in as admin.
5. In production the API must be HTTPS (the session cookie is `SameSite=None; Secure`).

### Things you can switch off (`src/config.ts`)
- `ENABLE_FIRST_ADMIN_SETUP = false` removes the `/setup` route and the login link. To delete it for good: remove `features/auth/SetupPage.tsx`, its `<Route>` in `app/App.tsx` and the link in `features/auth/LoginPage.tsx`.
- `SHOW_DEMO_BADGE = false` hides the "Demo mode" pill. To delete it: remove `components/layout/DemoBadge.tsx` and its two usages (`AppShell.tsx`, `LoginPage.tsx`).

### What the real-mode API layer does (`src/lib/api/index.ts`)
Every request uses `credentials: 'include'` and sends `X-CSRF-Token` on POST/PUT/PATCH/DELETE; the token is replaced after login and refreshed once automatically if the server says it is stale. Blank optional fields (`""`/`null`) are dropped before sending (zod treats them as invalid). Errors are mapped to clear messages: server down, 401 (back to login, then back to the page you were on), 403, 429, 5xx; 400/404/409 show the server's own message and field errors appear next to inputs. These behaviours are covered by tests that stub `fetch`, so they run without a backend.

## Structure
`src/config.ts` switches · `src/app` routes, auth, guards · `src/features/*` one folder per screen · `src/components` ui kit + layout · `src/lib` api, money, dates, permissions, i18n · `src/locales` UI strings · `docs/legacy-notes.md` notes from the old JS app · `theThingsAskedForProject.txt` future wishlist.

## Future languages
All UI text goes through `t()` (`src/locales/en.ts`); language, direction and currency live in `src/lib/locale.ts`; layout uses logical (start/end) utilities so RTL mirrors correctly.

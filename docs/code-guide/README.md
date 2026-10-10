# Code guide: every file explained

This folder explains every file in the project so you can review the code in a sensible order. Each file gets: what it is for, how it works, what it connects to, and anything worth watching out for.

Generated and third-party folders (`node_modules/`, `dist/`) are not covered.

## Reading order (recommended)

| # | Document | Covers |
|---|---|---|
| 1 | [01-project-root.md](01-project-root.md) | Config files at the repo root: `package.json`, TypeScript, Vite, ESLint, env files, README, product notes |
| 2 | [02-entry-and-app.md](02-entry-and-app.md) | How the app starts: `main.tsx`, `config.ts`, routes, auth context, guards, the navigation list |
| 3 | [03-lib-core.md](03-lib-core.md) | Shared building blocks: types, money, dates, permissions, translations, hooks |
| 4 | [04-api-layer.md](04-api-layer.md) | The single door to the backend (`lib/api`) and the whole demo/mock backend |
| 5 | [05-ui-and-layout.md](05-ui-and-layout.md) | Styling tokens, the UI kit, and the app shell (sidebar, bottom bar, top bar) |
| 6 | [06-features-sales.md](06-features-sales.md) | Login, setup, dashboard, POS, documents, returns |
| 7 | [07-features-inventory-people.md](07-features-inventory-people.md) | Products, clients, suppliers |
| 8 | [08-features-finance-admin.md](08-features-finance-admin.md) | Credits, cash & bank, expenses, notifications, users, settings |
| 9 | [09-tests.md](09-tests.md) | What each test file protects |

## The big picture in five minutes

**Stack.** React 19 + TypeScript, built with Vite, styled with Tailwind CSS 4, routed with react-router. There is no state library: screens fetch what they need with a small hook (`useAsync`) and keep form state locally. Charts use Recharts, icons come from lucide-react.

**One door to the backend.** Every screen talks to the server through exactly one function, `api()` in `src/lib/api/index.ts`. Screens never call `fetch` themselves. That function decides, based on `VITE_USE_MOCK`, whether to:
- run the request against the in-browser **mock backend** (`src/lib/api/mock/*`) used for demos, or
- send a real `fetch` to your Express backend with cookies and the CSRF header.

Because both modes accept the same paths and return the same shapes (taken from `FRONTEND_HANDOFF.md`), screens do not know or care which one they are using.

**How a screen loads data.**
```
Page component  ->  useAsync(() => api('/products', { query }))  ->  api()  ->  mock handler  OR  fetch(real backend)
                                   ^ re-runs when the query/filters change; keeps old data while reloading
```

**How a screen changes data.**
```
Button click -> useAction().run(() => api('/clients', { method: 'POST', body }), 'Saved')
             -> shows a toast on success/error, maps 400 "issues" to field errors, then the page reloads its list
```

**Who is signed in.** `app/auth.tsx` keeps the current user in a React context. On startup it fetches a CSRF token and calls `/auth/me` to restore a session. `app/guards.tsx` redirects signed-out users to `/login` and blocks roles from pages they may not open, using the permission table in `lib/permissions.ts`. The same table builds the sidebar and bottom bar (`app/nav.ts` + `components/layout/AppShell.tsx`), so what you can see and what you can open always agree. The server remains the real authority.

**Money is never a float.** Amounts arrive from the API as strings. `lib/money.ts` does exact decimal arithmetic on them (cents as `BigInt`) and only converts to a number when formatting for display.

**Text and language.** No screen contains hard-coded English. They call `t('some.key')`; the words live in `src/locales/en.ts`. Language, text direction and currency live in `src/lib/locale.ts`. Styling uses start/end ("logical") classes instead of left/right so a right-to-left language mirrors correctly later.

**Two modes.** `VITE_USE_MOCK=true` is demo mode (sample data, demo users, "Demo mode" badge). `false` is real mode (your backend, plus an optional first-admin page). `src/config.ts` holds the switches, and real-mode builds contain none of the mock code.

## Folder map

```
.
├── index.html, package.json, tsconfig*.json, vite.config.ts, eslint.config.js, .env.example, vercel.json
├── PRODUCT.md, README.md, FRONTEND_HANDOFF.md, theThingsAskedForProject.txt
├── docs/                      legacy notes + this guide
├── public/favicon.ico
└── src/
    ├── main.tsx               starts React
    ├── config.ts              the switches (demo/real, badge, first-admin page)
    ├── app/                   routes, auth context, guards, nav list (+ app-level tests)
    ├── components/
    │   ├── ui/                buttons, inputs, modal, toast, table, images
    │   └── layout/            app shell, demo badge
    ├── features/              one folder per screen
    ├── lib/                   types, money, dates, permissions, i18n, hooks, api (+ mock backend)
    ├── locales/en.ts          all UI text
    ├── styles/index.css       colours, fonts, shared component classes
    └── test/                  test setup and a helper that renders the whole app
```

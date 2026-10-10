# 01. Project root files

These are the files at the top of the repository. None of them contain app logic; they configure tools or document the project.

## `package.json`
Declares the project (`managing-stock`, version `2.0.0`, `"type": "module"` so files use `import`/`export`) and its scripts:

| Script | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server (default `http://localhost:5173`) with hot reload |
| `npm run build` | Type-checks everything with `tsc -b`, then makes the production bundle with `vite build` into `dist/` |
| `npm run lint` | Runs ESLint over the project |
| `npm test` | Runs all tests once with Vitest |
| `npm run preview` | Serves the built `dist/` locally to check the production build |

Runtime dependencies (shipped to users): `react`, `react-dom` (UI), `react-router` (pages and navigation), `recharts` (the dashboard chart), `lucide-react` (icons).
Dev-only dependencies: `vite` + `@vitejs/plugin-react` (build tool), `tailwindcss` + `@tailwindcss/vite` (styling), `typescript` and `@types/*` (type checking), `eslint` + `typescript-eslint` + `eslint-plugin-react-hooks` + `@eslint/js` + `globals` (code checks), `vitest` + `jsdom` + `@testing-library/*` (tests).
Note: TypeScript is `6.0.x`, not 7, because `typescript-eslint` does not yet support 7.

## `package-lock.json`
Auto-generated exact versions of every installed package (and their dependencies). Commit it; do not edit it by hand.

## `tsconfig.json`
A tiny "solution" file. It just points at `tsconfig.app.json`, so `tsc -b` knows what to build.

## `tsconfig.app.json`
The real TypeScript settings:
- `strict: true` plus `noUnusedLocals` / `noUnusedParameters` / `noFallthroughCasesInSwitch`: unused variables are build errors.
- `verbatimModuleSyntax`: type-only imports must be written `import type { ... }`, which keeps the bundle clean.
- `jsx: react-jsx`: no need to import React in each file.
- `paths: { "@/*": ["./src/*"] }`: the `@/` import shortcut (`@/lib/money` means `src/lib/money`). `vite.config.ts` has the matching alias so the bundler resolves it too.
- `types`: includes `vite/client` (so `import.meta.env` is typed), `vitest/globals` (so tests can use `describe`/`it`/`expect` without importing) and jest-dom matchers.
- `include: ["src", "vite.config.ts"]`: what gets checked.

## `vite.config.ts`
Configures Vite and Vitest in one place:
- Plugins: `@vitejs/plugin-react` (React support) and `@tailwindcss/vite` (Tailwind 4 runs as a Vite plugin; there is no `tailwind.config.js` or PostCSS file any more).
- `resolve.alias`: maps `@` to `src`.
- `test`: runs tests in a simulated browser (`jsdom`), exposes test functions globally, loads `src/test/setup.ts` first, and ignores CSS (`css: false`) for speed.

## `eslint.config.js`
ESLint "flat config". Applies the recommended JS rules, the recommended TypeScript rules, and the React Hooks rules (including the newer ones that flag setting state directly inside an effect) to all `.ts`/`.tsx` files. Ignores `dist` and `docs`.

## `index.html`
The single HTML page of the single-page app. Sets `lang="en" dir="ltr"` (the app updates these at startup from `lib/locale.ts`), the viewport (with `viewport-fit=cover` for phone notches), a theme colour, the favicon, and loads the **Manrope** font from Google Fonts. The `<div id="root">` is where React mounts, and `<script type="module" src="/src/main.tsx">` starts the app. The title is "ManagingStock".

## `.env.example` and `.env.local`
Environment variables, read by Vite when it starts or builds (restart `npm run dev` after editing):
- `VITE_USE_MOCK`: `true` = demo mode (mock backend, sample data); `false` = real backend.
- `VITE_API_URL`: the backend's origin for real mode, no trailing slash (e.g. `http://localhost:3000`).

`.env.example` is the committed template. `.env.local` is your private copy (ignored by git because of the `*.local` rule in `.gitignore`). Only variables starting with `VITE_` are visible to the browser code.

## `.gitignore`
Tells git what not to track: `node_modules`, `dist`, log files, editor folders, `.DS_Store`, any `*.local` file (so `.env.local` stays private), and the old `ScreenShots` folder.

## `vercel.json`
Deployment rule for Vercel: every URL is rewritten to `/` so the single-page app handles routing itself (otherwise refreshing on `/products` would 404). For the demo site, set `VITE_USE_MOCK=true` in Vercel's environment variables.

## `public/favicon.ico`
The browser tab icon, copied as-is into the build.

## `README.md`
Short operating manual: scripts, the demo/real switch, how to connect the backend, first-admin steps, what can be switched off in `src/config.ts`, and how the real-mode API layer behaves.

## `PRODUCT.md`
A product description (who uses it, what it is for, brand commitments, principles). It was written for the design tooling used while building the UI, and doubles as a one-page summary of the product's intent.

## `FRONTEND_HANDOFF.md`
The backend-to-frontend contract: decisions, running the backend, CSRF/cookie rules, every endpoint with request and response shapes, the role matrix. **This is the source of truth the whole API layer and the mock backend were built from.** Keep it.

## `theThingsAskedForProject.txt`
Your original wishlist (supplier credit pages, bank accounts, daily safe, employees with commission/deduction/bonus, partners, stock pages, per-role accounts). Not implemented yet; kept on purpose for future features.

## `docs/legacy-notes.md`
What was worth remembering from the old JavaScript app before it was deleted (how the old POS and payment popup worked, unit handling, French/Moroccan terms and their English equivalents). The old code itself is still in git history.

## `docs/code-guide/` (this folder)
The file-by-file guide you are reading.

## `ScreenShots/` (leftover, ignored)
Old screenshots from the previous app. Git ignores the folder; safe to delete locally.

## `node_modules/` and `dist/` (generated)
Installed packages and the production build output. Never edit; both are ignored by git.

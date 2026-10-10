# 05. Styling, UI kit and layout (`src/styles`, `src/components`)

## `src/styles/index.css`: the design system
Loaded once from `main.tsx`. It does four jobs:
1. **Imports Tailwind 4** (`@import 'tailwindcss'`).
2. **Design tokens as CSS variables** on `:root`: surfaces (`--bg`, `--surface`, `--surface-2`, `--line`), text (`--text`, `--muted`), brand (`--primary` navy `#43546d`, `--accent` cyan `#00e5ff`, `--accent-ink` a deeper cyan for text on white so contrast stays above 4.5:1, `--accent-soft`), the sidebar (`--sidebar`, `--sidebar-fg`), status colours (`--danger`, `--warn`, `--ok` each with a `-soft` background), shadows, and two chart colours (`--chart-1`, `--chart-2`, validated for colour-blind separation). There are three variants: light (default), dark via `:root[data-theme='dark']`, and automatic dark via `prefers-color-scheme` unless `data-theme='light'` forces light. In dark mode the primary button becomes cyan.
3. **`@theme inline`**: exposes those variables as Tailwind colour names, so classes like `bg-surface`, `text-muted`, `border-line`, `bg-primary`, `text-accent-ink` work and automatically follow the theme. Also sets the font (`Manrope`, with Arabic fallbacks).
4. **Shared component classes** (`@layer components`): `.btn` (+ `.btn-primary`, `.btn-soft`, `.btn-ghost`, `.btn-danger`, `.btn-sm`), `.input`, `.card`, `.badge`. Plus: body defaults, text selection and focus-ring colours, thin scrollbars, `.num` (tabular numbers so money columns line up), a rule that flips arrow icons in right-to-left layouts (`.flip-rtl`), reduced-motion handling, and three small animations (`anim-rise`, `anim-fade`, `anim-sheet`).
To restyle the whole app, change the variables at the top.

## `src/components/ui/primitives.tsx`: small building blocks
- `cx(...)`: joins class names, skipping falsy values.
- `Button` (variants `primary | soft | ghost | danger`, `size="sm"`, `loading` shows a spinner and disables), `Spinner`, `Badge` (tones `neutral | info | ok | warn | danger`).
- Form pieces: `Field` (label + control + error/hint, ids wired for accessibility), `TextField`, `TextArea`, `SelectField`, `SearchInput` (with a clear button).
- Page pieces: `PageHeader` (title, subtitle, action buttons), `Tabs` (segmented control, `role="tablist"`), `EmptyState`, `Skeleton` (loading placeholder), `ErrorNote` (error banner with Retry), `StatCard` (dashboard number tile).
All are plain function components styled with the classes above.

## `src/components/ui/Modal.tsx`
- `Modal`: built on the browser's native `<dialog>` element with `showModal()`, which gives focus trapping, Esc-to-close and a dimmed, inert background for free. Becomes a bottom sheet on phones and a centred card from `sm` up. Closing via Esc, the X, or clicking the backdrop all call `onClose`. The `wide` prop widens it.
- `ConfirmModal`: a ready-made confirm dialog (title, message, danger styling, loading) used for every delete.

## `src/components/ui/Toast.tsx`
`ToastProvider` + `useToast()` (`toast.ok(text)`, `toast.error(text)`). Messages appear above the mobile bottom bar (or bottom of the screen on desktop) and disappear after 3.5 s (6 s for errors). Errors use `role="alert"`, successes `role="status"` so screen readers announce them.

## `src/components/ui/DataTable.tsx`
A generic responsive table: pass `columns` (header + cell renderer), `rows`, `rowKey`, optional `onRowClick` and `actions`. From the `md` breakpoint it renders a real `<table>`; below it renders the same rows as stacked cards (the `primary` column becomes the title, other columns become label/value pairs; `hideOnCard` hides a column on phones). Shows skeleton rows while the first load runs and the supplied `empty` element when there are no rows. Both versions are in the DOM; CSS shows one (this is why tests sometimes find an item twice).

## `src/components/ui/AuthImage.tsx`
Shows a product image or the company logo. `data:` URLs (demo mode) are used directly. Real-mode paths are fetched with `credentials: 'include'` (files are login-only), turned into a temporary blob URL, and revoked on cleanup. Falls back to a grey "no image" placeholder.

## `src/components/layout/AppShell.tsx`: the frame around every signed-in page
- **`Sidebar`** (desktop, `lg` and up): fixed navy column with the logo, links grouped by heading, active link highlighted with a cyan marker. Built from `useVisibleNav()` (the `NAV` list filtered by the user's permissions).
- **`BottomBar`** (phones/tablets, below `lg`): up to 5 tabs. If the user has more than 5 sections, the first 4 are tabs and the 5th is **More**, which opens a sheet with the rest. Respects the iPhone safe area.
- **Top bar**: logo (mobile), the demo badge, the notification bell (only roles allowed to see notifications), and the user menu.
- **`NotificationBell`**: loads unread notifications and re-fetches every 30 seconds (the backend has no websockets), shows a red count, a dropdown of the latest eight, "Mark all read", and a link to the full page.
- **`UserMenu`**: avatar with initials, name, role, theme switcher (Light/Dark/Auto) and Sign out. Both popups close on outside click or Esc (`useOutside`).
- **`AppShell`** itself: a "Skip to content" link, the layout, the page area (`<main>`, focused on each navigation for accessibility, scrolled to top) with a `Suspense` spinner while a lazy page loads, and extra bottom padding so the bottom bar never covers content.

## `src/components/layout/DemoBadge.tsx`
The "Demo mode" pill. Renders nothing unless `USE_MOCK` is true and `SHOW_DEMO_BADGE` is true (`src/config.ts`). Used in the top bar and on the login page; delete those two usages plus this file to remove it permanently.

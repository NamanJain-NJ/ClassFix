# ClassFix design system

Visual and interaction language for CR, maintenance, and admin screens.

The marketing site (`/`) keeps its own public header and footer. Signed-in product screens use the application shell.

## Tokens

Defined in `frontend/src/app/globals.css`.

| Category | Variables |
|----------|-----------|
| Typography | `--font-sans`, `--text-display`, `--text-title`, `--text-heading`, `--text-body`, `--text-caption` |
| Spacing | `--space-page`, `--space-section`, `--space-stack` |
| Radius | `--radius` plus Tailwind `--radius-sm` … `--radius-4xl` |
| Shadows | `--shadow-xs` … `--shadow-lg` |
| Color | `--background`, `--foreground`, `--primary`, `--muted-foreground`, `--sidebar-*` |
| Status | `--status-open` … `--status-closed`, plus `--success`, `--warning`, `--info` |

Muted text is darkened so body copy meets AA contrast on the page background. Focus uses `--ring` (`:focus-visible`).

## Components

Primitives live in `frontend/src/components/ui/` (shadcn / Base UI). Product wrappers:

| Component | Path | Notes |
|-----------|------|--------|
| Button | `ui/button.tsx` | Variants: default, secondary, outline, ghost, destructive, link |
| Input / Textarea / Select / Label / Field | `ui/` | Field associates hint and error text |
| Dialog | `ui/dialog.tsx` | Overlay primitive |
| Modal | `ui/modal.tsx` | Dialog with size presets — not a second system |
| Confirmation dialog | `feedback/confirmation-dialog.tsx` | Typed confirm / cancel |
| Table | `ui/table.tsx` | Presentational |
| Badge / StatusBadge | `ui/badge.tsx`, `ui/status-badge.tsx` | StatusBadge maps ticket lifecycle |
| Card | `ui/card.tsx` | |
| Empty / loading / error | `feedback/states.tsx` | Callers pass copy; no hardcoded counts |
| Toast | `ui/sonner.tsx`, `lib/notify.ts` | |
| Pagination | `ui/data-pagination.tsx` | Button-based; uses total from the caller |
| Skeleton | `ui/skeleton.tsx` | Used by loading state |

Gallery (labels only, not campus data): `/design-system`.

## Application shell

`AppShell` (`components/app/app-shell.tsx`) provides:

- Skip link
- Desktop sidebar
- Header with breadcrumbs and user menu
- Mobile sheet navigation

`navigationForRole` in `lib/nav/app-nav.ts` is **UX filtering**. `RoleGate` hides unauthorized routes in the UI. Spring Boot remains the authority when identity exists.

`getCurrentSession()` currently returns `null`. `/app` redirects to `/access`. Do not add a demo user there.

Shell chrome for all three roles can be inspected at `/design-system/shell`. Preview identities are labeled as preview and are not accounts.

## Accessibility

- Landmarks: `nav`, `main`, `header`, `aside`
- Visible `:focus-visible` rings
- Status announced with `role="status"` / `role="alert"`
- Icon-only controls have accessible names

## Tests

`npm test` in `frontend/` runs Vitest against navigation rules, states, pagination, confirmation, and shell filtering.

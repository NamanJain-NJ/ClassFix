# Feature and limitation log

Last updated: 2026-09-20 (CR dashboard).

## Implemented

- Split `frontend/` (Next.js App Router) and `backend/` (Spring Boot 4.1.1)
- Environment-based datasource and CORS configuration (no passwords in source)
- Public `GET /api/health` including a live database ping
- User, Role catalog, Department, Program, Section, Classroom, assignments, Asset, Ticket, ticket assignment history, ticket events, notifications, audit, attachments
- Flyway `V3` schema + `V4` MCA First Year A–E → 205–209 seed (data, not code)
- Local-only fake users `*@classfix.local` when `classfix.dev.seed-users` is true
- `GET /api/auth/me` assigned classrooms from `cr_classroom_assignments`
- Cookie session (`CLASSFIXSESSION`) + CSRF (`XSRF-TOKEN` / `X-XSRF-TOKEN`)
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/csrf`
- Login rate limit; generic `invalid_credentials` (including disabled accounts)
- Bootstrap admin from env only when no ADMIN exists (no default account)
- `GET /api/admin/users` and `PATCH /api/admin/users/{id}/status` (ADMIN only)
- Sign-in on `/access`; `/app` requires a live `/me` session; logout from the user menu
- Next.js same-origin `/api` rewrite to Spring Boot
- Admin classroom APIs and UI: create/update rooms, section mapping, CR assignment, assets, activate/deactivate
- Opaque classroom QR tokens (`/report/{token}`); rotate/revoke with audit rows
- `GET /api/classrooms/by-qr/{token}` requires a signed-in assigned CR; QR is not a credential
- CR may create a ticket only for an assigned, active classroom
- CR dashboard from `GET /api/cr/overview` (assigned rooms, live ticket buckets, recent updates)
- CR ticket list, details, QuickFix category list, resolution confirm / send-back
- Landing page, design system, application shell
- Backend and frontend automated tests including role and QR authorization

## Known limitations

| Limitation | Impact |
|------------|--------|
| JDK 21 not installed (JDK 26 is) | Builds use `--release 21` on JDK 26 |
| MySQL not installed | Default profile cannot start until MySQL exists; use `SPRING_PROFILES_ACTIVE=local` (H2) for smoke only |
| Docker not installed | `docker compose` was not executed |
| `local` profile uses H2 | Not a substitute for MySQL in later data phases |
| Tickets (worker lifecycle UI) | CR can file, list, and confirm work; worker queues and assignment UI are later |
| Admin user UI | Status API exists; the `/app/users` screen is still an empty state |
| Frontend e2e | No Playwright coverage of login yet |
| Schema tested on H2 (`local`) | Flyway + FKs are not yet verified against MySQL 8 |
| No exclusion constraint on overlapping dates | Admin section assign closes the previous current row for that section and room |

## Deferred (explicit)

- Email/SMS notifications
- Official KIET logo/brand assets
- JWT-in-localStorage authentication
- AI features

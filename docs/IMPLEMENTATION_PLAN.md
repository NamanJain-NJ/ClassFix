# ClassFix Implementation Plan

Work proceeds **one phase at a time**. A phase is done only when tests pass, the app compiles, authorization is checked, and the happy path is exercised.

Dependencies listed per phase must exist before that phase starts.

## Phase 0 — Environment (no application features)

**Goal:** Machine can build Java 21 + Node and run MySQL.

- Install Temurin/Oracle **JDK 21** (project target). JDK 26 stays unused.
- Add Maven Wrapper when the backend module is created.
- Install MySQL 8 via Homebrew; create empty database `classfix`.
- Record connection settings in `.env` (gitignored) from `.env.example`.

**Exit:** `java -version` shows 21; MySQL accepts a local connection.

## Phase 1 — Skeleton

**Depends on:** Phase 0.

| Area | Work |
|------|------|
| Repo | `.gitignore`, README, `.env.example` |
| Backend | Spring Boot 4.1.1, Java 21, Flyway, Actuator health, OpenAPI |
| Frontend | Next.js App Router, TypeScript, Tailwind, shadcn/ui, Lucide |
| Contract | Frontend `GET` health via env `NEXT_PUBLIC_API_BASE_URL` |

**Security:** No secrets in YAML. CORS origins from env.

**Tests:** Backend context loads; frontend `tsc` / lint.

**Not in this phase:** Auth, tickets, dashboards with numbers.

## Phase 2 — Identity and security baseline

**Depends on:** Phase 1 + MySQL.

- User entity, Flyway `V1` users table.
- Spring Security: session cookie, CSRF, BCrypt, `/api/auth/login|logout|me`.
- Method security enabled.
- Bootstrap admin from env if no admin row exists.
- Rate limit login.
- Landing + sign-in UI (React Hook Form + Zod). Role home shells that call `/me`.

**Tests:** Bad password 401; disabled user 401; `/me` unauthenticated 401; CSRF on POST.

## Phase 3 — Classrooms and assignments

**Depends on:** Phase 2.

- Classroom, AcademicSection, ClassroomAssignment, CrClassroomAssignment.
- Admin CRUD APIs + admin UI.
- Idempotent seed: MCA First Year A→205, B→206, C→207, D→208, E→209.
- CR `/me` includes assigned classrooms from DB.

**Tests:** Seed is data only (changing assignment does not require code change). CR cannot mutate classrooms (403).

## Phase 4 — Tickets (CR report + list)

**Depends on:** Phase 3.

- Ticket + TicketEvent.
- CR creates ticket only for assigned classroom.
- Lists: CR sees own; admin sees all.
- Report UI: category, priority, description; optional photo (if upload path ready; else Phase 4b).

**Tests:** CR reporting for unassigned classroom 403; validation errors 400.

## Phase 5 — QR classroom access

**Depends on:** Phase 4.

- ClassroomQr token; admin rotate.
- `GET /classrooms/by-qr/{token}` for assigned CRs.
- Frontend `/report/[token]` → locked classroom report form.

**Tests:** Wrong role 403; unknown token 404; unassigned CR 403.

## Phase 6 — Worker assignment and lifecycle

**Depends on:** Phase 4.

- Admin assigns worker.
- Worker status updates along the state machine.
- CR verifies or rejects resolution.
- Worker dashboard: assigned queue only.

**Tests:** Worker cannot verify; CR cannot assign; illegal transition 409.

## Phase 7 — QuickFix

**Depends on:** Phase 6.

- `channel=QUICKFIX` + admin-configurable category list in DB.
- CR QuickFix entry point; same lifecycle, shorter SLA field.

**Tests:** Disallowed category rejected; still requires CR assignment.

## Phase 8 — Assets

**Depends on:** Phase 3.

- Asset CRUD (admin); optional asset id on ticket.
- Classroom asset list for CR (read).

**Tests:** CR cannot create assets.

## Phase 9 — Notifications, analytics, audit

**Depends on:** Phase 6.

- In-app notifications on assign/resolve/verify.
- Admin analytics from SQL aggregations (zero is valid).
- Audit log query API + admin table.

**Tests:** Analytics match DB counts; CR cannot read audit (403).

## Phase 10 — Hardening and e2e

**Depends on:** features claimed complete.

- Playwright: landing → login → CR ticket → admin assign → worker resolve → CR verify.
- Upload hardening if not done.
- Production notes: reverse proxy, HTTPS cookies.

## Suggested next step

Phase 7 CR dashboard is in the repo. Next: **worker assignment and ticket lifecycle UI**, after MySQL is available for durable data.

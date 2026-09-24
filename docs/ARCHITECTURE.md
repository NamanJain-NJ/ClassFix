# ClassFix Architecture

Classroom maintenance and asset management for KIET Deemed to be University.

This document is the source of truth for system structure. Classroom mappings (MCA First Year A–E → 205–209) are **seed data only**. All assignments are stored in the database and managed by administrators.

## 1. Current environment (2026-09-19)

| Item | Status |
|------|--------|
| Workspace | Frontend + backend foundation (Phase 1) |
| Node.js | v24.20.0 |
| npm | 11.19.0 |
| Java | Oracle JDK 26.0.1 (compiles with `--release 21`) |
| Maven | Wrapper in `backend/mvnw` |
| MySQL | Not installed on the development host at last check |
| Docker | Not installed; `docker-compose.yml` is untested here |

**Toolchain decisions**

- Target **Java 21** bytecode. Spring Boot **4.1.1** (Maven Central version, no `.RELEASE` suffix).
- Use **Maven Wrapper** so a global Maven install is not required.
- Use **MySQL 8.4** at runtime; H2 is **test-only**.
- Keep frontend and backend as **separate processes**; production sits behind one origin.

## 2. System context

```
CR / Worker / Admin  →  Next.js (UI)  →  Spring Boot REST  →  MySQL
                              ↑                    ↓
                         OpenAPI contract     Audit log + files
```

- The **Spring Boot backend is authoritative** for authentication, authorization, business rules, persistence, ticket lifecycle, and audit.
- The Next.js app is a **presentation client**. It never decides permissions. Every mutating action is re-checked on the server.
- No mock APIs presented as live behavior. Unimplemented endpoints return explicit 501 or are omitted from the UI.

## 3. Repository layout

```
ClassFix/
  docs/                      architecture, plan, feature log, ADRs
  backend/                   Spring Boot (Maven)
    src/main/java/in/ac/kiet/classfix/
      config/                security, CORS, OpenAPI, rate limit
      domain/                JPA entities
      repository/
      service/
      web/                   REST controllers + DTOs
      security/
      audit/
      bootstrap/             seed runners (idempotent)
    src/main/resources/
      db/migration/          Flyway SQL
      application.yml        non-secret defaults
    src/test/java/           JUnit, Mockito, security tests
  frontend/                  Next.js App Router (TypeScript)
    app/                     routes
    components/              UI
    lib/api/                 typed API client
    lib/auth/                session helpers (cookie forwarding only)
  e2e/                       Playwright against real backend
  .env.example               names only; no secrets
```

## 4. Backend modules

| Package | Responsibility |
|---------|----------------|
| `domain` | Entities and enums only |
| `repository` | Spring Data JPA |
| `service` | Use-cases, ownership checks, state machines |
| `web` | HTTP mapping, Bean Validation, DTO mapping |
| `security` | Filters, `UserDetails`, method security |
| `audit` | Append-only audit events |
| `config` | Cross-cutting Spring configuration |

Controllers stay thin. Ticket status transitions live in `TicketService`, not in controllers or the frontend.

## 5. Frontend modules

| Area | Responsibility |
|----------------------|
| `app/` | Routes, layouts, role-gated shells that **hide** UI only |
| `components/` | Reusable, accessible UI (shadcn/ui + Lucide). Design tokens in `globals.css`. |
| `components/app/` | Application shell, role-filtered nav (UX only), dashboard page frame |
| `lib/api/` | Fetch wrapper: credentials, CSRF header, error mapping |
| `lib/auth/` | Read `/api/auth/me` with forwarded cookies; never store passwords or JWTs in `localStorage`. |

Role-based navigation is UX. A CR who calls an admin API receives **403** from Spring.

## 6. Authentication and session

**Choice: server-side session, not JWT in browser storage.**

- Login: `POST /api/auth/login` with email + password.
- Spring Security session cookie: `HttpOnly`, `Secure` (prod), `SameSite=Lax`.
- CSRF: cookie + header for cookie-authenticated mutations (`X-XSRF-TOKEN`).
- Logout: `POST /api/auth/logout` invalidates the session.
- `GET /api/auth/me` returns id, name, role, assigned classrooms — never password hashes or internal tokens.
- Passwords: BCrypt (`BCryptPasswordEncoder`).
- First admin: created at boot from **environment variables** if no admin exists. Not hardcoded in source.

Local development: Next.js `http://localhost:3000`, API `http://localhost:8080`, CORS allow credentials from the frontend origin. Production: reverse proxy so the browser sees one origin (`/api` → backend).

## 7. Authorization model

Roles (single role per user for v1):

| Role | Can |
|------|-----|
| `CR` | Report issues for **assigned** classrooms; view own tickets; verify resolution on those tickets; use QR to open the report flow for a classroom they are assigned to |
| `MAINTENANCE_WORKER` | View tickets **assigned to them**; update allowed statuses; attach resolution notes |
| `ADMIN` | Users, classrooms, section assignments, assets, all tickets, QuickFix policy, notifications broadcast, analytics, audit logs |

Enforcement:

1. HTTP matcher (`/api/admin/**` → ADMIN, etc.).
2. `@PreAuthorize` on services.
3. Resource checks (classroom assignment, ticket reporter/assignee) inside services.

Access-control tests are mandatory for each new resource.

## 8. Domain model

### Core entities

- **User** — email (unique), password hash, display name, role, status (`ACTIVE` / `DISABLED`).
- **Role** — catalog table (`roles.code`) referenced by `users.role`. v1 is one role per user.
- **Department / Program / Section** — configurable org tree. Sections have a year label and name (e.g. First Year / A).
- **Classroom** — code (e.g. `205`), label, building, floor, active flag.
- **ClassroomAssignment** — section ↔ classroom, `effectiveFrom`, `effectiveTo` (null = current). History preserved.
- **CrClassroomAssignment** — which CR users may report for which classrooms.
- **ClassroomQr** — opaque public token, classroom id, rotated by admin. QR is **classroom context**, not authentication.
- **Asset** — belongs to a classroom; type, identifier, status.
- **Ticket** — classroom, reporter, optional asset, category, priority, channel (`STANDARD` \| `QUICKFIX`), status, description.
- **TicketAssignment** — worker assignment history; current row has `ended_at` null.
- **TicketEvent** — status/comment transitions (ticket status history).
- **Attachment** — metadata only in DB; bytes on disk outside the web root.
- **Notification** — in-app; recipient, type, payload ref, read flag.
- **AuditLog** — actor, action, entity, timestamp, IP (no secrets).

See [SCHEMA.md](SCHEMA.md) for the ER diagram, FKs, and indexes.

### Ticket lifecycle (server state machine)

```
OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → VERIFIED → CLOSED
                ↘ REJECTED_RESOLUTION → IN_PROGRESS
OPEN → CANCELLED (reporter or admin, before assignment)
```

Illegal transitions return 409. Workers cannot verify. CRs cannot assign. Admins can assign and override with an audit event.

### QuickFix

QuickFix is a **ticket channel**, not a separate fake product. Same authorization and persistence. Differences (enforced in service):

- Restricted category set (configurable by admin, stored in DB).
- Faster expected handling (SLA hours stored as config, not magic UI).
- Still assigned to a worker; CR still verifies.

### QR access

QR payload: `{origin}/report/{qrToken}`.

Flow: user must be authenticated as CR → backend resolves token to classroom → backend checks CR assignment → UI opens report form with classroom locked. Rotating the token does not change classroom identity.

## 9. API surface (v1)

Prefix: `/api`. JSON. OpenAPI at `/api/docs` (dev/admin only in production).

| Method | Path | Roles |
|--------|------|-------|
| POST | `/auth/login` | public (rate limited) |
| POST | `/auth/logout` | authenticated |
| GET | `/auth/me` | authenticated |
| GET | `/classrooms` | role-scoped |
| GET | `/classrooms/{id}` | role-scoped |
| GET | `/classrooms/by-qr/{token}` | CR |
| GET | `/cr/overview` | CR |
| POST | `/tickets` | CR |
| GET | `/tickets` | CR: own tickets; ADMIN: all |
| GET | `/tickets/{id}` | reporter or admin |
| POST | `/tickets/{id}/verify` | reporting CR (from RESOLVED) |
| POST | `/tickets/{id}/reject-resolution` | reporting CR (from RESOLVED) |
| GET | `/quickfix/categories` | CR, ADMIN |
| POST | `/tickets/{id}/attachments` | allowed actors |
| GET | `/admin/users` | ADMIN |
| PUT | `/admin/users/{id}` | ADMIN |
| GET/POST/PUT | `/admin/classrooms` | ADMIN |
| GET/POST/PUT | `/admin/assignments` | ADMIN |
| GET/POST/PUT | `/admin/assets` | ADMIN |
| GET | `/admin/audit` | ADMIN |
| GET | `/admin/analytics/summary` | ADMIN |
| GET | `/notifications` | authenticated |
| POST | `/notifications/{id}/read` | owner |

DTOs never include `passwordHash`, session ids, file paths, or other users’ emails beyond what the role needs (workers see reporter display name, not necessarily email).

## 10. Persistence

- MySQL 8, InnoDB, utf8mb4.
- Flyway migrations only; Hibernate `ddl-auto=validate` in all non-local-test profiles.
- Seed: Flyway or an idempotent `DataInitializer` inserting MCA First Year A–E → classrooms 205–209 **if missing**.
- Foreign keys and unique constraints for email, classroom code, QR token.
- Soft-disable users; do not delete tickets that have history.

## 11. Security controls

| Control | Approach |
|---------|----------|
| Passwords | BCrypt |
| Sessions | Server-side; HttpOnly cookie |
| CSRF | Cookie token on mutating cookie-auth requests |
| Input | Bean Validation + typed DTOs |
| AuthZ | URL + method + resource checks |
| Uploads | MIME allowlist, size cap, random stored names, no execute path |
| Rate limit | Login and ticket create (Bucket4j or servlet filter) |
| Secrets | Environment / OS keychain; `.env` gitignored |
| Errors | Generic 401/403/404; validation details only for the caller’s input |
| Audit | Login, role change, assignment change, ticket transition, QR rotate |
| CORS | Explicit origin list |

## 12. UI / UX

- Mobile-first institutional portal: off-white background, dark text, one accent (deep blue), no gradients, no glassmorphism.
- Landing: purpose, who it is for, sign in. No unverified KIET logos or mottos.
- Dashboards: few real numbers from APIs; empty states when there is no data.
- Language: “Report a problem”, “Assigned repairs”, “Classrooms” — not internal jargon.
- Accessibility: labeled inputs, visible focus, sufficient contrast, keyboard paths.

## 13. Testing

| Layer | Tool | Focus |
|-------|------|--------|
| Domain/service | JUnit + Mockito | lifecycle, authZ denials |
| Web | `@WebMvcTest` / `@SpringBootTest` | 401/403/409 |
| Persistence | Testcontainers MySQL when Docker exists; else Flyway + H2 **only for isolated unit tests**, not as a fake production DB |
| UI e2e | Playwright | login, CR report, worker update, admin assignment |

Do not mark a feature complete without: compile, automated tests for the new path, and a manual check of the happy path plus one forbidden-role call.

## 14. Configuration

| Variable | Purpose |
|----------|---------|
| `CLASSFIX_DB_URL` | JDBC URL |
| `CLASSFIX_DB_USER` | DB user |
| `CLASSFIX_DB_PASSWORD` | DB password |
| `CLASSFIX_BOOTSTRAP_ADMIN_EMAIL` | Initial admin |
| `CLASSFIX_BOOTSTRAP_ADMIN_PASSWORD` | Initial admin (dev/staging only) |
| `CLASSFIX_CORS_ORIGINS` | Allowed frontend origins |
| `CLASSFIX_UPLOAD_DIR` | Attachment storage |
| `CLASSFIX_FRONTEND_URL` | QR link origin |

## 15. Explicit non-goals (v1)

- Email/SMS gateways (until SMTP credentials exist)
- AI diagnosis or chatbots
- Copying official KIET branding
- Multi-role users
- Public unauthenticated issue reporting
- Hardcoded classroom business rules

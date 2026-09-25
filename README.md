# ClassFix

Classroom maintenance and asset management for KIET Deemed to be University.

Class Representatives will report classroom issues, maintenance workers will handle assigned repairs, and administrators will manage users, classrooms, assets, tickets, and audit data.

This repository is a **split** application: Next.js is the UI, Spring Boot is the authority for security and data.

## Status

Foundation, identity, classrooms, QR access, and the Class Representative dashboard: cookie sessions, live ticket counts, report/QuickFix forms, and resolution confirmation. Worker ticket queues are not implemented yet.

See:

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)
- [docs/DECISIONS.md](docs/DECISIONS.md)
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)
- [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md)
- [docs/SCHEMA.md](docs/SCHEMA.md)
- [docs/CLASSROOMS.md](docs/CLASSROOMS.md)
- [docs/FEATURES.md](docs/FEATURES.md)

## Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS, shadcn/ui, Lucide |
| Backend | Java 21, Spring Boot 4.1.1, Spring Security, Spring Data JPA, Flyway, OpenAPI |
| Database | MySQL 8.4 |
| Tests | JUnit, Mockito, Vitest, Next.js ESLint / `tsc` |

## Layout

```
frontend/    Next.js application
backend/     Spring Boot application (Maven Wrapper)
docs/        Architecture and phase notes
```

## Prerequisites

- Node.js 24+
- JDK 21 (the project compiles with `--release 21`; JDK 26 can compile it)
- MySQL 8, **or** Docker to run `docker compose`

Maven is **not** required globally; use `backend/mvnw`.

## Configuration

Copy `.env.example` to `.env` and set `CLASSFIX_DB_PASSWORD` (and related values). Do not commit `.env`.

Frontend `frontend/.env.example` → `.env.local`:

```
CLASSFIX_API_ORIGIN=http://localhost:8080
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

The browser calls same-origin `/api`, which Next.js rewrites to Spring Boot. Do not put passwords in frontend env files.

To create the first administrator (only if none exists):

```
export CLASSFIX_BOOTSTRAP_ADMIN_EMAIL='you@campus.example'
export CLASSFIX_BOOTSTRAP_ADMIN_PASSWORD='a-long-local-password'
```

See [docs/SCHEMA.md](docs/SCHEMA.md) for the ER diagram, foreign keys, indexes, and seed rules.

## Database

Docker (when Docker is installed):

```bash
# Requires CLASSFIX_DB_PASSWORD and MYSQL_ROOT_PASSWORD in the environment or a local .env
docker compose up -d
```

This compose file has **not** been executed in the current environment because Docker is not installed.

Create a local schema named `classfix` and a user matching `CLASSFIX_DB_USER` / `CLASSFIX_DB_PASSWORD`.

## Run

Backend (requires MySQL env vars):

```bash
export CLASSFIX_DB_URL='jdbc:mysql://localhost:3306/classfix?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC'
export CLASSFIX_DB_USER=classfix
export CLASSFIX_DB_PASSWORD='your-local-password'
export CLASSFIX_CORS_ORIGINS=http://localhost:3000
cd backend
./mvnw spring-boot:run
```

Backend (in-memory H2, **local smoke only** — not for real classroom data):

```bash
cd backend
SPRING_PROFILES_ACTIVE=local ./mvnw spring-boot:run
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

- UI: http://localhost:3000
- Access portal: http://localhost:3000/access
- Design system: http://localhost:3000/design-system
- Application shell preview: http://localhost:3000/design-system/shell
- API health: http://localhost:8080/api/health
- OpenAPI: disabled until explicitly enabled

## Verification

```bash
cd backend && ./mvnw test
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
curl -s http://localhost:8080/api/health
```

Expected health JSON when MySQL is reachable:

```json
{"status":"UP","service":"classfix-backend","database":"UP"}
```

`GET /api/not-implemented` returns **401** without a session.

## Security notes

- Session cookie is HttpOnly; CSRF is required on login, logout, and other POSTs
- Passwords are BCrypt; `/api/auth/me` never returns hashes
- `/api/admin/**` requires `ROLE_ADMIN`
- First admin is created from environment variables only when no admin row exists
- Database credentials come from the environment
- The `local` H2 profile can seed fake `*@classfix.local` users when `CLASSFIX_DEV_SEED_PASSWORD` is set (12+ characters). That password is not in production configuration. Tests use a separate test-only value.

## Roles

- **CR** — sign in; `/me` includes assigned classrooms from the database; reporting APIs come later
- **MAINTENANCE_WORKER** — sign in; assigned-work APIs come later
- **ADMIN** — sign in; list users and set ACTIVE/DISABLED; classroom admin APIs come later

MCA First Year A–E → 205–209 is Flyway seed data (`V4`), not application logic. See [docs/SCHEMA.md](docs/SCHEMA.md).
# ClassFix

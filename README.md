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

### Open ClassFix on another device over Wi-Fi

Start both services from the repository root with `npm run dev`. Connect the
phone, tablet, or laptop to the same Wi-Fi and open the **Wi-Fi access** URL
printed in the terminal, for example `http://192.168.1.43:3000`. Each device
signs in with its own browser session. `localhost` opens the app on the host
computer.

If automatic detection cannot choose an address, start the stack with
`CLASSFIX_FRONTEND_URL=http://<host-wifi-ip>:3000 npm run dev`. If devices
cannot connect, check the host firewall for port 3000 and use a network that
allows devices to reach each other.

### Scan a classroom QR from a phone

Use the same Wi-Fi URL for local classroom QR codes. For a deployed app,
set it to the app's HTTPS URL and include that origin in `CLASSFIX_CORS_ORIGINS`.

Open the classroom in Admin and use its current QR image. Replace any posters
printed with a localhost URL. After scanning, an assigned CR with an active
session opens the classroom report directly. Otherwise, the portal returns them
to that classroom after they sign in.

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

## WhatsApp assignment notifications

Technicians can opt in under **My profile → WhatsApp alerts** using their own number
in international format. The notification bell and work queues operate independently
of WhatsApp.

To enable delivery, export the backend environment variables shown in
`.env.example` with a Twilio WhatsApp sender and an approved utility content
template. For the local profile, you can also put these variables in the
git-ignored `backend/.env.local` file using `NAME=value` syntax without quotes.
Set `CLASSFIX_NOTIFICATIONS_WHATSAPP_ENABLED=true` once the four Twilio settings
are filled in, then restart the backend to load them.

Suggested message body for your approved assignment template:

> ClassFix: The Maintenance Coordinator assigned you repair ticket #{{1}}.
> Open the task to review the details and update your progress.

Use `{{1}}` for the ticket number in the message and `{{2}}` at the end
of an **Open task** URL button. Set the button URL to your deployed HTTPS portal followed by
`/access?next=%2Fapp%2Ftickets%2F{{2}}`. The link opens the ticket after sign-in
and the usual permission checks. Keep the Twilio token in backend secrets.

Assignments made by a coordinator queue one alert per assignment, including
QuickFix. The server submits the alert to Twilio as soon as the assignment commits.
The scheduled processor picks up pending alerts and retries temporary failures. The queue skips
assignments that have ended and recipients who opted out or changed their number.
An accepted message has been submitted to Twilio. Device delivery is tracked by
Twilio in its messaging logs.

[Twilio WhatsApp notification templates](https://www.twilio.com/docs/whatsapp/tutorial/send-whatsapp-notification-messages-templates)

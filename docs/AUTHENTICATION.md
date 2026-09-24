# Authentication and authorization

ClassFix uses **server-side sessions** issued by Spring Boot. Next.js is a browser UI. It does not decide who is signed in.

## Roles

| Role | Authority |
|------|-----------|
| `CR` | Authenticated. Classroom/ticket permissions come in later phases. |
| `MAINTENANCE_WORKER` | Authenticated. Assigned-work permissions come in later phases. |
| `ADMIN` | `GET /api/admin/**`, including user list and status changes. |

Enforcement is on the API: HTTP matchers plus `@PreAuthorize`. Hiding a sidebar item is not permission.

## Session

- Login: `POST /api/auth/login` with JSON `{ "email", "password" }`.
- Session cookie: `CLASSFIXSESSION`, HttpOnly, SameSite=Lax, 30 minute idle timeout. `Secure` is on when `CLASSFIX_COOKIE_SECURE=true`.
- CSRF: `XSRF-TOKEN` cookie (readable by JS) and `X-XSRF-TOKEN` header on mutating requests.
- Logout: `POST /api/auth/logout` invalidates the HTTP session.
- Current user: `GET /api/auth/me` — id, display name, email, role, assigned classroom ids from `cr_classroom_assignments`. Never password hashes.

Passwords are stored as BCrypt (strength 12). Disabled accounts (`status=DISABLED`) cannot sign in; an existing session is rejected on the next request.

## First administrator

There is **no default admin** in source or migrations. If the `users` table has no `ADMIN` row, set both:

- `CLASSFIX_BOOTSTRAP_ADMIN_EMAIL`
- `CLASSFIX_BOOTSTRAP_ADMIN_PASSWORD` (at least 12 characters)

and restart the API. If either variable is empty, no account is created.

The `local` profile may also seed fake CR/worker accounts (`*@classfix.local`) when `CLASSFIX_DEV_SEED_PASSWORD` is set. Those accounts are not created by production Flyway migrations.

## Classroom QR

QR codes encode `{origin}/report/{token}`. The token is a public classroom identifier, not a password. Scanning does not skip login. The API checks the Class Representative assignment after authentication. See [CLASSROOMS.md](CLASSROOMS.md).

## Browser origin

The Next.js app rewrites `/api/*` to Spring Boot (`CLASSFIX_API_ORIGIN`, default `http://localhost:8080`). The browser should call **same-origin** `/api` so the session cookie is first-party. Do not store tokens in `localStorage`.

## Login abuse

`POST /api/auth/login` is rate limited per client address (default 10 attempts / 10 minutes). Failed attempts return the same `invalid_credentials` body as a wrong password. Disabled accounts use that same body.

## Tests

Backend: `AuthSecurityTest` (login, CSRF, logout, disabled users, CR/worker/admin against `/api/admin/users`, seeded CR `/me` classrooms), `LoginRateLimitTest`, and `SchemaMigrationTest`.

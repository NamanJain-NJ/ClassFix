# Classroom management and QR access

Last updated: 2026-09-20.

A QR code **identifies a classroom**. It is not a password, session, or authorization credential.

## Scan URL

`{CLASSFIX_FRONTEND_URL}/report/{token}`

The token is a random 32-byte URL-safe value stored in `classroom_qr`. It is not the room number (`205`) and it never contains a password.

Flow:

1. The browser opens `/report/{token}`.
2. If there is no session, the user is sent to `/access?next=/report/{token}` (only that path shape is accepted).
3. After sign-in, `GET /api/classrooms/by-qr/{token}` runs **on the server**.
4. The API requires an authenticated **CR** assigned to that classroom, an active classroom, and an unrevoked token.
5. The report form locks `classroomId` from the API response. Changing the URL to another room id is checked again on `POST /api/tickets`.

## Admin APIs (`ROLE_ADMIN`)

| Method | Path |
|--------|------|
| GET/POST | `/api/admin/classrooms` |
| GET/PATCH | `/api/admin/classrooms/{id}` |
| POST | `/api/admin/classrooms/{id}/qr` (rotate) |
| POST | `/api/admin/classrooms/{id}/qr/revoke` |
| POST | `/api/admin/classrooms/{id}/sections` |
| POST/DELETE | `/api/admin/classrooms/{id}/crs` |
| POST | `/api/admin/classrooms/{id}/assets` |
| PATCH | `/api/admin/assets/{id}` |
| GET | `/api/admin/sections` |

QR rotate and revoke write `audit_log` rows (`QR_ISSUED`, `QR_ROTATED`, `QR_REVOKED`). Startup only issues a QR for classrooms that have never had one; revoke is not undone on reboot.

## CR APIs

| Method | Path | Rule |
|--------|------|------|
| GET | `/api/classrooms` | Assigned rooms |
| GET | `/api/classrooms/{id}` | Assigned only |
| GET | `/api/classrooms/by-qr/{token}` | Assigned CR, active room, live token |
| POST | `/api/tickets` | Assigned, active classroom |
| GET | `/api/tickets` | Reporter (CR) or admin (all) |
| GET | `/api/tickets/{id}` | Reporter or admin |
| POST | `/api/tickets/{id}/verify` | Reporting CR, only from RESOLVED |
| POST | `/api/tickets/{id}/reject-resolution` | Reporting CR, only from RESOLVED, note required |
| GET | `/api/cr/overview` | CR only |
| GET | `/api/quickfix/categories` | CR or admin |

Workers receive 403 on QR resolve. Unauthenticated callers receive 401. Unknown or revoked tokens return 404 (`qr_not_found` / `qr_revoked`). Inactive classrooms return 409 (`classroom_inactive`).

MCA First Year A–E → 205–209 remains seed data and can be changed in the admin UI.

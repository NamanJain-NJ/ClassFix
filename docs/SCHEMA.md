# ClassFix database schema

Last updated: 2026-09-20 (Phase 05).

This is the source of truth for the relational model. Hibernate `ddl-auto=validate` must match Flyway SQL. Classroom mappings are **rows**, not code.

## Design review (requested entities → tables)

| Requested entity | Implementation | Why |
|------------------|----------------|-----|
| User | `users` (V2) | Existing auth identity. Soft-disable via `status`. |
| Role | `roles` catalog + `users.role` FK | v1 is **one role per user**. A `user_roles` join table would change Spring Security without adding product value. `roles.code` is the controlled vocabulary (`CR`, `MAINTENANCE_WORKER`, `ADMIN`). |
| Department | `departments` | Configurable org unit. |
| Program | `programs` | Belongs to a department (e.g. MCA under SCA). |
| Section | `sections` | Program + year label + section name (A–E). Not hardcoded to MCA. |
| Classroom | `classrooms` | Physical room (`code` unique, e.g. `205`). |
| ClassroomAssignment | `classroom_assignments` | Section ↔ classroom over time (`effective_from` / `effective_to`). |
| *(CR access)* | `cr_classroom_assignments` | Who may report for which room. Distinct from section mapping. |
| *(QR)* | `classroom_qr` | Opaque token; classroom context, not login (ADR-005). |
| Asset | `assets` | Belongs to a classroom. Tickets may reference an asset. |
| Ticket | `tickets` | Authoritative work item. |
| TicketAssignment | `ticket_assignments` | Worker assignment **history**. Current worker is `ended_at IS NULL`. No duplicate `tickets.assignee_id`. |
| TicketStatusHistory | `ticket_events` | Status transitions + optional note. Append-only. |
| QuickFixRequest | **not a table** | ADR-004: `tickets.channel = QUICKFIX` plus `quickfix_categories` policy rows. |
| Notification | `notifications` | In-app (ADR-007). |
| AuditLog | `audit_log` | Append-only operational audit. No secrets. |
| *(uploads)* | `attachments` | Metadata only; bytes live on disk later. |

## Worker directory migration

V9 adds nullable `profession`, `employee_id`, `contact_number`, `maintenance_unit`, and
`worker_availability` columns to `users`. Existing accounts keep their IDs and start
with no recorded profession. An active worker with no saved availability is treated
as Available. Ticket assignments continue to use `ticket_assignments`.

Take a database backup and apply V9 through Flyway before deploying the application
that reads the new fields. For an application rollback, redeploy the previous code
with V9 still present in its Flyway migration resources. The earlier code can ignore
the nullable columns while retaining profile data for redeployment.

## Maintenance dispatch migration

V10 adds `users.maintenance_coordinator` with a default of false. An administrator
can enable it in **Workers → Edit** and manage designated coordinators in **Users**.
The designation uses the existing maintenance
account and ticket assignment records. Active coordinators manage workers, classrooms, and
assets and can track tickets across campus. Coordinator accounts are excluded from
technician rosters and assignment candidates. While a coordinator is active,
coordinators assign both standard and QuickFix tickets to technicians.
Administrators monitor ticket assignments, repairs, and verification through
Ticket Oversight. Designated coordinators dispatch standard tickets and check
completed repairs before sending them to the reporting CR. Technicians record
repairs, and the reporting CR provides final confirmation.

Apply V10 through Flyway before deploying the dispatch changes. To roll back the
application, redeploy the previous code with V10 retained in the migration resources.

## Integrity rules

- Primary keys: `BIGINT AUTO_INCREMENT` except `roles.code` (natural key matching `UserRole`).
- Foreign keys are declared in SQL. Unvalidated “soft” references are not used for identity.
- **Users are not deleted** in product flows. `DISABLED` keeps history. Ticket FKs to `users` are `ON DELETE RESTRICT` so a raw delete cannot drop a reporter, worker, or actor with history.
- **Tickets are not deleted** when an account is deactivated. There is no cascade from `users` to `tickets`.
- **Classrooms** cannot be removed while tickets, assets, QR rows, or assignments still point at them (`RESTRICT`).
- **Assets** may be retired or removed: `tickets.asset_id` is optional and `ON DELETE SET NULL` so the ticket survives.
- Unique: user email, classroom code, QR token, department/program/section codes as listed below, asset identifier per classroom, attachment `stored_key`.
- Timestamps: `created_at` / `updated_at` on mutable rows; event/audit/notification/assignment rows use the timestamps they need (no fake `updated_at` on append-only events).

## Status and enum columns (controlled VARCHAR)

Stored as `VARCHAR`, enforced in JPA enums (and later in services). Adding a value is a code + data change, not a silent free-text field.

| Column | Values |
|--------|--------|
| `users.role` / `roles.code` | `CR`, `MAINTENANCE_WORKER`, `ADMIN` |
| `users.status` | `ACTIVE`, `DISABLED` |
| `assets.status` | `ACTIVE`, `RETIRED` |
| `tickets.channel` | `STANDARD`, `QUICKFIX` |
| `tickets.priority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `tickets.status` | `OPEN`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `REJECTED_RESOLUTION`, `VERIFIED`, `CLOSED`, `CANCELLED` |
| `quickfix_categories.active` / `classrooms.active` | boolean |

`tickets.category` is a string chosen from configurable category codes at create time (QuickFix must be an active `quickfix_categories` row). Historical tickets keep the original code if a category is later deactivated. No FK, so policy rows can be retired without rewriting history.

## ER diagram

```mermaid
erDiagram
    roles ||--o{ users : "users.role"
    departments ||--o{ programs : contains
    programs ||--o{ sections : contains
    sections ||--o{ classroom_assignments : mapped
    classrooms ||--o{ classroom_assignments : mapped
    users ||--o{ cr_classroom_assignments : reports_for
    classrooms ||--o{ cr_classroom_assignments : assigned
    classrooms ||--o{ classroom_qr : tokens
    classrooms ||--o{ assets : contains
    classrooms ||--o{ tickets : located
    users ||--o{ tickets : reports
    assets |o--o{ tickets : optional
    tickets ||--o{ ticket_assignments : assigned
    users ||--o{ ticket_assignments : worker
    tickets ||--o{ ticket_events : history
    tickets ||--o{ attachments : files
    tickets |o--o{ notifications : about
    users ||--o{ notifications : receives
    users |o--o{ audit_log : actor

    roles {
        varchar code PK
        varchar label
    }
    users {
        bigint id PK
        varchar email UK
        varchar password_hash
        varchar display_name
        varchar role FK
        varchar status
        timestamp created_at
        timestamp updated_at
    }
    departments {
        bigint id PK
        varchar code UK
        varchar name
    }
    programs {
        bigint id PK
        bigint department_id FK
        varchar code
        varchar name
    }
    sections {
        bigint id PK
        bigint program_id FK
        varchar year_label
        varchar name
    }
    classrooms {
        bigint id PK
        varchar code UK
        varchar label
        varchar building
        varchar floor
        boolean active
    }
    classroom_assignments {
        bigint id PK
        bigint section_id FK
        bigint classroom_id FK
        date effective_from
        date effective_to
    }
    tickets {
        bigint id PK
        bigint classroom_id FK
        bigint reporter_id FK
        bigint asset_id FK
        varchar category
        varchar priority
        varchar channel
        varchar status
        varchar description
    }
```

## Indexes (common queries)

| Index | Query |
|-------|--------|
| `uk_users_email` | Login |
| `ix_classroom_assignments_classroom` / `_section` | Current room for a section; history by room |
| `uk_cr_classroom` | CR access check |
| `uk_classroom_qr_token` | QR resolve |
| `uk_assets_classroom_identifier` | Asset lookup in a room |
| `ix_tickets_status_created` | Admin queues |
| `ix_tickets_reporter` | CR “my tickets” |
| `ix_tickets_classroom` | Room history |
| `ix_tickets_channel_status` | QuickFix vs standard queues |
| `ix_ticket_assignments_worker` | Worker queue (`ended_at IS NULL`) |
| `ix_ticket_events_ticket` | Timeline |
| `ix_notifications_recipient` | Unread inbox |
| `ix_audit_entity` / `ix_audit_created` | Admin audit |

## Seed data

**Production migrations (`db/migration`):**

- `V3`: schema + `roles` catalog (not personal data).
- `V4`: org + classrooms + **MCA First Year A→205 … E→209** + starter QuickFix categories.

Changing a mapping is an admin data change (new `classroom_assignments` row, previous `effective_to` set). No Java constants for room numbers.

**Development only (`local` profile):**

- Optional fake users (`*@classfix.local`) and CR↔classroom rows, gated by `classfix.dev.seed-users`. No real names, phones, or campus emails.

## Migrations

| File | Purpose |
|------|---------|
| `V1__schema_meta.sql` | Flyway smoke table |
| `V2__users.sql` | Identity |
| `V3__domain_schema.sql` | Domain FKs, indexes, `roles` |
| `V4__classroom_seed.sql` | Configurable classroom mapping and org rows |

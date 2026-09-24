# Architecture decisions

## ADR-001: Split Next.js and Spring Boot

**Decision:** Separate frontend and backend processes.

**Why:** Matches the product requirement that the backend is the authority for auth, rules, and data. Avoids mixing JPA and React in one deployable.

## ADR-002: Cookie sessions, not browser JWTs

**Decision:** Spring Security session cookie + CSRF. No access tokens in `localStorage`.

**Why:** This is a first-party institutional web app. HttpOnly cookies reduce XSS token theft. CSRF is the corresponding control. A reverse proxy in production keeps SameSite workable.

**Rejected:** Fake frontend-only auth; hardcoded demo users in source.

## ADR-003: Classroom mappings are data

**Decision:** MCA First Year sections A–E → rooms 205–209 are Flyway/bootstrap **seed rows**.

**Why:** Administrators must reassign classrooms without code changes. Business services load assignments from the database.

## ADR-004: QuickFix is a ticket channel

**Decision:** Same `ticket` table, `channel` enum, stricter category config.

**Why:** One lifecycle, one audit trail, no duplicate modules.

## ADR-005: QR is context, not login

**Decision:** QR identifies a classroom token. The user must already be an authenticated, assigned CR.

**Why:** Campus-visible QR codes must not grant unauthenticated write access.

## ADR-006: Java 21 bytecode, Spring Boot 4.1.1

**Decision:** Compile with `--release 21`. Use Spring Boot **4.1.1** (Maven Central). Initializr still labels it `4.1.1.RELEASE`; Central uses `4.1.1`.

**Why:** Java 21 is the LTS target. Boot 4.1.1 is the current stable generator output. The host may run a newer JDK only as the compiler.

## ADR-007: In-app notifications first

**Decision:** Persist notifications in MySQL. No email until an SMTP configuration exists.

**Why:** Do not invent institutional mail capabilities.

## ADR-008: First admin from the environment

**Decision:** Create an ADMIN user at boot only when none exists and `CLASSFIX_BOOTSTRAP_ADMIN_EMAIL` plus `CLASSFIX_BOOTSTRAP_ADMIN_PASSWORD` are set.

**Why:** Operators need a way to get the first account without a public default password in source or migrations.

## ADR-009: Role is a catalog, not a join table

**Decision:** `roles` is a lookup table. `users.role` is a single FK/enum matching Spring Security.

**Why:** v1 does not assign multiple roles. A many-to-many `user_roles` table would require rewriting authentication without a product requirement.

## ADR-010: Ticket assignment history is a table; current assignee is the open row

**Decision:** `ticket_assignments` stores worker history. The current worker is `ended_at IS NULL`. Tickets do not also store `assignee_id`.

**Why:** Avoid two sources of truth for the same assignment. Worker queues join on the open assignment row.



# Realtime Database schema and access model

Every node below lists its purpose, owner, readers, writers, validation and retention. The corresponding rules live in `database.rules.json` (deny-by-default; no global `.read`/`.write`).

## Public content

### `/projects/{projectId}`, `/articles/{articleId}`, `/services/{serviceId}`, `/faqs/{faqId}`, `/announcements/{announcementId}`, `/legalDocuments/{documentId}`

- **Schema**: typed records (`src/types/index.ts`) with `status: "draft" | "published" | "archived"`, `slug` (projects/articles), `createdAt/updatedAt` server timestamps.
- **Owner**: studio staff.
- **Readers**: public via two mechanisms only — list queries ordered by `status == "published"` (query-guarded `.read`), and per-record reads where that record's `status` is `published`. Drafts and archived records are readable only by staff claims.
- **Writers**: `auth.token.admin == true` or `auth.token.role in ['owner','administrator','content']`.
- **Validation**: title/slug presence and length, status enum.
- **Retention**: indefinite; deletion only via admin CMS (audit-logged).

### `/slugIndex/{projects|articles}/{slug} → id`

- **Purpose**: slug → record id lookup for detail routes and collision detection (`findFreeSlug`).
- **Readers**: public (required for detail-page lookups; contains only slugs and ids, no content).
- **Writers**: staff claims.
- **Retention**: maintained automatically on create/update/delete.

### `/siteSettings/public`

- **Readers**: public. **Writers**: staff claims. Homepage intro, about intro, founder bio, process steps, contact email, social links.

## Identity and private user data

### `/users/{uid}`

- **Schema**: `{displayName, email, createdAt, accountStatus: "active"|"suspended"|"deactivated"}`.
- **Readers**: the user themself; owner/administrator claims.
- **Writers**: the user (create + displayName edits) with `accountStatus` and `email` immutable; admins via backend only. Users cannot grant themselves roles — claims live in tokens, not here.
- **Retention**: kept while the account exists; deletion requests processed via `/privacyRequests`.

### `/consents/{uid}/{pushId}` — append-only consent log

- **Schema**: `{category, status, policyVersion, at}` — categories: `terms`, `privacy-policy`, `age-eligibility`, `marketing`, `cookie-preferences`.
- **Readers**: self + admin. **Writers**: self, **create-only** (`.write: !data.exists()`); updates and deletes are impossible, including by the user.
- **Retention**: indefinite (legal evidence of consent).

### `/consentState/{uid}`

- **Purpose**: current preferences snapshot (terms/privacy versions, marketing flag, cookie choices).
- **Readers**: self + admin. **Writers**: self.

### `/sessions/{uid}/{sessionId}`

- **Schema**: `{sessionId, device, ip, createdAt, lastSeen}`. Written **only by the backend** (`/api/auth/event` on login/signup, trusted IP). Client writes are denied by rules; revocation goes through `/api/auth/sessions/revoke` and `/api/auth/sessions/revoke-others`.
- **Readers**: self + admin. **Writers**: backend only.
- **Retention**: owner may request removal via the revoke endpoint; periodic cleanup is a documented owner task.
- **Note**: removing a record does not terminate Firebase authentication on that device; only account-wide `revokeRefreshTokens` (revoke-others) does.

### `/securityEvents/{uid}/{eventId}`

- **Schema**: `{type, at, source: "client-unverified"|"backend", ip, userAgent, detail?}` — events posted by the browser are telemetry (`client-unverified`); authoritative events (lockout blocks, revocations, guardian decisions) are written by the backend (`source: "backend"`). Never contains credentials.
- **Readers**: self + staff claims. **Writers**: backend only (`.write: false` for all clients).
- **Retention**: security/support data; disclosed in the Privacy Policy with a defined purpose.

## Protection state (backend-only)

### `/loginProtection/{sha256(email)}`

- **Schema**: `{ips: {sha256(ip): {count, updatedAt, lockedUntil}}}` — keyed account+IP so an attacker cannot lock out third parties, with IP-hash rate limiting.
- **Readers/Writers**: none for clients (`.read: false`, `.write: false`). Only Functions via OAuth. Counters reset on verified login. **Retention**: cleared on successful login; stale entries harmless.

## Support system

### `/tickets/{ticketId}`

- **Writers**: users create-only (own `uid`, `status: "open"`); all subsequent updates (status, priority, assignment) are staff-only. Messages: create-only, ticket owner or staff.

- **Schema**: `{ticketId, uid, email, category, subject, description, priority, status, assignedAdmin, createdAt, updatedAt}`.
- **Readers**: ticket owner + staff claims. List reads by users require a query on `uid == auth.uid` (query-guarded).
- **Writers**: staff fully; owner limited to updates (no delete) for status/updatedAt on replies.
- **Retention**: owner policy; deletion is staff-only and audit-logged.

### `/ticketMessages/{ticketId}/{messageId}`

- **Schema**: `{uid, role: "user"|"admin", body, at, attachmentName?}`.
- **Readers**: ticket participants + staff. **Writers**: create-only; `role:"user"` messages must carry the author's own uid; `role:"admin"` requires staff claims.

### `/ticketNotes/{ticketId}/{noteId}` — internal admin notes

- Separated from `ticketMessages` because RTDB rules cannot filter list reads per child — this node is unreadable for non-staff, guaranteeing internal notes never reach users.

## Client portal

### `/clientAssignments/{assignmentId}`

- **Schema**: `{clientUid, projectId, title, status, overview, milestones[], updates[], deliverables[], feedback[], createdAt}`.
- **Readers**: the assigned client + staff. Users list-read via query `clientUid == auth.uid`; cross-client access fails.
- **Writers**: owner/administrator claims; clients may append `feedback` entries only (create-only, own assignment).

## Privacy operations

### `/privacyRequests/{requestId}`

- **Schema**: `{uid, email, type: "data-export"|"correction"|"deletion", status, detail, createdAt, updatedAt}`.
- **Readers**: requester + owner/administrator. **Writers**: requester create-only; staff for status transitions.
- **Retention**: until the request is completed and reviewed.

### `/adminAuditLogs/{logId}` — append-only

- **Schema**: `{actorUid, actorEmail, action, target?, detail?, at}`.
- **Readers**: owner/administrator. **Writers**: backend only (`.write: false` for all clients) via `POST /api/admin/audit`; the actor identity is taken from the verified ID token.

### `/guardianConsents/{requestId}` — backend-only

- **Schema**: `{uid, accountEmail, guardianEmail, guardianName, tokenHash, status: "pending"|"granted"|"refused", createdAt, expiresAt, decidedAt?}`.
- **Readers/Writers**: backend only (`.read: false`, `.write: false`). The raw consent token is never stored — only its SHA-256 hash. Requests expire after 14 days.
- **Purpose**: server-verified guardian consent. Activation of a `pending-guardian-consent` account happens only through the confirm endpoint, never through suspension management.

### `/setupState/owner`

- **Schema**: `{email, localId, provisionedAt}` — the one-time owner-provisioning slot.
- **Readers**: owner/administrator claims. **Writers**: backend only, through an ETag conditional PUT (atomic; a second provisioning attempt gets 409).

## Emulator testing

```bash
firebase emulators:start --only database
npm run test:rules
```

`tests/rules/database.rules.test.ts` runs 14 authorization cases (cross-user reads, self-role changes, draft visibility, append-only consents, ticket participation, internal-note isolation, client isolation, self-promotion) and self-skips when no emulator is running so CI never reports a fake pass.

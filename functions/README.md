# Cloudflare Pages Functions

Trusted backend for TECH_DEV52. These Functions are the only place where privileged operations run: ID-token verification, lockout enforcement, security-event writes, email delivery, and role management.

Cloudflare serves every file under `functions/` at the same path on the site (e.g. `functions/api/admin/setup.ts` → `POST /api/admin/setup`). No standalone server is used.

## Endpoints

| Endpoint | Auth | Purpose |
| --- | --- | --- |
| `POST /api/lockout/status` | none (email + IP) | Rate-limited (30/5 min/IP). Returns `{locked, until, attemptsRemaining}` for account+IP. |
| `POST /api/lockout/failure` | none (email + IP) | Rate-limited (20/5 min/IP). Records a failed attempt; locks for 3 h after 5 consecutive failures. |
| `POST /api/auth/event` | Firebase ID token | Rate-limited (60/5 min/uid+IP). Records security events + session records (server timestamp, `CF-Connecting-IP`), resets counters only after a verified login, enforces email verification, rejects suspended and pending-guardian-consent accounts, and blocks logins for locked accounts (`403 account-locked`). |
| `POST /api/auth/sessions/revoke` | Firebase ID token | Removes one of the caller's own trusted session records. Returns honest `semantics`: removing a record does not terminate Firebase authentication on that device. |
| `POST /api/auth/sessions/revoke-others` | Firebase ID token | Performs a genuine account-wide `revokeRefreshTokens` against the Firebase identity service and removes the caller's other session records. Every device is signed out within one hour. |
| `POST /api/email/ticket-confirmation` | ID token (ticket owner) | Ticket confirmation email. |
| `POST /api/email/ticket-reply` | staff claim | Reply notification to the ticket owner. |
| `POST /api/email/guardian-consent` | Firebase ID token (pending-guardian account) | Creates a consent request with a hashed single-use token (14-day expiry) in `guardianConsents`, and emails the guardian a link to the public `/guardian-consent` page. Returns 501 `email-not-configured` when no provider is set. |
| `POST /api/email/guardian-consent/confirm` | none (single-use token) | Guardian confirms or refuses consent. Validates request id, token hash (timing-safe), expiry and pending status. On consent: activates the account, records consent + audit. On refusal: account stays disabled; refusal audited. |
| `POST /api/email/test` | owner/administrator | Delivery self-test. |
| `POST /api/admin/setup` | `SETUP_SECRET` | One-time owner provisioning. Rate-limited (5/h per IP and per email), requires a verified email, claims an atomic slot via an ETag conditional PUT on `setupState/owner` (409 when already provisioned), and audits both success and denied attempts. |
| `POST /api/admin/role` | owner/administrator | Sets or clears role custom claims (preserving suspension state); revokes refresh tokens; audits via the backend. Owner role is protected: only an owner may grant, revoke or transfer it, only an owner may change an existing owner's role, and an owner cannot demote themselves — the last owner cannot be removed. |
| `POST /api/admin/suspend` | owner/administrator | Disables the account, revokes refresh tokens, updates status in RTDB. Existing role claims are preserved on suspend/reactivate; only the owner can reactivate; accounts pending guardian consent cannot be activated through this endpoint (409). Audited via the backend. |

All ID tokens are verified with `jose` against Google's `securetoken` JWKS (issuer `https://securetoken.google.com/<projectId>`, audience `<projectId>`). Client-supplied role, UID, email and IP fields are never trusted; IP addresses come only from the `CF-Connecting-IP` header provided by Cloudflare.

## Suspension enforcement

Every request that goes through `requireUser` is rejected when:

- the ID token carries a `suspended: true` custom claim, or
- the caller's `users/{uid}.accountStatus` in the Realtime Database is `suspended` (fail-closed: if the status lookup itself errors, the request is rejected), or
- the account is `pending-guardian-consent` (except the guardian-consent request endpoint, which explicitly allows it).

`isStaff` and `isOwnerOrAdmin` additionally return false for suspended identities. Realtime Database rules independently deny suspended and pending users access to their own protected data (`sessions`, `securityEvents`, `consents`, `consentState`, `tickets`, `ticketMessages`, `privacyRequests`, `clientAssignments`, and self-profile reads/writes), so protection does not depend on the backend alone.

**Honest token-expiry limitation:** Firebase ID tokens live up to about one hour. When an account is suspended, refresh tokens are revoked immediately (so no *new* token is issued with the old claims), and the RTDB status check blocks access at once even when a previously issued access token is still cryptographically valid. A suspended user's already-issued access token therefore remains technically valid for at most the remainder of its ~1-hour lifetime, but cannot reach any protected backend operation or RTDB resource because of the layered checks above.

## Audit integrity

Audit entries (`adminAuditLogs`) are generated **only inside the privileged operations themselves** — role change, suspension/reactivation, owner provisioning, account-wide token revocation and guardian-consent decisions. There is no endpoint that lets staff write arbitrary audit entries (the former `POST /api/admin/audit` was removed), and clients cannot write the node at all (rules `.write: false`). Security events posted by the browser via `/api/auth/event` are marked `source: "client-unverified"` and treated as telemetry; authoritative events written by backend operations are marked `source: "backend"`.

## Required environment variables

Set in **Cloudflare Pages → Settings → Environment variables (Production)**:

Plain variables (public identifiers):

- `FIREBASE_PROJECT_ID` — `tech-dev-52-web`
- `FIREBASE_DATABASE_URL` — the RTDB URL
- `FIREBASE_WEB_API_KEY` — the Firebase web API key (public by design)

Encrypted secrets:

- `SETUP_SECRET` — long random string; owner provisioning is disabled (501) without it
- `SERVICE_ACCOUNT_EMAIL` — service-account email
- `SERVICE_ACCOUNT_KEY` — full PEM private key (`\n` escapes accepted)
- `RESEND_API_KEY` (optional) — when absent, email endpoints return **501 email-not-configured** and never simulate delivery
- `EMAIL_FROM` (optional) — verified sender, e.g. `TECH_DEV52 <no-reply@techdev52.com>`

The service account needs **Firebase Authentication Admin** (claim management, disable, token revocation) and **Realtime Database Admin** (privileged writes to `securityEvents`, `sessions`, `loginProtection`).

## Privileged access model

- ID-token verification: `jose` + Google public keys (no firebase-admin — it does not run on Workers).
- RTDB writes: OAuth2 access token obtained by signing a JWT with the service-account key via WebCrypto, exchanged at `oauth2.googleapis.com/token`; REST calls to `<DB_URL>/<path>.json?access_token=…`. OAuth access bypasses RTDB rules — paths are hardcoded per endpoint, never client-supplied.
- Claim management: `identitytoolkit.googleapis.com/v1/projects/<projectId>/accounts:update` with `customAttributes`, `disableUser`, `revokeRefreshTokens`.

## Local checks

```bash
npx tsc -p functions   # strict typecheck (jose + @cloudflare/workers-types are devDependencies)
```

## Behaviour guarantees

- No endpoint accepts arbitrary database paths — every write path is derived from verified identity or constants.
- The former public `POST /api/lockout/reset` endpoint (including the `allIps` capability) was **removed**: lockout counters can only be cleared by the backend after a verified login, so an attacker cannot unlock an account or reset another account's counters.
- Lockout state is keyed by `sha256(email)` + `sha256(IP)`; raw emails and IPs are not stored in `loginProtection`.
- Security events never contain passwords, OTPs, tokens or session cookies.
- Session records (`sessions/{uid}/{sessionId}`) are written only by the backend; client writes are denied by database rules. Removing a session record removes the trusted activity record only — it does **not** terminate Firebase authentication on that device. Genuine termination requires the `revoke-others` endpoint (account-wide `revokeRefreshTokens`).
- Audit entries (`adminAuditLogs`) are written only by the backend with the actor identity taken from the verified ID token; client writes are denied by database rules.
- Failure responses distinguish "not configured" (501) from "failed" (5xx) — the UI never shows a fake success message.

## Rate limiting

Two layers:

1. **Shared KV limiter (optional but recommended).** If a Cloudflare KV namespace is bound as `RATE_LIMIT_KV`, every endpoint uses a shared fixed-window counter in KV instead of per-isolate memory. Honest caveat: KV is eventually consistent (reads may lag up to ~60 s), so this is best-effort sharing across isolates, not a strict global guarantee.
2. **Cloudflare WAF rate-limiting rule (authoritative baseline).** Configure a WAF rate-limiting rule on `/api/*` in the Cloudflare dashboard (the free plan includes one rate-limiting rule). This is the hard global cap and does not depend on application code.

Without the KV binding, the in-code limiter falls back to the per-isolate sliding window; the WAF rule is then the only cross-isolate enforcement.

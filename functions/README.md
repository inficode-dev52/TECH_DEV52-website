# Cloudflare Pages Functions

Trusted backend for TECH_DEV52. These Functions are the only place where privileged operations run: ID-token verification, lockout enforcement, security-event writes, email delivery, and role management.

Cloudflare serves every file under `functions/` at the same path on the site (e.g. `functions/api/admin/setup.ts` → `POST /api/admin/setup`). No standalone server is used.

## Endpoints

| Endpoint | Auth | Purpose |
| --- | --- | --- |
| `POST /api/lockout/status` | none (email + IP) | Returns `{locked, until, attemptsRemaining}` for account+IP. |
| `POST /api/lockout/failure` | none (email + IP) | Records a failed attempt; locks for 3 h after 5 consecutive failures. |
| `POST /api/lockout/reset` | none | Clears counters for an account (called after verified success). |
| `POST /api/auth/event` | Firebase ID token | Records security events + session records (server timestamp, `CF-Connecting-IP`), resets counters on login, rejects suspended accounts. |
| `POST /api/email/ticket-confirmation` | ID token (ticket owner) | Ticket confirmation email. |
| `POST /api/email/ticket-reply` | staff claim | Reply notification to the ticket owner. |
| `POST /api/email/test` | owner/administrator | Delivery self-test. |
| `POST /api/admin/setup` | `SETUP_SECRET` | Grants `{admin: true, role: "owner"}` to an existing account. |
| `POST /api/admin/role` | owner/administrator | Sets or clears role custom claims; revokes refresh tokens. |
| `POST /api/admin/suspend` | owner/administrator | Disables the account, revokes refresh tokens, updates status in RTDB. |

All ID tokens are verified with `jose` against Google's `securetoken` JWKS (issuer `https://securetoken.google.com/<projectId>`, audience `<projectId>`). Client-supplied role, UID, email and IP fields are never trusted; IP addresses come only from the `CF-Connecting-IP` header provided by Cloudflare.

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
- Lockout state is keyed by `sha256(email)` + `sha256(IP)`; raw emails and IPs are not stored in `loginProtection`.
- Security events never contain passwords, OTPs, tokens or session cookies.
- Failure responses distinguish "not configured" (501) from "failed" (5xx) — the UI never shows a fake success message.

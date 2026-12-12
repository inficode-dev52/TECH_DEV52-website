# TECH_DEV52

**LEARN. BUILD. DEPLOY.**

Production-oriented website and platform for TECH_DEV52, an independent digital technology studio founded by Kunal Jadhav. Built with React, TypeScript, Vite, Firebase (Authentication + Realtime Database + Storage), and Cloudflare Pages + Pages Functions.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript (strict), Vite, react-router-dom |
| Styling | Hand-written modern CSS design system (`src/styles/global.css`) |
| Animation | GSAP (hero typography), Framer Motion (component transitions), IntersectionObserver reveals |
| Identity | Firebase Authentication (email/password, verification, reset) |
| Data | Firebase Realtime Database with production security rules |
| Files | Firebase Storage — support-ticket screenshots only |
| Trusted backend | Cloudflare Pages Functions (`functions/`, JWT verification with `jose`) |
| Tests | Vitest unit tests + Firebase emulator rules tests |

## Project structure

```
├── public/               # static assets, _redirects, _headers, robots.txt
├── src/
│   ├── components/       # Layout, PageHeader, UI kit, inline SVG icon set
│   ├── features/
│   │   ├── admin/        # admin panel (overview, CMS, users, tickets, consents, security…)
│   │   ├── auth/         # login (with lockout countdown), signup, forgot password
│   │   ├── clients/      # client portal
│   │   ├── privacy/      # privacy centre + cookie consent
│   │   ├── projects/     # portfolio collections and detail pages
│   │   ├── support/      # support ticket system (user + staff views)
│   │   └── users/        # user dashboard (profile, security, privacy)
│   ├── hooks/            # useAuth (custom-claim roles), useSeo, useScrollReveal
│   ├── lib/              # firebase init, config, api client, validation, slug, format, lockout policy
│   ├── pages/            # public pages (home, about, founder, services, journal, legal, status…)
│   ├── services/         # auth, database, consent, security, tickets, storage, admin
│   ├── styles/           # design system
│   └── types/            # shared TypeScript types
├── functions/            # Cloudflare Pages Functions (trusted backend)
├── firebase/             # database.rules.json, storage.rules, schema documentation
├── scripts/              # sitemap generation
└── tests/                # unit tests + emulator-gated rules tests
```

## Local development

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # strict TypeScript across src + tests
npm test           # unit tests (30 tests)
npm run build      # typecheck + production build + sitemap
```

The frontend works against the live Firebase project immediately; content nodes start empty, so public lists show honest empty states until the owner publishes content in `/admin`.

## Firebase configuration

The public web config lives in `src/lib/firebase.ts` (single initialization) and is duplicated in `.env.example` as `VITE_` variables. These values identify the project — they are **not** secrets. Real authorization comes from:

1. `firebase/database.rules.json` — deny-by-default RTDB rules
2. `firebase/storage.rules` — ticket attachments only
3. Custom claims (`{admin: boolean, role: "owner" | "administrator" | "support" | "content"}`) verified in rules and Functions
4. Cloudflare Pages Functions for privileged operations

### Manual Firebase Console actions required (one time)

1. **Authentication → Sign-in method**: enable **Email/Password**.
2. **Authentication → Settings → Authorized domains**: add your Cloudflare Pages domain (and custom domain).
3. **Realtime Database → Rules**: deploy the rules (below).
4. **Storage**: create the default bucket, then deploy `firebase/storage.rules`. Keep `VITE_SUPPORT_ATTACHMENTS_ENABLED=false` until this is done.
5. **App Check**: register the web app (reCAPTCHA v3 / Enterprise) and enable enforcement for Database and Storage when ready.
6. **Service account**: create a service account with *Firebase Authentication Admin* + *Realtime Database* roles, download its JSON key **locally only** — the PEM goes into a Cloudflare secret, never into the repo.

### Deploying security rules

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only database,storage
```

`firebase.json` maps `database.rules.json` and `storage.rules` inside `firebase/`. Test the rules against the emulator first:

```bash
firebase emulators:start --only database
npm run test:rules     # 14 rules tests; skips automatically if no emulator is running
```

See `firebase/DATABASE_SCHEMA.md` for the full node-by-node schema: owner, readers, writers, validation and retention per node.

## Owner provisioning (never public signup)

1. Sign up normally through `/signup` (creates a standard user).
2. Set the `SETUP_SECRET` Cloudflare secret (long random string).
3. Call the setup endpoint once — it grants the `owner` claim to an **existing** account:

   ```
   curl -X POST https://<your-domain>/api/admin/setup \
     -H 'content-type: application/json' \
     -d '{"setupSecret":"<SETUP_SECRET>","email":"you@example.com"}'
   ```

4. Sign out and sign in again to receive the claim, then use `/admin/settings` to send a test email and review the deployment checklist.

Public signup never grants admin access; roles exist only as signed custom claims set by the backend.

## Cloudflare Pages deployment

1. Push this repo to GitHub and create a **Pages** project from it (framework preset: Vite, build `npm run build`, output `dist`).
2. Functions from `functions/` deploy automatically.
3. Set **environment variables** (Production):

   Public variables (plain):
   - `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_URL`, `FIREBASE_WEB_API_KEY`
   - `VITE_FIREBASE_*` values from `.env.example`, `VITE_SITE_URL`, `VITE_SUPPORT_EMAIL`, `VITE_SUPPORT_ATTACHMENTS_ENABLED`

   Secrets (encrypted):
   - `SETUP_SECRET`, `SERVICE_ACCOUNT_EMAIL`, `SERVICE_ACCOUNT_KEY`, optional `RESEND_API_KEY`, `EMAIL_FROM`

4. `public/_headers` and `public/_redirects` ship security headers and the SPA fallback.

### What the Functions do

- `POST /api/lockout/status` / `failure` — backend-enforced lockout: 5 consecutive failures per account+IP → 3-hour lock, stored server-side with **concurrency-safe compare-and-set counters** (ETag conditional writes). IP comes only from `CF-Connecting-IP`. Both endpoints are rate-limited. There is **no public reset endpoint** — counters are cleared only by the backend after a verified login. Honest scope: the lockout gates this website's account features and is re-checked on every sign-in processed here; it cannot block requests made directly to Firebase's authentication service (Firebase applies its own abuse protections).
- `POST /api/auth/event` — verifies the Firebase ID token, records security events and session records with server timestamps and trusted IP; enforces email verification (signup/verification/password-reset allowed unverified); rejects suspended and pending-guardian-consent accounts; resets failure counters on successful login only.
- `POST /api/auth/sessions/revoke` / `revoke-others` — trusted session revocation. `revoke` removes one own record (honest semantics: record removal ≠ session termination); `revoke-others` performs a genuine account-wide `revokeRefreshTokens` plus record cleanup.
- `POST /api/email/*` — transactional email via Resend, including the guardian-consent request for under-18 registrations. Guardians confirm or refuse through a single-use, 14-day link to the public `/guardian-consent` page; only that server-verified confirmation (processed by the backend) activates a pending account. If the provider is not configured the API returns **501 with a clear message** — delivery is never simulated.
- `POST /api/admin/setup` — one-time owner provisioning: `SETUP_SECRET` (timing-safe), rate-limited, requires a verified email, atomic `setupState/owner` slot (409 when taken), audited success and denials.
- `POST /api/admin/role` / `suspend` — verified-caller-only claim management and account suspension (disable + refresh-token revocation + status write); both audited inside the privileged operation itself. Owner privileges are protected: only an owner can grant, revoke or transfer the owner role, only an owner can change an existing owner's role, and the last owner cannot be removed. Accounts pending guardian consent cannot be activated through the suspend endpoint. Suspension is enforced on every backend request (token claim + RTDB status check, fail-closed) and by database rules.

See `functions/README.md` for details.

## Testing

```bash
npm test           # 30 unit tests: slugs, validation, secret detection, lockout policy, formatting
npm run test:rules # 14 RTDB rules tests (requires a running database emulator)
npm run build      # full typecheck + build gate
```

Known untested areas (would require a live Firebase project + browser automation): real signup/login flows, live ticket conversations, actual email delivery, and Production Cloudflare Functions. These are documented as requiring external setup — nothing is claimed as passing without execution.

## Security notes

- No passwords, tokens, OTPs or session cookies are ever logged; ticket text is screened for secret-like content.
- Users cannot modify lockout records, security events, or roles — enforced by RTDB rules (`.write: false` on `loginProtection`/`securityEvents`), not just UI.
- Internal ticket notes live in a separate `ticketNotes` node that users cannot read (RTDB cannot filter list reads per child, so notes are physically separated).
- Sessions listed in the dashboard are records in the RTDB with server-side IP capture. Firebase's browser session persistence is **not** an HttpOnly cookie session — this limitation is disclosed in the dashboard UI.
- Anonymous cookie preferences are stored in `localStorage` only after explicit choice; optional categories never run before consent.

## Troubleshooting

- **Login says "locked"** — the backend lockout is active; wait for the countdown or use password reset.
- **Admin pages say "Access denied"** — your account lacks the custom claim; sign out/in after provisioning, or verify claims with `/admin/settings`.
- **Attachment upload fails** — `VITE_SUPPORT_ATTACHMENTS_ENABLED` is false or Storage rules are not deployed.
- **Emails not arriving** — check `RESEND_API_KEY`/`EMAIL_FROM`; the API returns 501 when unconfigured rather than pretending.
- **Empty public pages** — publish content from `/admin`; the site renders honest empty states until then.

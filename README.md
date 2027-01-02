# CarzBot

CarzBot searches vehicle parts in English and Egyptian Arabic. A model name, a manufacturer listing and a customer report have different meanings. The UI preserves those distinctions even when the same identifier occurs in several sources.

## Private owner review

[Research sources and operator steps](SOURCE_REVIEW.md) · [Staging source dashboard](http://localhost:3000/admin/sources)

On the configured Windows PC, use [the staging instructions](OWNER_REVIEW.md) and [the latest results](JAN2_REVIEW.md). The local staging launcher pins both database clients, isolates job controls and binds to the loopback interface. Check the environment marker before signing in. Do not run database setup on the existing installation.

## Local setup

Use Node 22.15 or later and npm. Run `npm ci`, copy `.env.example` to `.env.local`, then set a separate staging database and a random, stable `AUTH_SECRET` of at least 32 characters. Use `AUTH_URL=http://localhost:3000`. Keep credentials and source downloads out of Git.

For an empty isolated Neon branch, run `npm run db:setup`. That runs extension setup, Drizzle migrations, then the ordered SQL patches. For an existing branch already through 0012, review and apply `npm run db:sql:post -- 0013`, then `npm run db:sql:post -- 0014` and `npm run db:sql:post -- 0015`. Engine patches are separate. See [deployment](DEPLOYMENT.md). Skip patches already applied. Each numbered patch runs in one transaction. A web build never migrates or seeds a database. For a new staging administrator, follow [the private setup guide](OWNER_REVIEW.md). The CLI reads a private email and bcrypt hash and refuses to promote existing accounts by default. New public accounts are viewers.

Run `npm run dev -- --hostname 127.0.0.1` and visit [localhost](http://localhost:3000). Use the exact same origin for login and search.

## Configuration and authentication

| Setting | Purpose |
| --- | --- |
| DATABASE_URL | Server-only Neon Postgres URL. Use separate branches per environment. |
| AUTH_URL and AUTH_SECRET | Canonical origin without a path and a stable secret for cookies and private rate limits. Use the real HTTPS site on Vercel. |
| AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, GOOGLE_OAUTH_READY | Enable the last flag only after registering the exact origin plus `/api/auth/callback/google` in [Google OAuth](https://authjs.dev/getting-started/providers/google). Existing password accounts cannot be linked by matching an email alone. |
| SMTP_HOST, SMTP_PORT | Local Mailpit only, e.g. 127.0.0.1 and 1025. Do not set SMTP_HOST on Vercel. |
| RESEND_API_KEY and EMAIL_FROM (legacy SIGNUP_FROM) | For hosted registration and recovery use a verified [Resend](https://resend.com/docs/send-with-nextjs) sender. A valid configuration still requires a real delivery test. |
| NEON_BRANCH | Set to the actual isolated staging branch name for imports and tests. Verify the URL separately. |

Password registration verifies mailbox ownership before account creation. Reset is restricted to verified viewer accounts. One-use tokens expire, and resetting the password revokes older sessions. Use the exact preview hostname for a preview origin and separate preview credentials. Keep OAuth and mail disabled on previews without their own approved callbacks and sender.

## Catalog and release checks

CarzBot reads the active Egyptian directory and part applications from the carzbot_v2 schema. Use a staging clone. The application migrations alone do not populate a catalog.

1. Run `npm run check:runtime` for authentication and catalog prerequisites, then `npm run catalog:coverage` for a report of explicit vehicle links. Free-text fitments require separate review.
2. Verify a fresh PostgreSQL 18 backup and restore before data changes. Preview `node --env-file=.env.local scripts/quarantine-review.mjs` followed by `node --env-file=.env.local scripts/stage-reviewed.mjs`. Both roll back by default. Review the quarantine first if a replacement conflicts with an existing entry. Only the explicit `--apply-staging` option commits to the pinned staging branch. Recheck after each operation.
3. Run `npm run test:search`, `npm run test:research`, `npm run check` and `npm run test:catalog`. The catalog test fails for missing evidence or an unmet coverage or safety rule.
4. For the pinned staging database, run `npm run staging:build` then `npm run staging`. In a second terminal run `npm run test:smoke` for the guest, admin access and fitment checks.
5. Run the integrated audit in PowerShell. Keep both staging settings together. Both audits default to loopback and the database gate defaults to staging. These tests create guest search events.

```powershell
$env:CARZBOT_AUDIT_BASE = 'http://127.0.0.1:3000'
$env:CARZBOT_AUDIT_TARGET = 'staging'
python -X utf8 scripts/release-gate-audit.py
```

See the [current audit](PROJECT_AUDIT.md), [access matrix](ACCESS_MATRIX.md), [deployment guide](DEPLOYMENT.md) and [release report](CarzBot_Release_Candidate_SignOff_Report.md) for the outstanding checks.

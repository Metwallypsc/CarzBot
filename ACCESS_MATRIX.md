# CarzBot access verification

Snapshot on 1 January 2027 UTC. Production inspection was read-only. Development ran against the dedicated staging branch. Permission reports describe observed operations, with no trial releases or permission changes. Keep account identifiers in the private consoles.

| Resource | Purpose | Connection | Authentication | Available permissions | Missing or untested | Readiness | Required action |
|---|---|---|---|---|---|---|---|
| GitHub Metwallypsc/CarzBot | Source, reviews, CI | VERIFIED | VERIFIED | WRITE, pull, push dry run, repository scope, PR listing, Actions read | Admin and maintain absent. PR creation inferred from role and scope, no PR sent | PARTIAL ACCESS | Owner should protect master and require CI |
| Vercel | Production web | VERIFIED | VERIFIED | CLI inspect, deployment list, project settings and variable names | Deploy untested by design | PARTIAL ACCESS | Configure isolated preview environment before preview tests |
| Oracle VPS | Engine | VERIFIED | VERIFIED | SSH with known host, Ubuntu sudo, Docker, logs and service inspection | None for inspection | VERIFIED | Reconcile worker files before rollout |
| Prefect | Scheduling | VERIFIED | VERIFIED | Internal API via authenticated host, protected API health HTTP 200, deployment and flow history | No schedule edits | VERIFIED | Keep schedules running |
| Caddy, Redis bridge, Typesense | HTTPS, caching, index | VERIFIED | VERIFIED | Public health, private index listing, authenticated Redis ping via bridge | No production writes tested | VERIFIED | Compare index at each release |
| Neon staging and main | Auth, search, catalog | VERIFIED | VERIFIED | Distinct PostgreSQL 18 endpoints, 30 readable tables per endpoint at baseline, write grants, public schema creation and tested staging DDL | No production DDL tested | VERIFIED | Keep branch credentials separate |
| Local staging | Owner review | VERIFIED | VERIFIED | Loopback server and staging-only Neon DDL, authentication, analytics and catalog | No hosted preview, mail or worker | VERIFIED | Run CarzBot Staging.cmd after a restart |
| Application admin | Business controls | VERIFIED | VERIFIED | Temporary staging admin and viewer exercised login, sessions, API denial and logout. Confirmed synthetic linked viewer promotion invalidated stale session | Permanent owner identity unassigned at audit time | PARTIAL ACCESS | Run CarzBot Admin Setup.cmd privately. See OWNER_REVIEW.md |
| Production administrator | Business controls | VERIFIED | MISSING ACCESS | No administrator observed in the read-only role count | Owner identity and separate deployment approval | BLOCKED | No production changes during this phase |
| AWS project user, us-east-1 | Bronze and media | VERIFIED | VERIFIED | STS, head and list both S3 buckets, backup read and SHA verification | Denied inventory, cost, lifecycle, versioning | VERIFIED | Keep workload scoped |
| AWS default profile | Inventory | VERIFIED | VERIFIED | STS in same account, EC2, RDS, ECS, Lambda, CloudWatch, CodePipeline, S3 configuration and cost reads | Cost attribution per application unverified | PARTIAL ACCESS | Use project tags and review billing in console |
| Google and credentials | Authentication | VERIFIED | PARTIAL ACCESS | Live provider discovery, real authorization redirect with expected localhost callback, credential login exercised | End-to-end Google callback untested | PARTIAL ACCESS | Test with an approved interactive account on registered origin |
| Resend | Verification and reset | VERIFIED | PARTIAL ACCESS | Domain listing returned restricted_api_key with HTTP 401. Key is sending-only | Sender missing locally, SMTP override takes precedence, delivery untested | BLOCKED | Configure sender privately. No full-access key required for a delivery test |
| S3 media and CloudFront | Images | VERIFIED | VERIFIED | Distribution matches configured CDN, sample HEAD 200 | No writes requested | VERIFIED | Retain the CDN during testing |
| AutomotiveDataset | External catalog | VERIFIED | PARTIAL ACCESS | Documented Toyota catalogs request returned HTTP 403 PLAN_RESTRICTED | Parts Catalogue entitlement unavailable, paid requests untested | BLOCKED | Confirm existing plan or provide a licensed export. No purchase |
| US NHTSA vPIC | Public VIN fallback | VERIFIED | NOT APPLICABLE | Public makes endpoint 200 | No authenticated scope required | VERIFIED | Keep fallback tests |
| Local SMTP | Development delivery | BLOCKED | NOT APPLICABLE | Configured loopback transport | No listener on configured port | BLOCKED | Run the approved local mail catcher for delivery tests |
| VehiclesDB | Local key file | NOT APPLICABLE | NOT APPLICABLE | No active integration or trusted endpoint identified | Credential not transmitted | NOT APPLICABLE | Confirm ownership before enabling any future connector |
| Apache and Nginx | Reverse proxy | NOT APPLICABLE | NOT APPLICABLE | Caddy serves this host | None | NOT APPLICABLE | None |

Use Git Credential Manager, Vercel CLI login, SSH key agent, AWS profile/SSO and Neon console connection settings for reauthentication. Never send keys in tickets or chat. Rotate dependent secrets together after validation. Rotating AUTH_SECRET invalidates sessions and guest signatures.

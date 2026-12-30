# CarzBot Egypt — Production Commercial Launch Checklist (Human-Only External Actions)

All engineering, data verification, security hardening, and deployment workstreams (`WS-0`–`WS-8`) are automated and verified. The **6 external billing, DNS, domain, and commercial partner actions** below require account-owner approval/billing and cannot be faked or bypassed in code:

---

## 1. Custom Domain + Resend SPF/DKIM/DMARC Verification (Enables Public Email Signup & Password Reset)
1. Purchase your production domain (e.g., `carzbot.eg` or `carzbot.com`).
2. Connect the domain to Vercel Project **`carzbot-vgv-demo`** (Vercel Dashboard -> Settings -> Domains).
3. In **Resend** (`https://resend.com/domains`), click **Add Domain**, add your domain, and publish the generated DNS records at your registrar:
   - `TXT` (DKIM): `resend._domainkey.<YOUR_DOMAIN>`
   - `MX` + `TXT` (SPF): `send.<YOUR_DOMAIN>`
   - `TXT` (DMARC): `_dmarc.<YOUR_DOMAIN>` -> `v=DMARC1; p=quarantine; rua=mailto:dmarc@<YOUR_DOMAIN>`
4. Once Resend shows **Verified**, update Vercel Production Environment Variables (`carzbot-vgv-demo`):
   - `AUTH_URL=https://<YOUR_DOMAIN>`
   - `SIGNUP_FROM=CarzBot <noreply@<YOUR_DOMAIN>>`
   - Remove `ALLOW_RESEND_SANDBOX` if present.
5. Update Google Cloud Console OAuth Authorized Redirect URI to `https://<YOUR_DOMAIN>/api/auth/callback/google`.
6. Redeploy and verify E2E with a non-Google email: `/register` -> verification email -> `/register/confirm` -> `/login` -> `/reset` -> `/reset/confirm`.

---

## 2. Upgrade Vercel Hobby -> Vercel Pro (\$20/mo) & Retire Orphan Project
1. **Commercial Compliance:** Vercel Hobby prohibits commercial usage. Upgrade team/project **`carzbot-vgv-demo`** to **Vercel Pro (\$20/month)** before opening public commercial traffic.
2. **Retire Stale Orphan Deployment:** In Vercel Dashboard, delete (or 301-redirect to your production domain) the obsolete project serving **`https://carzbot.vercel.app`** so no user ever hits its legacy `"modelDirectory":"migration_required"` state.

---

## 3. Bootstrap Live Production Admin Account
Production `public.users` currently has `0` `role='admin'` users. Run the idempotent CLI bootstrap script (Staging first, then Production):

```powershell
# Option A: Promote an existing Google/email owner account (recommended — zero password stored)
$env:ADMIN_EMAIL = "your-owner-email@domain.com"
node --env-file=.env.local scripts/bootstrap-admin.mjs --target=staging --promote-existing
node --env-file=.env.local scripts/bootstrap-admin.mjs --target=prod --promote-existing

# Option B: Create/update an email+password admin account
$env:ADMIN_EMAIL = "admin@yourdomain.com"
$env:ADMIN_PASSWORD = "<STRONG_16_CHAR_PASSWORD>"
node --env-file=.env.local scripts/bootstrap-admin.mjs --target=staging
node --env-file=.env.local scripts/bootstrap-admin.mjs --target=prod
```
Verify login live at `https://carzbot-demo.vercel.app/admin` (or your custom domain).

---

## 4. Wire Telegram Backup Failure Alerting
1. Create a Telegram bot via `@BotFather` and obtain your bot token + private admin chat ID (or Slack/Discord webhook URL).
2. Add `BACKUP_ALERT_WEBHOOK_URL` to `/opt/carzbot-engine/.env` on the VPS.
3. Test firing an alert cleanly:
   ```bash
   ssh -i "C:\Users\abdal\.ssh\oracle-carzbot.key" ubuntu@207.211.186.51 \
     "docker exec \$(docker ps --format '{{.Names}}' | grep -i worker | head -1) python3 /app/flywheel_and_backup.py --test-alert"
   ```

---

## 5. Migrate Off Oracle 30-Day Trial Before Jan 15, 2027 (Trial Cliff: Jan 22, 2027)
Provision a predictable permanent VPS (**Hetzner CX22/CX32 ~\$5–\$8/mo** or **DigitalOcean 4 GiB \$24/mo**) and run the prepared zero-downtime migration script & checklist:
- Guide & script: [infra/permanent-vps-migration/README.md](../infra/permanent-vps-migration/README.md) & [migrate-to-permanent-vps.sh](../infra/permanent-vps-migration/migrate-to-permanent-vps.sh)
- Update `ORACLE_BRIDGE_URL` / `TYPESENSE_URL` in Vercel Prod env vars once Caddy TLS is live on the new host.

---

## 6. Onboard Real Verified Egyptian Spare-Parts Suppliers (Commercial Layer)
Currently search cards display transparently labeled **Indicative Egypt Market Price Ranges (EGP, Dec 2026)** with a merchant signup link. To activate live shop quotes with 1-tap WhatsApp ordering:
1. Vet 3–5 trusted Cairo/Alexandria spare-parts merchants (El-Tawfikia, Gesr El-Suez, Nasr City, Maadi, Mohandessin, Alexandria).
2. Add each verified merchant in `/admin/offers` (`public.suppliers` + `public.carzbot_supplier_offers` via bulk CSV upload matching OEM/MPN automatically via `resolveV2PartGroupId()`).

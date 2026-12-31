# CarzBot owner setup

Keep commercial traffic off while release checks fail. The first two tasks require no purchase. Never send passwords, tokens, private keys or personal addresses in chat.

## 1. Set up your test admin

On Windows, double-click **CarzBot Admin Setup.cmd** in the project folder. You can also open **Terminal → New Terminal** in VS Code, choose PowerShell and run the following command from the project.

```powershell
powershell.exe -NoProfile -File .\scripts\setup-admin.ps1
```

Enter your own email and a new password twice in the hidden prompts. Save the password in your password manager. The helper hashes it locally and provisions **staging only**. Existing passwords remain unchanged. If the address already belongs to someone, verify ownership before any promotion.

Run `npm run start` after a successful build and open [the local admin login](http://localhost:3000/admin/login). Check the agent dashboard and sign out. Report only whether it worked.

For the release engineer, after staging approval supply a separate production credential through private environment variables `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH` (bcrypt cost 12–15). Run `node --env-file=.env.local scripts/bootstrap-admin.mjs --target=prod --confirm-prod`. A verified existing account can instead use `--promote-existing`. Confirm live login and sign out.

## 2. Get backup alerts on Telegram

1. Open the verified [BotFather](https://t.me/BotFather), send `/newbot`, choose a name and a username ending in `bot`. Keep the token private. Use a dedicated alert bot. [Telegram tutorial](https://core.telegram.org/bots/tutorial)
2. Open the bot and press **Start**. Wait for the [Prefect dashboard](https://ops.207-211-186-51.sslip.io) to show no running jobs. The helper briefly restarts the worker only after your confirmation.
3. From the project in PowerShell, copy the helper and start a private session.

```powershell
$oracle = 'ubuntu@207.211.186.51'
$identity = Join-Path $HOME '.ssh\oracle-carzbot.key'
scp -o StrictHostKeyChecking=yes -i $identity .\scripts\setup-alert.py "${oracle}:setup-alert.py"
ssh -t -o StrictHostKeyChecking=yes -i $identity $oracle 'python3 setup-alert.py'
```

4. Paste the token only at the hidden prompt. Send a private phrase of 16 or more characters to the bot and enter it in the terminal. Type YES only after receiving the first test. Confirm the second message from the worker arrives. Otherwise leave delivery marked unverified.

## 3. Authorize billing and configure the domain

1. Choose and buy a domain you control. In [Vercel](https://vercel.com/dashboard), select the team owning **carzbot-vgv-demo**. Under **Settings → Billing** review [Pro](https://vercel.com/docs/plans/pro), authorize the upgrade and set a spend alert. Save the invoice for the cost report.
2. Open project **Settings → Domains → Add Existing**. Enter the domain and copy the exact record type, host and value displayed into the registrar's DNS editor. Wait for valid HTTPS. [Vercel instructions](https://vercel.com/docs/domains/working-with-domains/add-a-domain)
3. Add the sending domain in [Resend](https://resend.com/domains). Copy the generated DKIM record and sending subdomain MX and SPF TXT records exactly. Keep existing mailbox MX records. Avoid duplicate SPF records. If DMARC is absent, add TXT host `_dmarc` with value `v=DMARC1; p=none`. Keep existing stronger policies. Click **Verify** and wait for sending verification. [Resend guide](https://resend.com/docs/dashboard/domains/introduction)
4. In **Settings → Environment Variables → Production**, set `AUTH_URL` and `NEXT_PUBLIC_SITE_URL` to the full HTTPS origin. Set `EMAIL_FROM` to `CarzBot <noreply@YOUR_VERIFIED_DOMAIN>`. Set `SIGNUP_FROM` identically while the old build is in service. Supply `RESEND_API_KEY` privately. Remove a conflicting production `SMTP_HOST`. Add the new origin followed by `/api/auth/callback/google` to the Google OAuth redirect list.
5. After staging passes, redeploy. Use an external non-Google mailbox you own to register, verify, sign in, sign out and reset the password. Verify the old password fails and the new one succeeds.
6. Confirm ownership of the project serving `carzbot.vercel.app`. Preserve rollback and permanently redirect it to the approved origin, retaining paths and queries. Verify the redirect before retiring the project.

## 4. Arrange hosting and shop partners

Provision a permanent Ubuntu VPS before **15 January 2027**. Add only your SSH public key. Follow the [migration runbook](../infra/permanent-vps-migration/README.md).

Invite 3–5 Cairo or Alexandria shops yourself. Obtain consent for the public business contact, manufacturer, MPN, condition, price in EGP, stock, quotation date, expiry and return terms. Verify each quote against a dated supplier record. Test the offers interface and WhatsApp destination on staging without sending an order. Publish only after approval.

# Owner review on Windows

## Open staging

1. On this computer open [the health check](http://localhost:3000/api/health). Look for the word `staging` in the environment field. Never enter credentials on a different site. The loopback server is intentionally unavailable on other devices.
2. If the page is offline, open the project folder in Downloads and double-click **CarzBot Staging.cmd**. Keep the window open until you finish. Wait for Next to say Ready. Refresh the health check.
3. **An administrator already exists on this staging database.** Open [Admin sign-in](http://localhost:3000/admin/login) and enter the credentials you set privately. A server restart requires a fresh sign-in. If you used Google, use the linked account on the public login page. You can skip setup.
4. Only if you need a separate new, password-based administrator, double-click **CarzBot Admin Setup.cmd**. Enter an email you control that is unused on staging. Press Enter to submit the address, then Enter again at the choice prompt. Enter a new unique password twice, at least 12 characters and at most 72 UTF-8 bytes. Inputs are hidden. This workflow trusts the operator with local database access. It does not send verification mail.
5. For new setup, wait for **admin role verified**. Open [Admin sign-in](http://localhost:3000/admin/login). Use those credentials. Open [business reporting](http://localhost:3000/admin), [acquisition](http://localhost:3000/admin/data) and [evidence review](http://localhost:3000/admin/evidence).
6. To leave, use **تسجيل الخروج**. Restarting local staging also invalidates its sessions.

## If you prefer your verified Google login

1. Use [the public login page](http://localhost:3000/login) and select Google. Complete Google's own prompts. Do this before creating a password account with the same address. Account linking by email is intentionally disabled.
2. If Google reports a redirect mismatch, open Google Cloud Console, select the project that owns this OAuth client, then Google Auth Platform → Clients → the existing web client. Add `http://localhost:3000/api/auth/callback/google` under Authorized redirect URIs, keep the production entry, and save. If Google restricts testing, add your address to the project's test users under Audience.
3. Open **CarzBot Admin Setup.cmd**, enter that exact verified address, type **GOOGLE** in capitals and repeat the same address. Only a linked viewer can newly receive this grant. Earlier sessions are invalidated.
4. Sign in again with Google on the public login page, then open [Admin](http://localhost:3000/admin). A pre-existing password-only viewer cannot use this promotion route. Use a separate unused owner mailbox for the private password workflow.

## Check the work

- Open [research sources](http://localhost:3000/admin/sources) to compare candidate numbers, page references and connection status. [Refresh and optional Page setup](SOURCE_REVIEW.md).

- Open **نظرة عامة**. Select 7, 14, 28 or 90 days, or enter dates and press **تطبيق**. Change the chart metric, select a report and use **تصدير CSV**. The account and search totals refer to the whole selected period. Device, country and channel affect activity only. The live panel covers 30 minutes. The default view counts actions without tracking individual visitors. **أرشيف الجمهور** shows only earlier opt-in history. Staging includes automated browser searches, clicks and temporary-account activity. Do not use these values as customer KPIs.
- Under **إدارة البيانات** check the unique identities bar, part-number links, applications, last import and the dated source snapshot. Staging has no production schedulers.
- From **قطع الغيار**, click **مراجعة الأدلة** beside a part. Alternatively open **التحقق من القطع**, select the part type, filter **أدلة ناقصة**, choose a group and expand vehicle applications. Inspect each publisher and application manually. To verify, supply two approved product URLs, confirm the full fitment comparison, give a reason and save. A decision is retained indefinitely in review history. Use the conflict option for contradictory evidence. The decision never activates a group.
- Search for `P 83 106`. The result identifies the Brembo product and gives the sources without a vehicle claim. Compare with `فلتر هواء بي واي دي F3` and `مساعدين امامي بي واي دي F3`. Read the years, engine and side before assessing the result.

## Provider actions only if those services are needed

**Email**

1. Sign in to Resend, open Domains, and check the intended sender domain. For a pending domain, add only the DNS records supplied by Resend at the existing DNS host, then choose Verify.
2. Under API Keys, check that the sending key covers this domain. The observed [sending-only restriction](https://resend.com/docs/dashboard/api-keys/permissions) prevents domain listing. Granting full access is unnecessary. Rotate to a new sending-only key if revoked or scoped to a different sender.
3. Create an ignored local file `.env.delivery.local` using a private editor. Set `RESEND_API_KEY`, `EMAIL_FROM`, `CARZBOT_TEST_RECIPIENT` to one approved mailbox you control, and `CARZBOT_TEST_RUN` to a new 8–60 character alphanumeric run name. Omit SMTP settings. Do not send the file or its values in chat.
4. In the project folder, open PowerShell and run `node --env-file=.env.delivery.local scripts/check-email.mjs`. Confirm ready is true. If you want to send one real message, run `node --env-file=.env.delivery.local scripts/check-email.mjs --send-one`. Use the same run name to retry an uncertain request. Check both the Resend delivery log and inbox. The regular staging launcher disables outbound mail.

**Parts data**

1. Open AutomotiveDataset's account dashboard and inspect the current key's entitlement for [Parts Catalogue](https://automotivedataset.com/developers/parts-catalogue). Ask support whether the existing plan includes Toyota catalog models. Do not upgrade automatically.
2. If access already exists, store the correctly scoped key in the approved private secret store under `AUTOMOTIVE_DATASET_API_KEY`. Confirm the permitted requests and usage allowance before any credit-consuming retest. Otherwise keep this connector disabled and use a licensed file export.
3. For new supply, put provider-approved CSV or JSON files with their license, catalog version, revision date and publisher details in the ignored `.local/data` folder. Preserve the supplied codes, years, engines, dimensions, installation side and exact source URLs. Never paste credentials into a CSV.

**What the data supplier needs to send**

1. Ask the existing supplier for an export you are entitled to use. Request Fiat Tipo 356 front and rear shocks, 2019 Kia Sportage QL shocks by drive type, Suzuki Ciaz 1.4 front struts and 2022 Toyota Corolla ZRE210 front struts. Include left/right, engine code, axle, drive, model years, market, OE number, supplier number and mounting dimensions.
2. Ask for the manufacturer catalog entry and a second independent application reference for each. Supply the catalog release date, permission to use the data and the next delivery date. Do not provide customers' VINs or contact details.
3. In File Explorer, open the project folder, enter `.local` in the folder path under the project and create a `data` subfolder if missing. Save the original files there. Tell the engineer only the filenames and the usage restrictions. Placing a file there does not publish it.

**Only if review from another device is required**

The local URL works on this PC. The automatic previews are unverified and require separate preview-only settings. Have the project administrator open the existing Vercel project, go to Settings → Environment Variables, and verify that Preview can be scoped independently. Keep production access separate, leave production settings untouched and use branch-specific staging database credentials and a dedicated preview auth secret. Keep live workers and outbound mail off. Register only the exact protected preview callback after its URL is known. The current phase does not require a hosted deployment.

No domain purchase, production releases, paid plan changes or access to personal email are required for local review.

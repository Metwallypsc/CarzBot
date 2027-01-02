# CarzBot research sources · 2 January 2027

Open [Sources](http://localhost:3000/admin/sources) under **مصادر البحث** in the private staging admin. Use the existing account. If offline, run **CarzBot Staging.cmd** first. This page is available to staging staff. The production application, Oracle schedules, index and public search are unchanged.

## How to use the new data

1. Open **أرقام للبحث** to see manufacturer numbers absent from staging part-number links. Select **كتالوجات KYB** for the matching PDF pages. Search by number, manufacturer or model. The number is normalized, so check the original formatting in the source.
2. For numbers already in the catalog, use **بحث في الأدلة**. Look up the specific make, variant, year, engine, OE number, market, side and dimensions. Check the actual table row on the PDF page. A printed number may refer to a different application. Obtain a second independent publisher before considering verification.
3. The source CSV contains a row per observation. Double-click **CarzBot Source Check.cmd** from the project folder to refresh the four configured readers and generate two private worklists under `test-results/sources`. Close the CSVs in Excel before refreshing. A large catalog can take several minutes. No server deployment is needed.
4. **research-only.csv** groups absent numbers by manufacturer, combining all matching pages. **kyb-pending.csv** links pending staging groups directly to manufacturer PDF pages and internal review. These files contain research leads only. Keep the files private pending usage-rights review.

## What was measured

| Input | Read | Result |
|---|---:|---|
| Existing S3 research registry and DENSO status file | 100,308 registry rows | 17,991 excluded. Remaining rows consolidated into 9,585 manufacturer and number observations |
| Local KYB shocks and springs | 9,000 distinct extracted page and number claims | 8,943 exact page matches, 57 unmatched. Both manufacturer PDF endpoints responded HTTP 200 |
| [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/) | 112 model rows | Three exact name and year matches to staging model records |
| [NHTSA recall API](https://www.nhtsa.gov/nhtsa-datasets-and-apis) | Three US model and year requests | Six campaign observations for this sample |
| Facebook Page | No approved Page credential found locally | Blocked until Page authorization. Tested using synthetic responses |
| DeAlgo | No eligible local export | Blocked until an authorized export is supplied. Tested using synthetic HTML |

The US sample is Kia Sportage 2019, Toyota Corolla 2022 and Honda Civic 2022. The data concerns the US market. A model-level lookup cannot establish vehicle-specific recall applicability or Egyptian fitment. An empty result gives no assurance about a specific vehicle.

| Manufacturer | Existing normalized pairs | Absent pairs |
|---|---:|---:|
| KYB | 1,893 | 3,761 |
| DENSO | 1,473 | 82 |
| MANN-FILTER | 65 | 2 |
| VGV | 2,309 | 0 |
| **Total** | **5,740** | **3,845** |

3,732 absent KYB numbers had at least one page match. Separately, 1,290 references mapped to 622 existing pending groups. Neither set qualifies for automatic publication. The primary source and a derivative registry are one publisher. No change was made to the 20,321 inventory identities, 16 reviewed groups or 4,451 pending groups. The S3 registry is historical and includes global-market products. A new candidate can be an old product, a formatting difference or an irrelevant variant.

## Optional Facebook Page setup

[Meta's automated collection guidance](https://about.fb.com/news/2021/04/how-we-combat-scraping/) requires authorization. This feature does not automate a personal Facebook feed, open groups or use Chrome cookies. Use only a Page you administer with a permitted research purpose.

1. Sign into [Meta for Developers](https://developers.facebook.com/apps/) using the administrator of the appropriate Page and app. Check the app's approved uses and data handling restrictions. If the app lacks the necessary entitlement, leave this source disabled until Meta grants it.
2. In [Graph API Explorer](https://developers.facebook.com/tools/explorer/), choose the project app and select the managed Page under the token selector. If prompted, grant the required read access. Page discovery can require `pages_show_list`. Check `pages_read_engagement` for [published posts](https://developers.facebook.com/docs/graph-api/reference/page/published_posts/) and the applicable `pages_read_user_content` permission before enabling [user comments](https://developers.facebook.com/docs/graph-api/reference/page-post/comments/). Obtain a Page access token. Leave publishing and messaging permissions off.
3. Confirm the Page identity using a GET of `me?fields=id,category` in Explorer. Keep the ID and token private. Use a private editor to create `.env.meta.local` in this project. Check the filename has no extra .txt suffix. This ignored file is a local secret. Set `META_PAGE_ID` to the numeric ID, `META_PAGE_TOKEN` to the Page token and `META_PAGE_RESEARCH=approved` only if the use is authorized. Each setting belongs on a separate line in NAME=value form.
4. In PowerShell in the project folder run `npm.cmd run sources:check -- --source meta`. This reads the Page and displays aggregate status only. If it succeeds, use `npm.cmd run sources:staging -- --source meta` and refresh the Sources screen. No token should appear in shell history or screenshots. Tokens expire and can be revoked.
5. Optional comments require explicit authorization. Only then add `META_COMMENT_RESEARCH=approved` and repeat the test. The Graph v27.0 reader samples at most 25 recent Page posts and 25 top-level comments on each of the first five posts. It does not fetch replies or follow pagination links. The reader retains aggregate counts for fixed Arabic and English component terms with at least three matching items. This is a sample of messages. No authors, IDs, raw messages, links or tokens are written to the database. A message can match several topics.

## Optional DeAlgo setup

The [v2.1.2 source](https://github.com/OmarAxis/dealgo/tree/d8305df4279eca090634ca9f8e4023138383cedd) matches the guide's revision. Its [Meta connector](https://github.com/OmarAxis/dealgo/blob/d8305df4279eca090634ca9f8e4023138383cedd/packages/connectors/meta-page.ts) is scoped to another Page. The [export format](https://github.com/OmarAxis/dealgo/blob/d8305df4279eca090634ca9f8e4023138383cedd/packages/exports/render.ts) contains discovery summaries. The proposed comment-reader extension was not part of that release. No installer or fork was needed.

1. Only use existing authorized DeAlgo HTML exports without private text. Put up to 20 HTML files of at most 2 MB each in `.local/dealgo` under the project. Exclude private groups and sensitive content.
2. In `.env.meta.local`, set `DEALGO_PAGE_ID` to the approved numeric Page ID and `DEALGO_EXPORT_RESEARCH=approved`. This path does not use a token.
3. Run `npm.cmd run sources:check -- --source dealgo` then `npm.cmd run sources:staging -- --source dealgo`. Only articles with a matching numeric Page post link are eligible. The parser reads titles, ignores samples and private summaries, skips ambiguous items and never runs HTML scripts. No comment data is implied. Aggregate counts are source-specific and cannot be added to Graph counts as unique demand.

To disconnect, revoke the Page token in Meta and remove the relevant authorization settings. Refresh the source to hide the previous result. Historical aggregate snapshots remain restricted to the staging database. Review retention requirements before any ongoing collection.

## Operator workflow

- The Python 3.10+ collector uses the existing local AWS configuration, psycopg, certifi, python-dotenv, httpx, boto3 and the local PyMuPDF reader. Local KYB inputs are under `data/research/kyb` with the corresponding SQLite extractions one folder above. Avoid distributing third-party data or runtime components without reviewing licenses.
- The additive 008 research schema is installed on staging only. For a separately approved staging restore, inspect `infra/oracle-vps/sql/008_source_review.sql` before using `python -X utf8 scripts/check_sources.py --install-staging`. The script pins the approved staging host. No connection to main is needed.
- Preview reads with `npm.cmd run sources:check`. Record using `npm.cmd run sources:staging`. Each accepts repeated `--source` after the npm argument separator. Explicitly requested blocked sources return nonzero. The default batch permits unconfigured community sources while reporting them as blocked. Rate limiting stops the affected reader. HTTPS requests use fixed endpoints and timeouts. The collector uses a staging advisory lock and transactions. Identical results reuse a snapshot. A failed latest check does not display stale results.
- Run `npm.cmd run test:sources`, `python -X utf8 scripts/export_source_leads.py`, `python -X utf8 tests/staging_sources.py` and `npm.cmd run test:owner`. The database test rolls back. The browser test exercises staff permissions, counts, filtering, pagination, export and PDF links.
- A refresh rechecks the bounded source set. This is an on-demand workstation task. No live Prefect schedule was created. Reverting the branch removes the UI and reader. Retain the additive tables for audit. The production catalog, 100,000 target, search index and evidence decisions have no dependency on the research tables.

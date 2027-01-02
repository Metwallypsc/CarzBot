// Staging integration only. Credentials exist in memory for one process tree. No traces or raw errors.
import { chromium } from 'playwright';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { stagingUrl, isolated } from '../scripts/staging.mjs';

const baseURL = 'http://localhost:3000';
const config = process.env;
const env = isolated(config);
const db = postgres(stagingUrl(config), { max: 1, ssl: 'require', onnotice: () => {} });
const output = 'test-results/owner';
mkdirSync(output, { recursive: true });
const system = Object.fromEntries(
  Object.entries(env).filter(([k]) =>
    /^(systemroot|windir|path|temp|tmp|userprofile|localappdata|appdata|home|comspec|pathext)$/i.test(k),
  ),
);
let browser,
  phase = 'health';
const fixtures = [];
async function create(role) {
  const email = 'owner-test-' + randomUUID() + '@example.invalid';
  const password = randomUUID();
  const hash = await bcrypt.hash(password, 12);
  const setup = (extra, args = []) =>
    spawnSync(process.execPath, ['scripts/bootstrap-admin.mjs', '--target=staging', ...args], {
      env: { ...env, ADMIN_EMAIL: email, ADMIN_PASSWORD_HASH: hash, ...extra },
      stdio: 'ignore',
    }).status;
  if (role === 'admin') assert.equal(setup({}), 0);
  else
    await db`INSERT INTO public.users(email,password_hash,name,role) VALUES(${email},${hash},'Test viewer','viewer')`;
  const [user] = await db`SELECT id,role FROM public.users WHERE email=${email}`;
  fixtures.push({ id: user.id, email });
  assert.equal(user.role, role);
  if (role === 'viewer') {
    assert.notEqual(setup({}), 0);
    assert.notEqual(setup({ CONFIRM_OWNER_EMAIL: email }, ['--promote-existing']), 0);
  }
  return { email, password, id: user.id, setup };
}
async function exportRows(page, button) {
  const downloaded = page.waitForEvent('download');
  await button.click();
  const file = await downloaded;
  try {
    // Only numeric reports with static headers are read here. No raw search phrases or identities.
    return readFileSync(await file.path(), 'utf8')
      .replace(/^\uFEFF/, '')
      .split('\r\n')
      .map((line) => line.slice(1, -1).split('","'));
  } finally {
    await file.delete();
  }
}

async function reconcileDashboard(page) {
  await page.goto('/admin', { waitUntil: 'networkidle' });
  const ranking = page.getByLabel('نوع التقرير');
  const choices = await ranking.locator('option').evaluateAll((options) => options.map((o) => o.value));
  assert.ok(choices.includes('gaps') && choices.includes('questions'));
  for (const choice of choices) {
    await ranking.selectOption(choice);
    assert.equal(await ranking.inputValue(), choice);
  }
  await ranking.selectOption('gaps');
  const search = page.getByLabel('بحث في التقرير');
  const details = page.locator('section').filter({ has: ranking }).last();
  const next = details.getByRole('button', { name: 'التالي', exact: true });
  if (await next.count()) {
    await next.click();
    await details.getByText(/^2 \/ /).waitFor();
    await details.getByRole('button', { name: 'السابق', exact: true }).click();
  }
  await search.fill('no-match-' + randomUUID());
  await details.getByText('لا توجد بيانات مطابقة').waitFor();
  await search.clear();

  // Two closed UTC weeks avoid races with other QA traffic during this run.
  const today = await page.locator('input[name=end]').getAttribute('max');
  const date = (offset) => new Date(Date.parse(today) - offset * 86400000).toISOString().slice(0, 10);
  await page.locator('input[name=start]').fill(date(7));
  await page.locator('input[name=end]').fill(date(1));
  await page.locator('select[name=device]').selectOption('mobile');
  await page.locator('select[name=source]').selectOption('google');
  await page.locator('input[name=country]').fill('EG');
  await page.locator('main form button').first().click();
  await page.waitForURL((url) => url.searchParams.get('source') === 'google');
  const bars = page.locator('main button[aria-pressed]');
  await bars.nth(6).waitFor();
  assert.equal(await bars.count(), 7);
  const chart = page.getByLabel('المؤشر اليومي');
  const daily = await exportRows(
    page,
    page.locator('main section').filter({ has: chart }).last().getByRole('button', { name: /CSV/ }),
  );
  assert.equal(daily.length, 8);
  for (const [i, key] of ['searches', 'joins', 'views', 'missing'].entries()) {
    await chart.selectOption(key);
    await bars.nth(i).click();
    const selected = await page.locator('main output').textContent();
    assert.equal(selected.trim(), daily[i + 1][0] + ' · ' + daily[i + 1][key === 'missing' ? 5 : i + 1]);
    assert.equal(await bars.nth(i).getAttribute('aria-pressed'), 'true');
  }
  const rows = await exportRows(page, page.locator('main header button').first());
  assert.equal(rows[0][1], date(7) + ' / ' + date(1));
  const count = (label, period) => Number(rows.find((r) => r[0] === label)[period]);
  for (const period of [1, 2]) {
    const from = date(period * 7) + 'T00:00:00Z';
    const until = date((period - 1) * 7) + 'T00:00:00Z';
    const [expected] = await db`SELECT
      (SELECT count(*)::int FROM users WHERE created_at < ${until}) AS accounts,
      (SELECT count(*)::int FROM users WHERE created_at >= ${from} AND created_at < ${until}) AS registrations,
      (SELECT coalesce(sum(total),0)::int FROM activity_counts WHERE day >= ${from}::timestamptz AT TIME ZONE 'UTC' AND day < ${until}::timestamptz AT TIME ZONE 'UTC'
        AND kind='view' AND device='mobile' AND source='google' AND country='EG') AS views,
      count(*)::int AS searches, count(*) FILTER(WHERE status='no_results')::int AS missing
      FROM search_events WHERE created_at >= ${from} AND created_at < ${until}`;
    assert.equal(count('الحسابات حتى نهاية الفترة', period), expected.accounts);
    assert.equal(count('تسجيلات جديدة', period), expected.registrations);
    assert.equal(count('بلا نتائج', period), expected.missing);
    assert.equal(count('عمليات البحث', period), expected.searches);
    assert.equal(count('مشاهدات الصفحات', period), expected.views);
    if (period === 1) {
      const sum = (index) => daily.slice(1).reduce((n, r) => n + Number(r[index]), 0);
      assert.equal(sum(1), expected.searches);
      assert.equal(sum(2), expected.registrations);
      assert.equal(sum(3), expected.views);
      assert.equal(sum(5), expected.missing);
    } else {
      const sum = (index) => daily.slice(1).reduce((n, r) => n + Number(r[index]), 0);
      assert.equal(sum(7), expected.searches);
      assert.equal(sum(8), expected.registrations);
      assert.equal(sum(9), expected.views);
      assert.equal(sum(11), expected.missing);
    }
  }
  await page.goto('/admin?archive=1', { waitUntil: 'networkidle' });
  await chart.selectOption('visitors');
  await bars.first().click();
  assert.equal(await bars.first().getAttribute('aria-pressed'), 'true');
  const archive = await exportRows(page, page.locator('main header button').first());
  const [old] =
    await db`SELECT count(distinct visitor)::int AS visitors, count(*) FILTER(WHERE kind='view')::int AS views
    FROM product_events WHERE occurred_at >= ${date(13) + 'T00:00:00Z'} AND occurred_at < ${date(-1) + 'T00:00:00Z'}`;
  assert.equal(Number(archive.find((r) => r[0] === 'زوار فريدون')[1]), old.visitors);
  assert.equal(Number(archive.find((r) => r[0] === 'مشاهدات الصفحات')[1]), old.views);
  const live = await page.request.get('/api/admin/realtime');
  assert.equal(live.status(), 200);
  const latest = await live.json();
  assert.equal(latest.length, 30);
  assert.ok(latest.every((p) => p.total >= p.missing && p.missing >= 0));
  await page.setViewportSize({ width: 1440, height: 930 });
  await page.goto('/admin?report=source#reports', { waitUntil: 'networkidle' });
  assert.equal(await ranking.inputValue(), 'source');
  await page.locator('aside input[aria-label]').fill('التحقق');
  assert.equal(await page.locator('aside nav a').count(), 1);
  await page.locator('aside input[aria-label]').clear();
}

async function session(page) {
  const r = await page.request.get('/api/auth/session');
  return (await r.json())?.user?.role;
}
async function login(page, who, role) {
  if (role === 'viewer') {
    await page.goto('/admin/login', { waitUntil: 'networkidle' });
    await page.locator('#email').fill(who.email);
    await page.locator('#password').fill(who.password);
    await page.locator('form button[type=submit]').click();
    await page.locator('form .text-destructive').waitFor();
    assert.equal(await session(page), undefined);
    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.locator('input[name=email]').fill(who.email);
    await page.locator('input[name=password]').fill(who.password);
    await page.locator('form:has(input[name=password]) button').click();
    await page.waitForURL('**/search');
    assert.equal(await session(page), role);
    return;
  }
  await page.goto('/admin/login', { waitUntil: 'networkidle' });
  await page.locator('#email').fill(who.email);
  await page.locator('#password').fill(who.password);
  await page.locator('form button[type=submit]').click();
  await page
    .waitForURL((u) => u.pathname === '/admin', { timeout: 15000 })
    .catch(async (e) => {
      console.log(
        'Login path',
        new URL(page.url()).pathname,
        'role',
        await session(page),
        'login error',
        await page.locator('form .text-destructive').count(),
      );
      throw e;
    });
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await session(page), role);
}
try {
  const health = await (await fetch(baseURL + '/api/health')).json();
  assert.equal(health.environment, 'staging');
  for (const k of ['typesense', 'oracleRedisBridge']) assert.equal(health.engineV2[k], 'unconfigured');
  phase = 'provision';
  const viewer = await create('viewer');
  const admin = await create('admin');
  browser = await chromium.launch({ env: system });
  const page = await browser.newPage({ baseURL, serviceWorkers: 'block' });
  page.setDefaultTimeout(30000);
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort(),
  );
  page.on('response', (r) => {
    if (r.status() >= 400 && ![403, 404].includes(r.status()))
      console.log('HTTP', r.status(), new URL(r.url()).pathname);
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.name));
  phase = 'Google provider redirect';
  const providers = await (await page.request.get('/api/auth/providers')).json();
  if (providers.google) {
    const { csrfToken } = await (await page.request.get('/api/auth/csrf')).json();
    const response = await page.request.post('/api/auth/signin/google', {
      form: { csrfToken, callbackUrl: baseURL + '/search' },
      maxRedirects: 0,
      headers: { origin: baseURL },
    });
    const target = new URL(response.headers().location);
    assert.equal(target.origin, 'https://accounts.google.com');
    assert.equal(target.searchParams.get('redirect_uri'), baseURL + '/api/auth/callback/google');
    console.log('PASS Google authorization redirect and local callback. User consent not exercised.');
    await page.context().clearCookies();
  }
  phase = 'viewer login';
  await login(page, viewer, 'viewer');
  phase = 'viewer permissions';
  for (const path of [
    '',
    '/data',
    '/sources',
    '/parts',
    '/agents',
    '/review',
    '/evidence',
    '/offers',
    '/search-analytics',
    '/car-makes',
    '/car-models',
    '/suppliers',
    '/feedback',
    '/catalogs',
  ]) {
    const r = await page.request.get('/admin' + path, { maxRedirects: 0 });
    assert.equal(r.status(), 307, path);
  }
  for (const name of ['agents', 'review', 'v2-catalog', 'offers', 'sync-search', 'evidence']) {
    const path = '/api/admin/' + name;
    if (!['offers', 'sync-search'].includes(name))
      assert.equal((await page.request.get(path)).status(), 403, name);
    if (name !== 'evidence')
      assert.equal(
        (await page.request.post(path, { data: {}, headers: { origin: baseURL } })).status(),
        403,
        name,
      );
  }
  assert.equal((await page.request.get('/api/admin/realtime')).status(), 403);
  assert.equal((await page.request.get('/api/admin/sources')).status(), 403);
  console.log('PASS viewer denied on admin pages and APIs, automatic promotion refused');

  // Only the just-created test viewer is linked. No Google account or real OAuth callback is involved.
  phase = 'owner confirmation and session invalidation';
  const subject = 'fixture-' + randomUUID();
  await db`INSERT INTO public.google_identities(subject,user_id) VALUES(${subject},${viewer.id})`;
  const grant = (confirmation) => viewer.setup({ CONFIRM_OWNER_EMAIL: confirmation }, ['--promote-existing']);
  assert.notEqual(grant('different@example.invalid'), 0);
  assert.equal(await session(page), 'viewer');
  assert.equal(grant(viewer.email), 0);
  assert.equal(await session(page), undefined);
  assert.equal((await page.request.get('/api/admin/evidence')).status(), 403);
  const [granted] = await db`SELECT u.role, a.session_epoch FROM public.users u
    JOIN public.account_security a ON a.user_id=u.id JOIN public.google_identities g ON g.user_id=u.id
    WHERE u.id=${viewer.id} AND g.subject=${subject} AND u.email=${viewer.email}`;
  assert.equal(granted.role, 'admin');
  assert.equal(granted.session_epoch, 1);
  console.log('PASS test-only linked viewer, exact confirmation and old session invalidation');
  await page.context().clearCookies();
  phase = 'admin login';
  await login(page, admin, 'admin');
  assert.equal(
    (await page.request.post('/api/admin/sync-search', { headers: { origin: baseURL } })).status(),
    403,
  );
  console.log('PASS admin login, persisted session, worker isolation');
  const urls = await page.locator('aside nav a').evaluateAll((links) => links.map((a) => a.pathname));
  assert.ok(urls.includes('/admin/evidence'));
  assert.ok(urls.includes('/admin/sources'));
  for (const width of process.argv.includes('--quick') ? [] : [1440, 390]) {
    await page.setViewportSize({ width, height: 930 });
    for (const path of urls) {
      phase = path + ' ' + width;
      const response = await page.goto(path, { waitUntil: 'networkidle' });
      assert.ok(response.ok());
      await page.locator('aside').waitFor();
      const alerts = await page.locator('main [role=alert]').count();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      const name = path.split('/').at(-1);
      const masks = ['suppliers', 'offers', 'agents', 'review', 'feedback', 'catalogs'].includes(name)
        ? [page.locator('main table tbody, main textarea, main [type=email],main [type=tel],main input')]
        : [];
      await page.screenshot({ path: output + '/' + name + '-' + width + '.png', mask: masks });
      console.log(
        phase,
        'alerts',
        alerts,
        'overflow',
        overflow,
        'controls',
        await page.locator('main button,main select').count(),
      );
      assert.ok(!overflow && !alerts);
      if (width === 390) {
        const overlap = await page.locator('aside nav a').evaluateAll((links) => {
          const boxes = links.map((a) => a.getBoundingClientRect());
          return boxes.some((a, i) =>
            boxes
              .slice(i + 1)
              .some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom),
          );
        });
        assert.equal(overlap, false, 'Mobile admin links must not overlap');
      }
      assert.deepEqual(errors, []);
      if (width === 1440 && name === 'parts') {
        const next = page.getByRole('button', { name: 'التالي', exact: true });
        await next.click();
        await page.getByText(/صفحة 2 من/).waitFor();
        await page.getByRole('button', { name: 'السابق', exact: true }).click();
        await page.getByText(/صفحة 1 من/).waitFor();
        await page.locator('main select').nth(1).selectOption('ws2_reverified');
        await page.locator('main select').first().selectOption('changan-gwm');
        await page.locator('main input[type=search]').fill('19351');
        await page
          .locator('main tbody tr')
          .filter({ hasText: /AG19351/i })
          .first()
          .waitFor();
        assert.equal(await page.locator('main tbody tr').count(), 1);
        assert.match(
          await page.locator('main tbody a[href^="/admin/evidence/"]').getAttribute('href'),
          /AG19351$/,
        );
      }
      if (width === 1440 && name === 'car-models') {
        await page.locator('main select').first().selectOption('toyota-lexus');
        await page.locator('main select').nth(1).selectOption('true');
        await page.locator('main input').first().fill('Corolla');
        assert.ok((await page.locator('main tbody tr').count()) > 0);
      }
      if (width === 1440 && name === 'agents') {
        const tabs = page.locator('main button').filter({ hasText: /^\s*\+/ });
        for (const tab of await tabs.all()) await tab.click();
      }
    }
  }
  phase = 'research sources';
  await page.goto('/admin/sources', { waitUntil: 'networkidle' });
  const [{ candidates, total }] =
    await db`SELECT count(DISTINCT (brand,code)) FILTER(WHERE disposition='candidate')::int candidates,
    count(*) FILTER(WHERE source='registry' AND disposition='candidate')::int total FROM carzbot_v2.source_review`;
  assert.ok(candidates > 0 && total > 25);
  await page
    .locator('main a')
    .filter({ hasText: 'أرقام للبحث' })
    .getByText(candidates.toLocaleString('ar-EG'))
    .waitFor();
  await page.locator('main select[name=source]').selectOption('registry');
  await page.locator('main select[name=group]').selectOption('candidate');
  await page.locator('main form button').click();
  await page.waitForURL(/group=candidate/);
  const exportPath = await page.locator('main a[href^="/api/admin/sources"]').getAttribute('href');
  const research = await page.request.get(exportPath);
  assert.equal(research.status(), 200);
  assert.equal((await research.text()).split('\r\n').length, total + 1);
  await page.locator('nav[aria-label="صفحات المصادر"] a').last().click();
  await page.waitForURL(/page=2/);
  await page.goto('/admin/sources?q=3440062&source=kyb_pdf', { waitUntil: 'networkidle' });
  const doc = page.locator('main tbody a[href^="https://kyb-europe.com/"]').first();
  assert.match(await doc.getAttribute('href'), /\.pdf#page=\d+$/);
  await page.goto('/admin/sources?q=no-such-code-qa', { waitUntil: 'networkidle' });
  await page.getByText('لا توجد نتائج لهذه الصفحة أو الفلاتر.').waitFor();
  console.log('PASS research totals, CSV, pagination, PDF references and empty results');
  phase = 'business report controls and reconciliation';
  await reconcileDashboard(page);
  console.log(
    'PASS current and previous totals, daily CSV, all chart and ranking choices and segment filters',
  );
  phase = 'manual review intake';
  const template = JSON.parse(readFileSync('infra/oracle-vps/worker/reviewed-fitments.json', 'utf8')).find(
    (p) => p.vehicle === 'changan-gwm:byd-f3' && p.category === 'air_filter',
  );
  const tag = 'Staging transaction check ' + randomUUID();
  const payload = {
    action: 'create_part',
    familySlug: template.vehicle.split(':')[0],
    category: template.category,
    nameAr: template.arabic,
    nameEn: tag,
    oemNumber: template.oe,
    aftermarketBrand: template.supplier,
    aftermarketMpn: template.mpn,
    vehicleBrand: template.brand,
    vehicleModel: template.model,
    yearsLabel: template.years.join('-'),
    engineCode: template.engine,
    position: template.position,
    specs: template.specs,
    sourceProof: template.sources.slice(0, 2).join(' '),
  };
  const submit = (data) => page.request.post('/api/admin/v2-catalog', { headers: { origin: baseURL }, data });
  assert.equal(
    (await submit({ ...payload, sourceProof: template.sources[0] + ' ' + template.sources[0] })).status(),
    400,
  );
  try {
    const r = await submit(payload);
    assert.equal(r.status(), 200);
    const { id } = await r.json();
    const [row] =
      await db`SELECT active,verification_status FROM carzbot_v2.part_groups WHERE id=${id} AND name_en=${tag}`;
    assert.equal(row.active, false);
    assert.equal(row.verification_status, 'pending_review');
    console.log('PASS manual entry quarantined, same-publisher submission refused');
  } finally {
    await db.begin(async (sql) => {
      const ids =
        await sql`SELECT id FROM carzbot_v2.part_groups WHERE name_en=${tag} AND id LIKE 'manual:%' AND source_kind='admin_manual' FOR UPDATE`;
      for (const { id } of ids) {
        await sql`DELETE FROM carzbot_v2.part_numbers WHERE part_group_id=${id}`;
        await sql`DELETE FROM carzbot_v2.vehicle_fitments WHERE part_group_id=${id}`;
        await sql`DELETE FROM carzbot_v2.part_groups WHERE id=${id} AND name_en=${tag}`;
      }
    });
  }
  phase = 'evidence filter and CSV';
  await page.goto('/admin/evidence?state=missing', { waitUntil: 'networkidle' });
  const [{ n }] = await db`SELECT count(*)::int n FROM carzbot_v2.evidence_queue WHERE active AND domains<2`;
  const csv = await page.request.get('/api/admin/evidence?state=missing');
  assert.equal(csv.status(), 200);
  const exported = (await csv.text()).split('\r\n');
  assert.equal(exported.length, n + 1);
  for (const field of [
    'specs',
    'safety_sensitive',
    'missing_vehicle_links',
    'unresolved_years',
    'missing_engines',
    'revision',
  ]) {
    assert.ok(exported[0].includes('"' + field + '"'));
  }
  await page.locator('nav[aria-label="صفحات المراجعة"] a').last().click();
  await page.waitForURL(/page=2/);
  await page.locator('input[name=q]').fill('no-such-record-qa');
  await page.locator('main form button').click();
  await page.getByText('لا توجد مجموعات', { exact: false }).waitFor();
  phase = 'detail';
  await page.goto('/admin/evidence?state=verified&sort=recent', { waitUntil: 'networkidle' });
  await page.locator('select[name=category]').selectOption('air_filter');
  await page.locator('main form button').click();
  await page.waitForURL(/category=air_filter/);
  const expected =
    await db`SELECT id FROM carzbot_v2.evidence_queue WHERE active AND state='verified' AND category='air_filter'`;
  assert.ok(expected.length > 0);
  const download = await page.locator('main a[href^="/api/admin/evidence"]').getAttribute('href');
  assert.match(download, /category=air_filter/);
  const response = await page.request.get(download);
  assert.equal(response.status(), 200);
  const file = await response.text();
  assert.equal(file.split('\r\n').length, expected.length + 1);
  for (const row of expected) assert.ok(file.includes(row.id));
  const link = page.locator('main tbody a').first();
  const href = await link.getAttribute('href');
  await link.click();
  await page
    .locator('textarea[name=reason]')
    .waitFor({ timeout: 10000 })
    .catch(async () => {
      console.log(
        'Detail page',
        new URL(page.url()).pathname,
        'error',
        await page.locator('main [role=alert]').count(),
        errors,
      );
      const response = await page.goto(href, { waitUntil: 'networkidle' });
      console.log(
        'GET status',
        response.status(),
        'fields',
        await page.locator('textarea').count(),
        'titles',
        (await page.locator('h1,h2').allTextContents()).map((t) => t.slice(0, 45)),
      );
      throw Error('Detail');
    });
  await page.locator('main summary').click();
  await page.locator('select[name=decision]').selectOption('verified');
  await page.locator('textarea[name=reason]').fill('Two sources not supplied');
  await page.locator('main form button').click();
  await page.waitForURL(/result=invalid/);
  console.log(
    'PASS full CSV count, pagination, sort, empty state, evidence detail and incomplete review rejection',
  );
  phase = 'logout';
  await page.locator('aside form button').click();
  await page.waitForURL('**/admin/login');
  assert.equal(await session(page), undefined);
  assert.equal((await page.request.get('/api/admin/evidence')).status(), 403);
  console.log('PASS logout and subsequent denial');
  if (process.argv.includes('--launch')) {
    phase = 'launch browser';
    const r = spawnSync(process.execPath, ['tests/test-launch-browser.mjs'], {
      encoding: 'utf8',
      env: { ...system, CARZBOT_QA_EMAIL: admin.email, CARZBOT_QA_PASSWORD: admin.password },
    });
    console.log(
      r.stdout
        .split('\n')
        .filter((s) => s.startsWith('PASS'))
        .join('\n'),
    );
    if (r.status) console.log(r.stderr.match(/test-launch-browser.mjs:\d+/)?.[0]);
    assert.equal(r.status, 0);
  }
} catch (err) {
  console.error(
    'FAIL',
    phase,
    err.name,
    err.code || '',
    String(err.stack).match(/staging-owner.mjs:\d+/)?.[0],
  );
  process.exitCode = 1;
} finally {
  await browser?.close();
  for (const { id, email } of fixtures) {
    const rows = await db`DELETE FROM public.users WHERE id=${id} AND email=${email} RETURNING id`;
    assert.equal(rows.length, 1);
  }
  await db.end();
  console.log('Removed temporary accounts', fixtures.length);
}

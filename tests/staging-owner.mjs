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
  return { email, password };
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
    '/parts',
    '/agents',
    '/review',
    '/evidence',
    '/offers',
    '/search-analytics',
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
  console.log('PASS viewer denied on admin pages and APIs, automatic promotion refused');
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
  assert.equal((await csv.text()).split('\r\n').length, n + 1);
  await page.locator('nav[aria-label="صفحات المراجعة"] a').last().click();
  await page.waitForURL(/page=2/);
  await page.locator('input[name=q]').fill('no-such-record-qa');
  await page.locator('main form button').click();
  await page.getByText('لا توجد مجموعات', { exact: false }).waitFor();
  phase = 'detail';
  await page.goto('/admin/evidence?state=verified&sort=recent', { waitUntil: 'networkidle' });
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

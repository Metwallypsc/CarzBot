// Loopback-only smoke checks. Credentials must be for an isolated test database.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const baseURL = process.env.CARZBOT_QA_EMAIL ? 'http://localhost:3000' : 'http://127.0.0.1:3000';
const browser = await chromium.launch();
const output = 'test-results/launch';
await mkdir(output, { recursive: true });
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ baseURL, viewport: { width, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    const activity = [];
    page.on('pageerror', (error) => errors.push(error.name));
    page.on('response', (r) => {
      if (new URL(r.url()).pathname === '/api/activity') activity.push(r.status());
    });
    const check = async (name) => {
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.equal(overflow, 0, name + ' overflow');
      await page.screenshot({ path: output + '/' + name + '-' + width + '.png' });
      assert.deepEqual(errors, []);
    };
    await page.goto('/admin/data');
    assert.equal(new URL(page.url()).pathname, '/admin/login');
    await page.goto('/brands');
    await page.getByRole('button', { name: /Toyota/ }).waitFor();
    await check('brands');
    assert.ok(activity.length >= 1);
    assert.equal(await page.locator('footer input[type=checkbox]').count(), 0);
    assert.ok(!(await context.cookies()).some((c) => /^cb_(measure|visit|visitor|source)$/.test(c.name)));
    for (const field of ['visitor', 'visit', 'member', 'query', 'ip', 'url', 'email']) {
      const response = await context.request.post('/api/activity', {
        headers: {origin: baseURL}, data: {kind:'view',page:'brands',[field]:'forbidden'},
      });
      assert.equal(response.status(),400);
    }
    const bad = await context.request.post('/api/activity', {
      headers: { origin: baseURL },
      data: { kind: 'login', page: 'login' },
    });
    assert.equal(bad.status(), 400);
    const invalid = await context.request.post('/api/activity', {
      headers: { origin: baseURL },
      data: { kind: 'view', page: 'home', query: 'private' },
    });
    assert.equal(invalid.status(), 400);
    await page.getByRole('button', { name: /Lexus/ }).click();
    await page.locator('article').first().waitFor();
    await check('lexus');
    await page.locator('main select').first().selectOption('Toyota');
    await page.locator('main input[type=search]').fill('كورولا');
    await page.locator('main select').nth(1).selectOption('2022');
    await page.locator('article').first().waitFor();
    assert.ok(await page.locator('article').count());
    assert.ok(!(await page.locator('main').innerText()).includes("'modelLabel'"));
    const search = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/search');
    await page.locator('article a[href^="/search"]').first().click();
    assert.equal((await search).status(), 200);
    await page.waitForURL('**/search?**');
    await page.waitForLoadState('networkidle');
    assert.ok(activity.length >= 4);
    assert.ok(
      activity.every((n) => n === 204),
      'Activity statuses ' + activity.join(','),
    );
    await page.goto('/privacy', {waitUntil:'networkidle'});
    assert.equal(await page.locator('footer input[type=checkbox]').count(), 0);
    const before = activity.length;
    await page.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
    await page.goto('/brands', {waitUntil:'networkidle'});
    assert.equal(activity.length, before);
    assert.equal(
      (await context.cookies()).some((c) => c.name === 'cb_visitor'),
      false,
    );
    console.log('PASS catalog, privacy controls and activity', width);
    const { CARZBOT_QA_EMAIL: email, CARZBOT_QA_PASSWORD: password } = process.env;
    if (email && password) {
      await page.goto('/admin/login');
      await page.locator('#email').fill(email);
      await page.locator('#password').fill(password);
      await page.locator('button[type=submit]').click();
      await page.waitForURL('**/admin');
      await page.locator('main output').first().waitFor();
      await check('dashboard');
      assert.equal(await page.locator('main [role=alert]').count(), 0);
      const download = page.waitForEvent('download');
      await page.locator('main header button').first().click();
      assert.match((await download).suggestedFilename(), /\.csv$/);
      await page.locator('select[name=device]').selectOption('desktop');
      await page.locator('main form button').first().click();
      await page.waitForURL(/device=desktop/);
      await page.locator('main output').first().waitFor();
      await page.goto('/admin/data');
      await page.getByRole('progressbar').waitFor();
      await check('data');
      console.log('PASS authenticated reports, date form, CSV and data management', width);
    }
    await context.close();
  }
} finally {
  await browser.close();
}

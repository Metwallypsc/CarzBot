import { test, expect } from '@playwright/test';

test.use({ baseURL: 'http://localhost:3000' });
test.beforeEach(async ({ request }) => {
  const health = await (await request.get('/api/health')).json();
  expect(health.environment).toBe('staging');
});
test('Standalone product references never imply fitment', async ({ page }) => {
  await page.goto('/search?q=P%2083%20106');
  const card = page.locator('article').filter({ hasText: 'WVA 24451' });
  await expect(card).toContainText(/لم يتم تأكيد|not been confirmed/, { timeout: 20000 });
  await expect(card.locator('a')).toHaveCount(2);
});
test('Referenced products only match bare identifiers', async ({ request }) => {
  const origin = 'http://localhost:3000';
  await request.post('/api/guest-session', { headers: { origin } });
  for (const q of [
    'P 83 106',
    'P83106',
    '3458002',
    'P 83 106 Toyota Corolla 2022',
    '3458002 Fiat Tipo 2019',
  ]) {
    const r = await request.post('/api/search', { headers: { origin }, data: { q } });
    expect(r.status()).toEqual(200);
    const { familyParts } = await r.json();
    const products = familyParts.filter((p) => p.productSources);
    if (q.includes('Toyota') || q.includes('Fiat')) expect(products).toHaveLength(0);
    else {
      expect(products).toHaveLength(1);
      expect(products[0].donors).toEqual([]);
      expect(products[0].engineCodes).toEqual([]);
      expect(products[0].oemNumbers).toEqual([]);
      expect(products[0].productSources).toHaveLength(2);
    }
  }
});
test('Aveo generation and engine must agree and the conflicting Yaris fan stays quarantined', async ({ request }) => {
  const origin='http://localhost:3000';
  await request.post('/api/guest-session',{headers:{origin}});
  for(const [q,expected] of [
    ['Chevrolet Aveo T250 air filter 2012 F15S3',true],
    ['فلتر هواء شيفروليه افيو T250 2012',true],
    ['Chevrolet Aveo T300 air filter 2012',false],
    ['Chevrolet Aveo T250 A15SMS air filter',false],
    ['Chevrolet Aveo T250 air filter 2022',false],
    ['DER50001',false]
  ]) {
    const res=await request.post('/api/search',{headers:{origin},data:{q}});
    expect(res.status()).toBe(200);
    const {familyParts}=await res.json();
    const codes=familyParts.flatMap(p=>p.replacements.map(m=>m.mpn));
    expect(codes.includes('C 2324'), q).toBe(expected);
    expect(codes).not.toContain('DER50001');
  }
});
test('BYD results cannot migrate across year or side', async ({ request }) => {
  const origin = 'http://localhost:3000';
  await request.post('/api/guest-session', { headers: { origin } });
  for (const q of [
    'BYD F3 air filter 2010',
    'BYD F3 front shock absorber 2019',
    'BYD F3 front left shock absorber 2011',
  ]) {
    const response = await request.post('/api/search', { headers: { origin }, data: { q } });
    expect(response.status()).toEqual(200);
    const { familyParts } = await response.json();
    expect(familyParts.flatMap((p) => p.replacements.map((m) => m.mpn))).not.toContain('AG 19351');
    expect(familyParts.flatMap((p) => p.replacements.map((m) => m.mpn))).not.toContain('C 2620');
  }
});

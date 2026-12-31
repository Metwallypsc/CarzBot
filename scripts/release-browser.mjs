import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const baseURL = process.env.CARZBOT_AUDIT_BASE || 'https://carzbot-demo.vercel.app';
if (!['https://carzbot-demo.vercel.app','http://localhost:3000','http://127.0.0.1:3000'].includes(baseURL)) throw Error('Unexpected origin');
const browser = await chromium.launch();
const results = [];
async function audit(width, height) {
  const context = await browser.newContext({baseURL, viewport:{width,height}, isMobile: width<600, hasTouch: width<600});
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  let posts = 0;
  const errors = [];
  page.on('request', r => {
    if (r.method()==='POST' && new URL(r.url()).pathname==='/api/search') posts++;
  });
  page.on('pageerror', () => errors.push('uncaught'));
  page.on('console', m => {
    if(m.type()==='error'||/hydration|hydrating/i.test(m.text()))
      errors.push(m.text().match(/status of [0-9]{3}|net::[A-Z_]+|hydration|hydrating/i)?.[0] ?? 'console');
  });
  for(const path of ['/','/families','/families/toyota-lexus','/ev','/vin','/vin?tab=oem','/register','/login','/reset','/account','/contribute','/admin','/privacy']) {
    const issues = [];
    const row = {width,height,path,issues};
    try {
      const res = await page.goto(path,{waitUntil:'load',timeout:30000});
      row.status = res?.status();
      row.destination = new URL(page.url()).pathname;
      if(!res?.ok()) issues.push('HTTP');
      if(path==='/admin' && row.destination!=='/admin/login') issues.push('admin auth');
      if(path==='/account' && row.destination!=='/login') issues.push('account auth');
      await page.waitForLoadState('networkidle',{timeout:5000}).catch(()=>{});
      if(path==='/') {
        const input = page.locator('.cb-search input:visible').first();
        await input.fill('تيل فرامل امامي تويوتا كورولا 2022');
        const pending = page.waitForResponse(r=>new URL(r.url()).pathname==='/api/search' && r.status()===200);
        await Promise.all([pending, input.press('Enter')]);
        await page.waitForTimeout(1200);
        const assertCard = async () => {
          if(!await page.getByTestId('card-fitment-warning').first().isVisible()) issues.push('collapsed warning');
          if(!await page.locator('article bdi[dir=ltr].font-mono').count()) issues.push('code isolation');
        };
        row.searchPosts = posts;
        if (posts !== 1) issues.push('search POST count');
        if ((await (await pending).json()).familyParts?.length) await assertCard();
        else issues.push('Corolla front pad coverage');
        const prior = posts;
        await input.fill('تيل فرامل امامي نيسان صني 2022');
        const next = page.waitForResponse(r=>new URL(r.url()).pathname==='/api/search' && r.status()===200);
        await Promise.all([next,input.press('Enter')]);
        await page.waitForTimeout(1200);
        row.secondSearchPosts = posts-prior;
        if (row.secondSearchPosts !== 1) issues.push('second POST count');
        await assertCard();
      }
      if(path==='/vin') {
        const vin = page.locator('input[maxlength="40"]').first();
        await vin.fill('2T1BURHE0JC000001');
        await vin.press('Enter');
        const link = page.locator('a[href^="/search?q="]').first();
        await link.waitFor();
        if(!decodeURIComponent(await link.getAttribute('href')).includes('2ZR-FE')) issues.push('engine CTA');
      }
      if(path==='/vin?tab=oem') {
        const input = page.locator('input[placeholder*="5Q0"]').first();
        await input.fill('5Q0 819 669');
        await input.press('Enter');
        await page.locator('bdi[dir=ltr]').filter({hasText:'5Q0 819 669'}).first().waitFor();
      }
      const checks = await page.evaluate(async()=>{
        const images = Array.from(document.images);
        images.forEach(i=>{i.loading='eager';});
        await Promise.all(images.map(i=>i.decode().catch(()=>{})));
        return {
          brokenImages:images.filter(i=>!i.naturalWidth).length,
          overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
          rtlCode:[...document.querySelectorAll('article bdi,main bdi.font-mono')].filter(e=>/\d/.test(e.innerText)&&getComputedStyle(e).direction!=='ltr').length,
          plurals:/(?:^|\s)(?:1[1-9]|[2-9]\d)\s+(?:عائلات|قطع)(?:\s|$)/.test(document.body.innerText)
        };
      });
      for(const [key,value] of Object.entries(checks)) if(value) issues.push(key);
    } catch(e) {issues.push(e.name);}
    issues.push(...errors.splice(0));
    results.push(row);
    console.log(JSON.stringify(row));
  }
  await context.close();
}
try {await Promise.all([audit(1440,900),audit(390,844)]);}
finally {await browser.close();}
await mkdir('test-results',{recursive:true});
await writeFile('test-results/browser.json',JSON.stringify({baseURL,at:new Date(),results},null,2));
if(results.length!==26||results.some(r=>r.issues.length)) process.exitCode=1;

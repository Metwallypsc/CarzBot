// Called by the private setup console. Never record traces, screenshots or form contents.
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
const origin=process.env.AUTH_URL?.replace(/\/$/,'') || 'http://127.0.0.1:3000';
let browser;
try {
  if (!['http://127.0.0.1:3000','http://localhost:3000'].includes(origin)) throw Error();
  const password=readFileSync(0,'utf8').replace(/\r?\n$/,'');
  const email=process.env.ADMIN_EMAIL;
  if (!password || !email || process.env.NEON_BRANCH!=='carzbot-staging') throw Error();
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD_HASH;
  const allowed=['SYSTEMROOT','WINDIR','PATH','TEMP','TMP','USERPROFILE','LOCALAPPDATA','APPDATA','HOME'];
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>allowed.includes(k.toUpperCase())));
  browser=await chromium.launch({env});
  const page=await browser.newPage({serviceWorkers:'block'});
  page.setDefaultTimeout(16000);
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin ? route.continue() : route.abort());
  await page.goto(origin+'/admin/login',{waitUntil:'networkidle'});
  if(page.url()!==origin+'/admin/login') throw Error();
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('form button[type=submit]').click();
  await page.waitForURL(url=>url.origin===origin && url.pathname==='/admin');
  const response=await page.request.get(origin+'/api/admin/agents',{maxRedirects:0});
  if(response.status()!==200 || !response.headers()['content-type']?.includes('application/json')) throw Error();
  console.log('Staging admin sign-in and dashboard API verified.');
} catch {
  console.error('Automatic login check incomplete. Check sign-in on the local staging site.');
  process.exitCode=1;
} finally { await browser?.close(); }

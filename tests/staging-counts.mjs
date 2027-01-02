// Exercise only the isolated staging server. This records two QA feature uses.
import assert from 'node:assert/strict';
import postgres from 'postgres';
import { stagingUrl } from '../scripts/staging.mjs';

const origin = 'http://127.0.0.1:3000';
const health = await (await fetch(origin + '/api/health', { redirect: 'error' })).json();
assert.equal(health.environment, 'staging');
assert.equal(health.analytics, 'ready');
const db = postgres(stagingUrl(process.env), { max: 1, ssl: 'require', onnotice: () => {} });
const sample = { kind: 'feature', page: 'catalogs', source: 'bing', label: 'filter' };
async function send(headers = {}, event = sample, expected = 204) {
  const response = await fetch(origin + '/api/activity', {
    method: 'POST',
    redirect: 'error',
    headers: {
      'content-type': 'application/json',
      origin,
      'user-agent': 'Mozilla/5.0 Chrome/120.0',
      ...headers,
    },
    body: JSON.stringify(event),
  });
  assert.equal(response.status, expected);
  assert.equal(response.headers.get('set-cookie'), null);
}
async function read() {
  const [row] = await db`SELECT coalesce(sum(total),0)::int AS n,
    (SELECT count(*)::int FROM public.product_events) AS archived
    FROM public.activity_counts WHERE kind='feature' AND page='catalogs' AND source='bing' AND label='filter'`;
  return row;
}
try {
  const before = await read();
  await send({ DNT: '1' });
  await send({ 'Sec-GPC': '1' });
  await send({}, { ...sample, visitorId: 'forbidden' }, 400);
  await send({ origin: 'https://example.invalid' }, sample, 403);
  assert.deepEqual(await read(), before);
  await send();
  await send();
  assert.deepEqual(await read(), { ...before, n: before.n + 2 });
  console.log(
    'PASS two counted actions, DNT/GPC suppression, no new historical events, cookies or identifiers',
  );
} finally {
  await db.end();
}

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceOwner, validReview, independentPublishers } from '../src/lib/evidence-policy.ts';
import { isolated, stagingUrl } from '../scripts/staging.mjs';
const manifest = JSON.parse(readFileSync('infra/oracle-vps/worker/reviewed-fitments.json','utf8'));
const holds = JSON.parse(readFileSync('infra/oracle-vps/worker/fitment-holds.json','utf8'));
for (const hold of holds) assert.ok(independentPublishers(hold.sources), hold.id);
assert.ok(!independentPublishers(['https://assets.denso-am.eu/catalog.pdf#page=12','https://denso-am.eu/catalog.pdf']));
assert.ok(!independentPublishers(['https://www.kybme.com/shocks.pdf','https://kyb-europe.com/shocks.pdf','https://unknown.invalid/faq']));
for(const item of manifest) {
  const owners=new Set(item.sources.map(sourceOwner).filter(Boolean));
  assert.ok(owners.size>=2, 'Independent publisher evidence required for '+item.vehicle);
}
const reason = 'Confirmed exact application and number';
const refs = ['https://kyb-europe.com/catalog.pdf#page=45', 'https://www.autodoc.co.uk/kyb/123'];
assert.ok(validReview('verified', reason, refs, true));
for (const second of [
  refs[0],
  'https://kybme.com/catalog.pdf',
  'https://www.autodoc.co.uk/',
  'http://www.autodoc.co.uk/kyb/1',
  'https://autodoc.co.uk.example.org/catalog',
  'https://autodoc.co.uk/kyb?token=x',
  'https://user@autodoc.co.uk/test',
]) {
  assert.equal(validReview('verified', reason, [refs[0], second], true), false);
}
assert.equal(sourceOwner('https://kyb-europe.com/catalog.pdf#page=45'), 'kyb');
assert.ok(!validReview('verified', reason, refs, false));
assert.ok(!validReview('publish', reason, refs, true));
assert.ok(validReview('conflict', reason, [], false));
assert.throws(() =>
  stagingUrl({ NEON_BRANCH: 'carzbot-staging', DATABASE_URL: 'postgres://other.neon.tech/db' }),
);
const cfg = {
  NEON_BRANCH: 'carzbot-staging',
  DATABASE_URL: 'postgres://ep-lingering-shadow-avl4gdw7.example.neon.tech/db',
  MAIN_DATABASE_URL: 'ignored',
  V2_DATABASE_URL: 'ignored',
};
const env = isolated(cfg);
assert.equal(env.DATABASE_URL, env.V2_DATABASE_URL);
assert.ok(!env.MAIN_DATABASE_URL && !env.CARZBOT_BRIDGE_URL && !env.RESEND_API_KEY);
console.log('PASS evidence publishers, decision validation and staging isolation');

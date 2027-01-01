// Aggregate checks only. No requests that create guest searches or touch schedules.
import { neon } from '@neondatabase/serverless';

const live = process.argv.includes('--live');
const url = live ? process.env.MAIN_DATABASE_URL : process.env.V2_DATABASE_URL || process.env.DATABASE_URL;
const endpoint = live ? 'ep-royal-mud-avtkxy4c' : 'ep-lingering-shadow-avl4gdw7';
function check(name, ok) {
  console.log(JSON.stringify({ check: name, ok: Boolean(ok), target: live ? 'demo' : 'staging' }));
  if (!ok) process.exitCode = 1;
}
try {
  const host = new URL(url).hostname;
  if (host.split('.')[0].replace(/-pooler$/, '') !== endpoint || !host.endsWith('.neon.tech')) {
    throw Error('Target mismatch');
  }
  const sql = neon(url);
  const [health] = await sql`
    SELECT
      (SELECT count(*)::int FROM carzbot_v2.part_groups p JOIN carzbot_v2.families f
       ON f.slug=p.family_slug WHERE p.active AND f.active) AS groups,
      (SELECT count(*) FROM carzbot_v2.ingestion_runs
       WHERE status='running' AND started_at<now()-interval '2 hours') AS stale,
      (SELECT count(DISTINCT agent_name) FROM carzbot_v2.ingestion_runs
       WHERE finished_at>now()-interval '30 hours' AND status='succeeded'
       AND agent_name IN ('nightly-egypt-sync','daily-flywheel-and-backup')) AS recent,
      (SELECT count(*) FROM carzbot_v2.ingestion_runs r
       WHERE r.status='failed' AND r.started_at>=now()-interval '30 hours'
       AND r.agent_name IN ('nightly-egypt-sync','daily-flywheel-and-backup')
       AND NOT EXISTS(SELECT FROM carzbot_v2.ingestion_runs s WHERE s.agent_name=r.agent_name
         AND s.started_at>r.started_at AND s.status='succeeded')) AS failed,
      to_regclass('carzbot_v2.collection_quality') IS NOT NULL AS reporting
  `;
  check('active catalog', health.groups > 0);
  if (!live) {
    check('collection views', health.reporting);
  } else {
    check('no stale runs', Number(health.stale) === 0);
    check('sync and backup completed within 30 hours', Number(health.recent) === 2);
    check('no unresolved job failures', Number(health.failed) === 0);
    const response = await fetch('https://carzbot-demo.vercel.app/api/health', {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    const body = await response.json();
    check('HTTPS and web readiness', response.ok && body.status === 'ok');
    check(
      'index and active catalog counts',
      body.engineV2?.typesense === 'ready' && body.engineV2?.typesenseDocs === health.groups,
    );
    check('bridge', body.engineV2?.oracleRedisBridge === 'ready');
    if (process.env.CARZBOT_EXPECTED_SHA) {
      check(
        'approved web revision',
        body.release && process.env.CARZBOT_EXPECTED_SHA.startsWith(body.release),
      );
    }
  }
} catch {
  check('target and service connectivity', false);
}

import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';

// Temporary rollout of reviewed patches 0006–0012. No HTTP endpoint, no seeds.
export function isTarget(env) {
  return env.VERCEL === '1' &&
    env.VERCEL_ENV === 'production' &&
    env.VERCEL_PROJECT_ID === 'prj_77Ykyb5NJA0K2JvgUZtNF8kQ9l1J' &&
    env.VERCEL_GIT_COMMIT_REF === 'master';
}

const patches = [
  '0006_search_foundation', '0007_catalog_publication', '0008_email_registration',
  '0009_release_readiness', '0010_search_feedback', '0011_supplier_offers',
  '0012_catalog_search',
];

export function statements() {
  return patches.flatMap(name => {
    const body = readFileSync(new URL('./sql/post/' + name + '.sql', import.meta.url), 'utf8');
    // These seven scripts contain only simple DDL and the empty catalog slot.
    const sql = body.replace(/^\s*--[^\n]*/gm, '');
    if (/\$\$|\/\*|--/.test(sql)) throw new Error('Unsupported migration syntax');
    return sql.split(';').map(s => s.trim()).filter(Boolean);
  });
}

if (isTarget(process.env)) {
  try {
    const sql = neon(process.env.DATABASE_URL);
    await sql.transaction([
      sql.query("SET LOCAL lock_timeout = '4s'"),
      sql.query("SET LOCAL statement_timeout = '30s'"),
      sql.query("SELECT pg_advisory_xact_lock(20261214, 12)"),
      ...statements().map(statement => sql.query(statement)),
      sql.query("SELECT model_id, result_ids FROM search_events LIMIT 0"),
      sql.query("SELECT session_epoch FROM account_security LIMIT 0"),
      sql.query("SELECT vote FROM search_result_feedback LIMIT 0"),
      sql.query("SELECT active FROM carzbot_supplier_offers LIMIT 0"),
      sql.query("SELECT sha FROM carzbot_catalog.active_release WHERE slot = 1"),
    ]);
    console.log('Search schema transaction completed.');
  } catch (error) {
    const code = /^[0-9A-Z]{5}$/.test(error?.code) ? error.code : 'unknown';
    console.error('Search schema transaction failed. SQLSTATE', code);
    process.exitCode = 1;
  }
}

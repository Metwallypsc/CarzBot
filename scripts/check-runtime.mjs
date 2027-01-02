// Read-only environment check. Never print an origin, credential, or account.
import {neon} from '@neondatabase/serverless';
import {authOrigin,googleConfigured,emailTransportConfigured} from '../src/lib/auth-config.ts';

function check(name,value){
  console.log(value?'PASS':'FAIL',name);
  if(!value)process.exitCode=1;
}
check('AUTH_SECRET (at least 32 characters)',process.env.AUTH_SECRET?.length>=32);
check('Fixed account origin',authOrigin());
check('Google configuration and readiness flag',googleConfigured());
check('Email transport configuration',emailTransportConfigured());
try{
  const sql=neon(process.env.DATABASE_URL);
  const [status]=await sql`SELECT
    (SELECT count(*) FROM users u LEFT JOIN account_security s ON u.id=s.user_id
      LEFT JOIN google_identities g ON g.user_id=u.id WHERE false),
    (SELECT count(*) FROM signup_tokens WHERE false),
    (SELECT count(*) FROM password_reset_tokens WHERE false),
    EXISTS(SELECT FROM users WHERE role='admin') admin`;
  check('PostgreSQL account tables',status);
  check('Administrator account',status.admin);
  const [events] = await sql`SELECT to_regclass('public.product_events') IS NOT NULL AND to_regclass('public.activity_counts') IS NOT NULL present`;
  check('Analytics schema',events.present);
  const catalog=neon(process.env.V2_DATABASE_URL?.trim() || process.env.DATABASE_URL);
  const [coverage]=await catalog`SELECT
    EXISTS(SELECT FROM carzbot_v2.egypt_vehicles v JOIN carzbot_v2.families f ON f.slug=v.family_slug
      WHERE v.active AND v.sold_in_egypt AND f.active) models,
    EXISTS(SELECT FROM carzbot_v2.part_groups g JOIN carzbot_v2.families f ON f.slug=g.family_slug
      JOIN carzbot_v2.vehicle_fitments v ON v.part_group_id=g.id
      WHERE g.active AND f.active AND v.is_egypt_market AND g.verification_status='verified_primary'
      AND btrim(g.source_proof)<>'') parts`;
  const [quality] = await catalog`SELECT to_regclass('carzbot_v2.collection_quality') IS NOT NULL present`;
  check('Collection reporting schema',quality.present);
  check('Active Egyptian model directory',coverage.models);
  check('Published part applications',coverage.parts);
}catch{
  check('Database connection and required schema',false);
}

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
    EXISTS(SELECT 1 FROM carzbot_catalog.vehicle_models JOIN carzbot_catalog.vehicle_observations
      USING(make_key,model_key) JOIN carzbot_catalog.vehicle_sources USING(provider)) models,
    EXISTS(SELECT 1 FROM carzbot_catalog.claims JOIN carzbot_catalog.active_release USING(sha)
      WHERE slot=1 AND kind='fitment') parts`;
  check('PostgreSQL account tables',status);
  check('Imported model identities',status.models);
  check('Published part applications',status.parts);
}catch{
  check('Database connection and required schema',false);
}

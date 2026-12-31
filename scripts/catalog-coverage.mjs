// Count explicit directory links separately from eligibility for independent verification.
import postgres from 'postgres';
import { mkdir, writeFile } from 'node:fs/promises';

const target = process.argv[2];
if (!['prod','staging'].includes(target)) throw Error('Expected staging or prod');
const prod = target === 'prod';
const url = new URL(prod ? process.env.MAIN_DATABASE_URL : process.env.DATABASE_URL);
const expected = prod ? 'ep-royal-mud-avtkxy4c' : 'ep-lingering-shadow-avl4gdw7';
if (!url.hostname.endsWith('.neon.tech') || url.hostname.split('.')[0].replace(/-pooler$/, '') !== expected)
  throw Error('Database target mismatch');
const db = postgres(url.href, {max:1});
try {
  const rows = await db.begin('read only', sql => sql`
    WITH counts AS (
      SELECT v.family_slug, v.brand_en, v.model_en, v.generation_code, v.years_label,
        (f.active AND v.active AND v.sold_in_egypt) AS listed,
        count(DISTINCT p.id)::int AS linked,
        count(DISTINCT p.id) FILTER (WHERE p.category='oil_filter')::int AS oil,
        count(DISTINCT p.id) FILTER (WHERE p.category='air_filter')::int AS air,
        count(DISTINCT p.id) FILTER (WHERE p.category='cabin_filter')::int AS cabin,
        count(DISTINCT p.id) FILTER (WHERE p.category='spark_plug')::int AS plugs,
        count(DISTINCT p.id) FILTER (WHERE p.category='brake_pad' AND p.position ILIKE 'front%')::int AS front_pads,
        count(DISTINCT p.id) FILTER (WHERE p.category='brake_pad' AND p.position ILIKE 'rear%')::int AS rear_pads,
        count(DISTINCT p.id) FILTER (WHERE (
          SELECT count(DISTINCT lower(m[1])) FROM regexp_matches(p.source_proof,
          'https?://(?:www[.])?([a-z0-9.-]+[.][a-z]{2,})/[^[:space:]]+', 'gi') AS m
        )>=2)::int AS two_url_candidates
      FROM carzbot_v2.egypt_vehicles v
      JOIN carzbot_v2.families f ON f.slug=v.family_slug
      LEFT JOIN carzbot_v2.vehicle_fitments vf ON vf.vehicle_id=v.id AND vf.is_egypt_market
      LEFT JOIN carzbot_v2.part_groups p ON p.id=vf.part_group_id AND p.active AND p.verification_status='verified_primary'
      GROUP BY v.id,f.active
    ) SELECT * FROM counts ORDER BY family_slug,brand_en,model_en,generation_code`);
  // Export identifiers only, never customer data or free-form notes.
  const backlog = await db.begin('read only', sql => sql`
    SELECT g.id, g.family_slug, g.category, g.safety_sensitive,
      (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments v
        WHERE v.part_group_id=g.id AND v.is_egypt_market) AS egypt_applications,
      (SELECT count(*)::int FROM carzbot_v2.part_numbers n WHERE n.part_group_id=g.id) AS identifiers
    FROM carzbot_v2.part_groups g
    WHERE g.active AND (SELECT count(DISTINCT lower(m[1])) FROM regexp_matches(g.source_proof,
      'https?://(?:www[.])?([a-z0-9.-]+[.][a-z]{2,})/[^[:space:]]+', 'gi') AS m)<2
    ORDER BY g.safety_sensitive DESC, egypt_applications DESC, identifiers DESC, g.id`);
  await mkdir('test-results', {recursive:true});
  await writeFile('test-results/evidence-backlog-'+target+'.json',JSON.stringify(backlog,null,2));
  await writeFile('test-results/coverage-'+target+'.json',JSON.stringify({
    target, measured:new Date(), scope:'Only explicit vehicle_id links. Zero does not exclude free-text fitments. URLs require independent review.',rows
  },null,2));
  console.log(target, {missingEvidence:backlog.length,safetySensitive:backlog.filter(g=>g.safety_sensitive).length,
    vehicles:rows.length,listed:rows.filter(r=>r.listed).length,
    directLinks:rows.filter(r=>r.listed&&r.linked).length,
    twoUrls:rows.filter(r=>r.listed&&r.two_url_candidates).length});
} catch(e) {
  console.error('Coverage query failed',e.code);
  process.exitCode=1;
} finally {await db.end();}

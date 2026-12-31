// Staging only. Preserve every identifier and source for specialist review.
import postgres from 'postgres';
import {readFileSync} from 'node:fs';

const target = new URL(process.env.DATABASE_URL);
if (!target.hostname.endsWith('.neon.tech') || process.env.NEON_BRANCH !== 'carzbot-staging' ||
    target.hostname.split('.')[0].replace(/-pooler$/, '') !== 'ep-lingering-shadow-avl4gdw7') {
  throw Error('Staging endpoint required');
}
const candidates = [
  'geely:oil-filter-toyota-w68-3',
  'p4:hyundai-elantra-hd-pads-front',
  'fiat:filters-oil-fire-spinon', 'mannfilter:W6103',
  'p4:honda-civic-pads-front', 'p4:toyota-corolla-e210-pads-front-akebono', 'p4:nissan-sunny-n17-cabin-filter',
  'toyota-lexus:kyb-front-334832', 'toyota-lexus:kyb-rear-341821', 'changan-gwm:shock-front-byd-f3',
  'stellantis:shock-absorber-301', 'mitsubishi-suzuki:shock-front-suzuki-ciaz-swift',
  'vag:kyb-front-3348341', 'kyb:3358081', 'hyundai-kia:kyb-front-338022',
  'nissan-renault:kyb-front-3340172', 'nissan-renault:kyb-rear-349078',
  'mitsubishi-suzuki:oil-filter-mitsubishi-w610-3', 'mitsubishi-suzuki:cabin-filter-suzuki',
  'changan-gwm:air-filter-byd-f3-corolla', 'chery-jetour:cabin-filter-toyota-cross-cuk1919',
  'changan-gwm:cabin-filter-byd-f3-corolla', 'hyundai-kia:spark-plug-gamma-lzkr6b10e',
  'mg-saic:air-filter-mg-c26064', 'toyota-lexus:oil-filter-belta-ciaz-w610-1',
  'vgv:filters-oil-filter-jl473zq7-15t', 'vgv:filters-oil-filter-tle4g15d-15t',
];
const gate = readFileSync(new URL('../infra/oracle-vps/worker/catalog_gate.sql', import.meta.url), 'utf8');
const db = postgres(target.href, {max:1});
const apply = process.argv.includes('--apply-staging');
try {
  await db.begin('isolation level serializable', async sql => {
    const [before] = await sql.unsafe(gate);
    const fits = await sql`
      UPDATE carzbot_v2.vehicle_fitments vf SET is_egypt_market=false
      FROM carzbot_v2.part_groups g WHERE g.id=vf.part_group_id AND g.active AND vf.is_egypt_market AND (
        (g.id='toyota-lexus:oil-filter-spinon-90915-yzze1' AND vf.brand_en='Suzuki'
          AND vf.model_en='Ciaz / Ertiga / Swift' AND vf.engine_spec='K15B / K12')
        OR
        (vf.brand_en ILIKE 'Toyota' AND vf.model_en ~* '(prado|fortuner|land cruiser)' AND vf.engine_spec ~* 'd-?4d')
        OR (vf.brand_en ILIKE 'Hyundai' AND vf.model_en ~* 'elantra.*\\mhd\\M'
          AND (vf.year_to IS NULL OR vf.year_to >= 2021 OR vf.years_label ~* 'present|[+]'))
      ) RETURNING vf.part_group_id`;
    const touched = fits.map(f => f.part_group_id);
    const groups = await sql`
      UPDATE carzbot_v2.part_groups g SET active=false, verification_status='quarantined',
        quarantine_reason='Pending independent catalog review of number, generation, engine and fitment', updated_at=now()
      WHERE g.active AND (
        (g.id=ANY(${candidates}::text[]) AND COALESCE(g.source_proof,'') !~* 'https?://.*https?://')
        OR EXISTS (SELECT FROM carzbot_v2.part_numbers n WHERE n.part_group_id=g.id
          AND n.brand ILIKE 'kyb%' AND n.mpn_norm ~ '^[0-9]{7}$'
          AND g.source_kind IS DISTINCT FROM 'ws2_reverified')
        OR (g.id=ANY(${touched}::text[]) AND NOT EXISTS (SELECT FROM carzbot_v2.vehicle_fitments vf
          WHERE vf.part_group_id=g.id AND vf.is_egypt_market))
        OR (g.family_slug='vgv' AND g.safety_sensitive AND g.name_en ~* '^(bolt|hexagon flange bolt|clip)$')
      )`;
    const paused = await sql`
      UPDATE carzbot_v2.families SET active=false, updated_at=now()
      WHERE active AND slug IN (
        SELECT f.slug
    FROM carzbot_v2.families f
    LEFT JOIN carzbot_v2.part_groups g ON g.family_slug=f.slug AND g.active
      AND g.verification_status='verified_primary' AND btrim(g.source_proof)<>''
      AND g.category NOT IN ('shock_absorber','coil_spring')
      AND EXISTS (SELECT FROM carzbot_v2.vehicle_fitments vf WHERE vf.part_group_id=g.id AND vf.is_egypt_market)
    WHERE f.active GROUP BY f.slug
    HAVING count(g.id)<25 OR count(DISTINCT g.category) FILTER (
      WHERE g.category IN ('oil_filter','air_filter','cabin_filter','spark_plug')
         OR (g.category='brake_pad' AND g.position ~* '\\mfront\\M')) < 5
  ) RETURNING slug`;
    const [after] = await sql.unsafe(gate);
    console.log({apply, paused, fitmentsExcluded:fits.length, groupsQuarantined:groups.count, before, after});
    if (after.diesel_or_lpg_fits || after.bad_kyb_or_misparsed || after.generation_bleed_fits ||
        after.active_part_groups !== before.active_part_groups-groups.count) throw Error('Unexpected remaining hazards');
    if (!apply) throw Error('dry run');
  });
} catch(e) {
  if (e.message !== 'dry run') {console.error('Quarantine rolled back', e.code || 'failed check'); process.exitCode=1;}
} finally {await db.end();}

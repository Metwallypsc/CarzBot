// Atomic, staging-only. Preserve superseded applications and their original links for audit.
import postgres from 'postgres';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { require as loadTypeScript } from 'tsx/cjs/api';

const { independentPublishers } = loadTypeScript('../src/lib/evidence-policy.ts', import.meta.url);

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const catalog = JSON.parse(read('../infra/oracle-vps/worker/reviewed-fitments.json'));
const holds = JSON.parse(read('../infra/oracle-vps/worker/fitment-holds.json'));
const gate = read('../infra/oracle-vps/worker/catalog_gate.sql');
const target = new URL(process.env.DATABASE_URL);
if (process.env.NEON_BRANCH !== 'carzbot-staging' ||
    !/^ep-lingering-shadow-avl4gdw7(-pooler)?\.[\w.-]+\.neon\.tech$/.test(target.hostname)) {
  throw Error('Staging endpoint required');
}
const apply = process.argv.includes('--apply-staging');
const normalize = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const db = postgres(target.href, {max:1, onnotice:()=>{}});
const preview = new Error('Rollback preview');
try {
  await db.begin('isolation level serializable', async sql => {
    await sql.unsafe('SET LOCAL search_path = carzbot_v2, pg_catalog');
    const [before] = await sql.unsafe(gate);
    let inserted = 0, held = 0;
    // A reviewed hold applies to one exact snapshot. Stop if another reviewer has changed it.
    for (const hold of holds) {
      if (!independentPublishers(hold.sources)) throw Error('Drift '+hold.id);
      const [current] = await sql`SELECT g.active,g.quarantine_reason,q.revision,q.last_id
        FROM part_groups g JOIN evidence_queue q ON q.id=g.id WHERE g.id=${hold.id} FOR UPDATE OF g`;
      if (!current || !current.active) continue;
      if (current.revision!==hold.revision || Number(current.last_id)!==0)
        throw Error('Drift '+hold.id);
      await sql`UPDATE part_groups SET active=false,verification_status='quarantined',
        quarantine_reason=${hold.reason},updated_at=now() WHERE id=${hold.id}`;
      held++;
    }
    for (const item of catalog) {
      const {vehicle, model, generation, variant, engine, years:[start,end], category,
        brand, name, arabic, position, specs, warnings, oe, supplier, mpn, sources} = item;
      const base = ['review',vehicle,normalize(mpn)].join(':');
      const id = item.application ? base+':'+item.application : base;
      if (item.application && !catalog.some(other => !other.application && other.vehicle===vehicle &&
        other.mpn===mpn && other.oe===oe && other.specs===specs && other.supplier===supplier &&
        other.position===position && other.engine!==engine && other.model!==model)) throw Error(id);
      const hosts = new Set(sources.map(s => {
        const url = new URL(s);
        if (url.protocol !== 'https:' || url.pathname === '/' || url.username || url.password) throw Error(id);
        return url.hostname.replace(/^www\./,'');
      }));
      const [car] = await sql`SELECT family_slug FROM egypt_vehicles WHERE id=${vehicle}
        AND active AND brand_en=${brand} AND year_from<=${start} AND year_to>=${end}`;
      if (!car || start>end || hosts.size<2 || !independentPublishers(sources) || !model.includes(generation) || !engine ||
        !specs.includes('mm') || !position || !variant || !warnings || !normalize(oe) || !normalize(mpn)) throw Error(id);
      const proof = [brand, model, variant, start+'-'+end, engine, position, specs, oe, supplier, mpn, ...sources].join(' | ');
      const brake = category==='brake_pad';
      const shock = category==='shock_absorber';
      const group = {
        id, family_slug:car.family_slug, system_slug:shock?'suspension_steering':brake?'brakes':'filters', category, photo_category:category,
        name_en:name, name_ar:arabic, position, specs, warnings, safety_sensitive:brake || shock,
        best_tier:'manufacturer_catalog', source_kind:'ws2_reverified', active:true,
        verification_status:'verified_primary', quarantine_reason:'', source_proof:proof,
      };
      const numbers = [[brand,oe,'oem',sources[1]],[supplier,mpn,'aftermarket',sources[0]]].map(
        ([maker,code,kind,url]) => ({part_group_id:id,brand:maker,mpn:code,mpn_norm:normalize(code),
          kind,confidence_tier:'manufacturer_catalog',brand_rank:98,source_url:url,notes:variant}));
      const fit = {part_group_id:id,vehicle_id:vehicle,brand_en:brand,model_en:model,years_label:start+'–'+end,
        year_from:start,year_to:end,engine_spec:engine,region:brand==='BYD'?'Chinese':['Peugeot','Skoda','Fiat'].includes(brand)?'European':'Japanese_Korean',shared_number:oe,
        confidence_tier:'manufacturer_catalog',is_egypt_market:true,fitment_role:'native',egypt_rank_score:98,
        source_url:sources[0],notes:variant};
      const [existing] = await sql`SELECT ${sql(Object.keys(group))} FROM part_groups WHERE id=${id}`;
      if (existing) {
        const [review] = await sql`SELECT state FROM evidence_queue WHERE id=${id}`;
        if (review?.state !== 'verified') throw Error('Drift '+id);
        const found = await sql`SELECT ${sql(Object.keys(numbers[0]))} FROM part_numbers WHERE part_group_id=${id} ORDER BY kind DESC`;
        const fits = await sql`SELECT ${sql(Object.keys(fit))} FROM vehicle_fitments WHERE part_group_id=${id}`;
        if (!isDeepStrictEqual(existing,group) || !isDeepStrictEqual([...found],numbers) ||
            !isDeepStrictEqual([...fits],[fit])) throw Error('Drift '+id);
        continue;
      }
      // Sharing a supplier SKU does not transfer OE numbers, applications or evidence.
      const collisions = await sql`SELECT g.id,g.source_kind,n.brand,n.kind,n.mpn_norm,g.category,g.position,g.specs
        FROM part_numbers n JOIN part_groups g ON g.id=n.part_group_id
        WHERE g.active AND g.id<>${base} AND n.mpn_norm IN ${sql(numbers.map(n=>n.mpn_norm))}`;
      if (collisions.length || item.sharedProduct) {
        const [other]=collisions;
        if (collisions.length!==1 || other.id!==item.sharedProduct || other.source_kind!=='ws2_reverified' ||
            other.brand!==supplier || other.kind!=='aftermarket' || other.mpn_norm!==normalize(mpn) ||
            other.category!==category || other.position!==position || other.specs!==specs ||
            !catalog.some(c=>['review',c.vehicle,normalize(c.mpn)].join(':')===other.id &&
              c.vehicle!==vehicle && c.supplier===supplier && c.oe!==oe && c.engine!==engine &&
              c.sources[0]!==sources[0] && c.sources[1]!==sources[1])) throw Error('Review duplicate '+id);
      }
      await sql`INSERT INTO part_groups ${sql(group)}`;
      await sql`INSERT INTO part_numbers ${sql(numbers)}`;
      await sql`INSERT INTO vehicle_fitments ${sql(fit)}`;
      inserted++;
    }
    // This family was paused when its last oil filter was quarantined. Check
    // the complete family coverage invariant in the same transaction.
    if (inserted && catalog.some(item=>item.vehicle.startsWith('mitsubishi-suzuki:'))) {
      await sql`UPDATE families SET active=true, updated_at=now()
        WHERE slug='mitsubishi-suzuki' AND NOT active`;
    }
    const [after] = await sql.unsafe(gate);
    if (after.hollow_families || after.active_part_groups !== before.active_part_groups + inserted - held ||
        Object.keys(before).some(k=>!k.startsWith('active_') && Number(after[k])>Number(before[k]))) {
      throw Error('Gate regression');
    }
    console.log(JSON.stringify({apply,inserted,held,after}));
    if (!apply) throw preview;
  });
} catch (err) {
  if (err !== preview) {
    console.error('Staging transaction failed', err.code || err.name, err.constraint_name || '',
      /^(Drift |Review duplicate |review:|Gate regression)/.test(err.message) ? err.message : '');
    process.exitCode = 1;
  }
} finally {
  await db.end();
}

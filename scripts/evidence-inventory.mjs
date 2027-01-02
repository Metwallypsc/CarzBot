// Connected read-only breakdown. Store detailed data outside git.
import { mkdirSync, writeFileSync } from 'node:fs';
import { stagingUrl } from './staging.mjs';
import { csv } from '../src/lib/report-range.ts';
import { sourceOwner } from '../src/lib/evidence-policy.ts';
import postgres from 'postgres';
import { evidenceExportSql } from '../src/lib/evidence-export.ts';

const dir = 'test-results/evidence';
mkdirSync(dir, { recursive: true });
const db = postgres(stagingUrl(process.env), { ssl: 'require', max: 1, onnotice: () => {} });
const save = (file, rows) => {
  if (!rows.length) throw Error('Empty inventory');
  const fields = Object.keys(rows[0]);
  writeFileSync(
    dir + '/' + file + '.csv',
    csv([fields, ...rows.map((r) => fields.map((k) => String(r[k] ?? '')))]),
  );
  console.log(file, rows.length);
};
try {
  await db.begin('isolation level repeatable read read only', async (sql) => {
    await sql.unsafe('SET LOCAL search_path = carzbot_v2,pg_catalog');
    const rows = await sql.unsafe(
      `SELECT id,family_slug,category,source_kind,source_proof,domains,codes,vehicles,links,position,specs,safety_sensitive,oe_numbers,fitments,missing_vehicle_links,unresolved_years,missing_engines,revision,state FROM (${evidenceExportSql}) gaps WHERE active AND domains<2 ORDER BY id`,
    );
    const counts = {};
    for (const row of rows) {
      const owners = new Set(row.links.map(sourceOwner).filter(Boolean));
      row.triage = !row.links.length
        ? 'no_https'
        : !owners.size
          ? 'generic_or_unlisted'
          : owners.size === 1
            ? 'one_publisher'
            : 'check_independence';
      row.candidate_publishers = [...owners].sort().join(', ');
      row.gaps = [
        'independent evidence',
        !row.oe_numbers && 'OE number',
        !row.fitments && 'application',
        row.missing_vehicle_links && 'vehicle link',
        row.unresolved_years && 'year range',
        row.missing_engines && 'engine',
        !row.specs?.trim() && 'specifications',
        !row.position?.trim() && 'position if applicable',
      ]
        .filter(Boolean)
        .join(', ');
      row.required =
        'Check exact number, OE, application, years, engine, variant and side. Record primary and independent item URLs.';
      const id = row.source_kind + ' / ' + row.triage;
      counts[id] = (counts[id] || 0) + 1;
    }
    save('missing', rows);
    console.log(counts);
    const missing = 'WITH gap AS (SELECT id FROM evidence_queue WHERE active AND domains<2) ';
    for (const [file, query] of Object.entries({
      sources:
        'SELECT g.source_kind,g.category,count(*) groups FROM gap JOIN part_groups g USING(id) GROUP BY 1,2 ORDER BY 3 DESC,1,2',
      manufacturers:
        'SELECT n.brand,n.kind,count(DISTINCT gap.id) groups,count(DISTINCT n.mpn_norm) numbers FROM gap LEFT JOIN part_numbers n ON n.part_group_id=gap.id GROUP BY 1,2 ORDER BY 3 DESC,1,2',
      brands:
        'SELECT v.brand_en,count(DISTINCT gap.id) groups,count(DISTINCT v.model_en) models FROM gap LEFT JOIN vehicle_fitments v ON v.part_group_id=gap.id GROUP BY 1 ORDER BY 2 DESC,1',
      models:
        'SELECT v.brand_en,v.model_en,count(DISTINCT gap.id) groups,count(*) FILTER(WHERE v.is_egypt_market) local_fitments FROM gap LEFT JOIN vehicle_fitments v ON v.part_group_id=gap.id GROUP BY 1,2 ORDER BY 3 DESC,1,2',
    })) {
      const data = await sql.unsafe(missing + query);
      save(file, data);
      console.log(data.slice(0, 4));
    }
  });
} catch (err) {
  console.error('Read-only evidence inventory unavailable', err.code ?? err.name);
  process.exitCode = 1;
} finally {
  await db.end();
}

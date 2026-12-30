#!/usr/bin/env node
/**
 * WS-7 Database Hygiene & Performance Indexing (Staging-first -> Production).
 * - Drops archived legacy `carzbot_catalog` schema (reclaiming 21 MB)
 * - Drops strictly unreferenced 0-row legacy `public.*` tables (17 tables; preserves ALL active auth/search/bookmark/supplier/offer tables)
 * - Creates composite B-Tree & pattern indexes on `carzbot_v2.vehicle_fitments` and `carzbot_v2.part_numbers`
 * - Verifies `EXPLAIN ANALYZE` execution time < 30ms on top production search queries
 */
import postgres from 'postgres';

const target = process.argv.includes('--prod') ? 'prod' : 'staging';
const dbUrl = target === 'prod' ? process.env.MAIN_DATABASE_URL : process.env.DATABASE_URL;
if (!dbUrl) {
  console.error(`Missing DB URL for ${target}`);
  process.exit(1);
}

// Strictly verified 0-row legacy tables with ZERO SQL references anywhere in active `src/`
const LEGACY_EMPTY_PUBLIC_TABLES = [
  'service_provider_specialties',
  'service_providers',
  'supplier_parts',
  'part_alternatives',
  'part_compatibility',
  'part_synonyms',
  'curated_recommendations',
  'extraction_review_queue',
  'chat_knowledge',
  'chat_qa',
  'chat_queries',
  'knowledge_requests',
  'car_model_specs',
  'import_batches',
  'audit_log',
  'parts',
  'part_categories',
];

const sql = postgres(dbUrl, { max: 1 });
try {
  // 1) Drop archived legacy carzbot_catalog schema
  await sql.unsafe('DROP SCHEMA IF EXISTS carzbot_catalog CASCADE');
  console.log(`[${target.toUpperCase()}] Dropped schema carzbot_catalog CASCADE.`);

  // 2) Verify each candidate public table truly has 0 rows before dropping (safety rail!)
  let dropped = 0;
  for (const tbl of LEGACY_EMPTY_PUBLIC_TABLES) {
    const exists = await sql`
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = ${tbl}
    `;
    if (!exists.length) continue;
    const cntRows = await sql.unsafe(`SELECT count(*)::int AS c FROM public."${tbl}"`);
    const cnt = Number(cntRows[0]?.c ?? 0);
    if (cnt > 0) {
      console.warn(`[${target.toUpperCase()}] SKIPPING public.${tbl} because it has ${cnt} rows!`);
      continue;
    }
    await sql.unsafe(`DROP TABLE IF EXISTS public."${tbl}" CASCADE`);
    dropped++;
  }
  console.log(`[${target.toUpperCase()}] Dropped ${dropped} empty unreferenced legacy public.* tables.`);

  // 3) Add composite B-Tree & pattern indexes for sub-30ms queries on carzbot_v2
  await sql.unsafe(`
    CREATE INDEX IF NOT EXISTS idx_vf_egypt_brand_model_years
      ON carzbot_v2.vehicle_fitments (lower(brand_en), model_en, year_from, year_to)
      WHERE is_egypt_market = TRUE;
    CREATE INDEX IF NOT EXISTS idx_vf_egypt_brand_rank
      ON carzbot_v2.vehicle_fitments (lower(brand_en), egypt_rank_score DESC)
      WHERE is_egypt_market = TRUE;
    CREATE INDEX IF NOT EXISTS idx_pn_mpn_norm_pattern
      ON carzbot_v2.part_numbers (mpn_norm text_pattern_ops);
    ANALYZE carzbot_v2.vehicle_fitments;
    ANALYZE carzbot_v2.part_numbers;
    ANALYZE carzbot_v2.part_groups;
  `);
  console.log(`[${target.toUpperCase()}] Ensured composite indexes & ran ANALYZE.`);

  // 4) Verify EXPLAIN ANALYZE latency (< 30ms target) on top queries
  const q1 = await sql.unsafe(`
    EXPLAIN (ANALYZE, FORMAT JSON)
    SELECT pg.id, vf.brand_en, vf.model_en, vf.egypt_rank_score
    FROM carzbot_v2.vehicle_fitments vf
    JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
    JOIN carzbot_v2.families f ON f.slug = pg.family_slug
    WHERE pg.active = TRUE AND f.active = TRUE AND vf.is_egypt_market = TRUE
      AND lower(vf.brand_en) = ANY(ARRAY['nissan'])
      AND pg.category = ANY(ARRAY['oil_filter'])
      AND (vf.year_from IS NULL OR vf.year_from <= 2022)
      AND (vf.year_to IS NULL OR vf.year_to >= 2022)
    ORDER BY vf.egypt_rank_score DESC
    LIMIT 100
  `);
  const t1 = q1[0]['QUERY PLAN'][0]['Execution Time'];

  const q2 = await sql.unsafe(`
    EXPLAIN (ANALYZE, FORMAT JSON)
    SELECT pg.id, pn.brand, pn.mpn
    FROM carzbot_v2.part_numbers pn
    JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id
    WHERE pn.mpn_norm = 'W81180' AND pg.active = TRUE
    LIMIT 20
  `);
  const t2 = q2[0]['QUERY PLAN'][0]['Execution Time'];

  const remPublic = await sql`
    SELECT count(*)::int AS cnt FROM information_schema.tables WHERE table_schema = 'public'
  `;
  const remCatalog = await sql`
    SELECT count(*)::int AS cnt FROM information_schema.schemata WHERE schema_name = 'carzbot_catalog'
  `;
  console.log(`[${target.toUpperCase()}] VERIFY: carzbot_catalog_exists=${remCatalog[0].cnt} remaining_public_tables=${remPublic[0].cnt} explain_vehicle_ms=${t1.toFixed(2)} explain_mpn_ms=${t2.toFixed(2)}`);
  if (t1 >= 30 || t2 >= 30) {
    console.warn(`[${target.toUpperCase()}] WARNING: query latency >= 30ms`);
  }
} finally {
  await sql.end();
}

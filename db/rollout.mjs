import { createHash } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

// Selected manufacturer applications. Dates are production starts only.
// No end date, Egyptian market fit, equivalence or alternate OE is inferred.
const products = [
  {
    mpn: 'C 26 064', category: 'air_filter',
    source: 'https://www.mann-filter.com/cn-zh/catalog/search-results/product.html/c26064_mann-filter.html',
    applications: [
      ['VGV', 'U75 PLUS', 'HY4C20B', '2.0T GDI', '2021-06'],
      ['VGV', 'VX7', 'HY4C20B', '2.0T', '2022-02'],
      ['MG', 'ONE', '15C4E', '1.5T', '2021-12'],
    ],
  },
  {
    mpn: 'CUK 20 057', category: 'cabin_filter',
    source: 'https://www.mann-filter.com/cn-zh/catalog/search-results/product.html/cuk20057_mann-filter.html',
    applications: [
      ['VGV', 'U75 PLUS', 'HY4C20B', '2.0T GDI', '2021-06'],
      ['VGV', 'VX7', 'HY4C20B', '2.0T', '2022-02'],
    ],
  },
  {
    mpn: 'C 32 061', category: 'air_filter',
    source: 'https://www.mann-filter.com/sg-en/catalog/search-results/product.html/c32061_mann-filter.html',
    applications: [
      ['Jetour', 'Dasheng / Dashing', 'SQRE4T15C', '1.5T', '2022-09'],
      ['Jetour', 'Dasheng / Dashing', 'SQRF4J16', '1.6T', '2022-09'],
      ['Jetour', 'X70', 'SQRF4J16', '1.6T', '2021-11'],
      ['Jetour', 'X70', 'SQRF4J20', '2.0T', '2022-11'],
      ['Jetour', 'X70 PLUS', 'SQRF4J16;SQRF4J16C', '1.6T DVVT', '2020-10'],
      ['Jetour', 'X70 PLUS', 'SQRF4J20', '2.0T', '2022-11'],
      ['Jetour', 'X70 PRO', 'SQRF4J16;SQRF4J16C', '1.6T', '2023-07'],
      ['Jetour', 'X70 PRO', 'SQRF4J20', '2.0T', '2023-07'],
      ['Jetour', 'X70S', 'SQRF4J16', '1.6T', '2020-07'],
    ],
  },
];

const applications = products.flatMap(({mpn,category,source,applications}) => {
  const number_key = mpn.replaceAll(' ', '');
  const product_id = 'mann:' + number_key.toLowerCase();
  return applications.map(([brand, model, engine_code, qualifier, production_from], i) => ({
    product_id, id: product_id + ':' + i, manufacturer: 'MANN-FILTER', mpn, number_key, category, source,
    claim: {brand, model, engine_code, qualifier, production_from},
    search_text: [mpn, category, brand, model, engine_code].join(' '),
  }));
});
const json = JSON.stringify(applications);
const sha = createHash('sha256').update(json).digest('hex');

// Lock before checking emptiness. An existing release (even an inactive one)
// or any existing record prevents the entire initial import.
export function initialImport(sql) {
  return [
    sql.query("SET LOCAL lock_timeout = '4s'"),
    sql.query("SET LOCAL statement_timeout = '20s'"),
    sql.query("LOCK TABLE carzbot_catalog.active_release, carzbot_catalog.releases, carzbot_catalog.claims IN SHARE ROW EXCLUSIVE MODE"),
    sql`WITH initial AS (
      INSERT INTO carzbot_catalog.releases(sha)
      SELECT ${sha} WHERE EXISTS(SELECT 1 FROM carzbot_catalog.active_release WHERE slot=1 AND sha IS NULL)
        AND NOT EXISTS(SELECT 1 FROM carzbot_catalog.releases)
        AND NOT EXISTS(SELECT 1 FROM carzbot_catalog.claims)
      RETURNING sha
    ), imported AS (
      INSERT INTO carzbot_catalog.claims
        (sha,id,product_id,kind,manufacturer,mpn,category,source,claim,egypt_variant,search_text,number_key)
      SELECT initial.sha, a.id, a.product_id, 'fitment', a.manufacturer, a.mpn, a.category,
        a.source, a.claim, 'unknown', a.search_text, a.number_key
      FROM initial CROSS JOIN jsonb_to_recordset(${json}::text::jsonb)
        AS a(id text, product_id text, manufacturer text, mpn text, category text,
          source text, claim jsonb, search_text text, number_key text)
      RETURNING sha
    )
    UPDATE carzbot_catalog.active_release SET sha=(SELECT sha FROM initial)
    WHERE slot=1 AND sha IS NULL AND (SELECT count(*) FROM imported)=${applications.length}
    RETURNING slot`,
  ];
}

if (process.env.VERCEL === '1' && process.env.VERCEL_ENV === 'production' &&
    process.env.VERCEL_PROJECT_ID === 'prj_77Ykyb5NJA0K2JvgUZtNF8kQ9l1J' &&
    process.env.VERCEL_GIT_COMMIT_REF === 'master') {
  try {
    const sql = neon(process.env.DATABASE_URL);
    const result = await sql.transaction(initialImport(sql));
    console.log(result.at(-1).length ? 'Initial catalog activated.' : 'Existing catalog preserved.');
  } catch (error) {
    const code = /^[0-9A-Z]{5}$/.test(error?.code) ? error.code : 'unknown';
    console.error('Catalog transaction failed. SQLSTATE', code);
    process.exitCode = 1;
  }
}

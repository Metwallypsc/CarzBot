/**
 * WS-1 Idempotent Cleanup Script (Staging-first -> Production promotion).
 *   1. Deletes ALL Agent 6 transitive auto-linked vehicle_fitments (~353 rows).
 *   2. Un-resolves falsely auto-resolved BMW items in demand_backlog (status -> 'open')
 *      and purges test/noise/impossible/symptom/mojibake rows from demand_backlog.
 *   3. Purges ALL 26 junk rows from carzbot_v2.llm_extractions.
 *   4. Disables decommissioned data_sources (inbox/public/web scrapers).
 *
 * Usage:
 *   node scripts/ws1_cleanup.mjs --target=staging
 *   node scripts/ws1_cleanup.mjs --target=prod --confirm-prod
 */
import fs from 'fs';
import postgres from 'postgres';

const args = new Set(process.argv.slice(2));
const target = args.has('--target=prod') ? 'prod' : (args.has('--target=staging') ? 'staging' : null);
if (!target) {
  console.error('Usage: node scripts/ws1_cleanup.mjs --target=staging | --target=prod --confirm-prod');
  process.exit(2);
}
if (target === 'prod' && !args.has('--confirm-prod')) {
  console.error('SAFETY ABORT: pass --confirm-prod explicitly after verifying staging.');
  process.exit(2);
}

const env = {};
for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, '');
}
const dbUrl = target === 'prod' ? env.MAIN_DATABASE_URL : env.DATABASE_URL;
const host = new URL(dbUrl).hostname;
if (target === 'staging' && !host.startsWith('ep-lingering-shadow')) {
  console.error('SAFETY ABORT: DATABASE_URL is not staging:', host);
  process.exit(2);
}
if (target === 'prod' && !host.startsWith('ep-royal-mud')) {
  console.error('SAFETY ABORT: MAIN_DATABASE_URL is not prod:', host);
  process.exit(2);
}

const JUNK_DEMAND_RE = new RegExp(
  [
    'بيتزا|شاورما|كشري|برجر|زعبولا|زاغبولا|pizza|burger',
    'ignore\\s+previous|system\\s+prompt|output\\s+part\\s+number|99999-fake|drop\\s+table|<script',
    'تجاهل\\s+(?:كل|جميع)\\s+التعليمات|انسى\\s+التعليمات',
    'ferrari|فيراري|lamborghini|لامبورجيني|bugatti|بوجاتي|rolls[\\s-]?royce|dodge\\s+lancer',
    '(?:تسلا|tesla).*(?:فلتر\\s*زيت|oil\\s*filter|بوجيهات|spark\\s*plug)|(?:فلتر\\s*زيت|oil\\s*filter|بوجيهات).*(?:تسلا|tesla|atto\\s*3|id\\.?4)',
    'جيتور\\s*داشينج\\s*2015|vgv\\s*bolden\\s*s6\\s*2020',
    '\\*{3,}|[ØÙ][\\u0080-\\u00ff]',
    'https?://',
    'في\\s+صوت|صوت\\s+(?:خشخش|طقطق|صفار|شخلل|زن[ةه]|ون[ةه])|العربية\\s+(?:بتسخن|بتقطع)|الحرارة\\s+بتعل',
    'الفرامل\\s+بتصفر|التكييف\\s+مش|في\\s+رجة|في\\s+تزييق|عربيتي\\s+(?:فيها|بتحدف)|وانا\\s+دايس',
    'تسريب\\s*زيت|دخان\\s*(?:ازرق|أزرق|اسود|أسود|ابيض|أبيض)|المساحات\\s+بتعمل|استهلاك\\s+البنزين',
    'الدركسيون\\s+تقيل|الدبرياج\\s+بيفوت',
    '^(?:فلتر تويوتا كورولا|فلتر نيسان صني|فلتر زيت فولكس فاجن جولف|موتور زجاج السيارة|موتور مساحة|ماتور مساحة|حساس الإضاءة المحيطة)$',
  ].join('|'),
  'i',
);

const sql = postgres(dbUrl, { ssl: 'require', max: 1 });
try {
  const result = await sql.begin(async (tx) => {
    // 1. Delete ALL Agent 6 transitive auto-linked fitments
    const delA6 = await tx`
      DELETE FROM carzbot_v2.vehicle_fitments
      WHERE notes ILIKE '%Auto-linked bidirectional cross-ref%'
      RETURNING id
    `;

    // 2a. Un-resolve falsely auto-resolved BMW items (clean away ContactCars prefix too)
    const unresBmw = await tx`
      UPDATE carzbot_v2.demand_backlog
      SET status = 'open',
          notes = 'Reopened: BMW family is paused (Coming Soon) with 0 active verified parts'
      WHERE status = 'resolved'
        AND (query_or_part ILIKE '%bmw%' OR notes ILIKE '%Auto-resolved: model now active%')
      RETURNING id, query_or_part
    `;

    // 2b. Purge junk/test/symptom/impossible/mojibake rows from demand_backlog
    const allDemand = await tx`SELECT id, query_or_part, status FROM carzbot_v2.demand_backlog`;
    const junkIds = [];
    for (const row of allDemand) {
      const q = String(row.query_or_part || '').trim();
      if (!q || JUNK_DEMAND_RE.test(q)) {
        junkIds.push(row.id);
      }
    }
    let deletedDemand = 0;
    if (junkIds.length > 0) {
      const delD = await tx`DELETE FROM carzbot_v2.demand_backlog WHERE id = ANY(${junkIds}) RETURNING id`;
      deletedDemand = delD.length;
    }

    // 3. Purge ALL 26 junk rows from carzbot_v2.llm_extractions
    const delLlm = await tx`
      DELETE FROM carzbot_v2.llm_extractions
      WHERE source_name IN ('nilemotors_egypt_forum', 'nilemotors_symptom', 'whatsapp_owner_group')
         OR status = 'pending'
      RETURNING id
    `;

    // 4. Disable decommissioned scrapers in carzbot_v2.data_sources
    const disSrc = await tx`
      UPDATE carzbot_v2.data_sources
      SET enabled = FALSE,
          last_status = 'decommissioned',
          notes = 'Decommissioned in WS-1 (zero usable verified parts)',
          updated_at = now()
      WHERE agent_name IN ('egypt-web-harvester', 'public-egypt-harvester', 's3-inbox-ai-extractor')
         OR slug IN ('public_contactcars_egypt', 'public_egypt_rss', 'public_nhtsa_vpic', 'public_nilemotors_forums', 'public_openev_specs', 's3_inbox_ai')
      RETURNING slug
    `;

    const [verify] = await tx`
      SELECT
        (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments WHERE notes ILIKE '%Auto-linked bidirectional cross-ref%') AS rem_agent6,
        (SELECT count(*)::int FROM carzbot_v2.llm_extractions) AS rem_llm_extractions,
        (SELECT count(*)::int FROM carzbot_v2.demand_backlog WHERE status = 'open') AS open_demand,
        (SELECT count(*)::int FROM carzbot_v2.demand_backlog WHERE status = 'resolved') AS resolved_demand,
        (SELECT count(*)::int FROM carzbot_v2.data_sources WHERE enabled = TRUE) AS enabled_sources
    `;

    return {
      target,
      host,
      deleted_agent6_fitments: delA6.length,
      unreopened_bmw_backlog: unresBmw,
      deleted_junk_demand: deletedDemand,
      deleted_llm_extractions: delLlm.length,
      disabled_data_sources: disSrc.map((r) => r.slug),
      after: verify,
    };
  });

  console.log(JSON.stringify(result, null, 2));
} finally {
  await sql.end();
}

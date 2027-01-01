import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import { boundedJson } from '@/lib/bounded-json';
import { isSameOrigin } from '@/lib/guest-session';
import { getV2Sql } from '@/lib/v2-db';
import { clearV2SearchCaches } from '@/lib/search/v2-search';
import { clearLiveFamilyCache } from '@/lib/search/families/live-catalog';

export const dynamic = 'force-dynamic';

function hasIndependentCatalogLinks(value: string) {
  const hosts = new Set<string>();
  for (const match of value.matchAll(/https:\/\/[^\s]+/gi)) {
    try {
      const url = new URL(match[0]);
      if (url.username || url.password || url.pathname === '/' || !url.hostname.includes('.')) return false;
      hosts.add(url.hostname.replace(/^www\./, ''));
    } catch { return false; }
  }
  return hosts.size >= 2;
}

const postSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('override_part'),
    partGroupId: z.string().trim().min(2).max(160),
    overrideType: z.enum(['pin_top', 'suppress', 'edit_arabic']),
    nameAr: z.string().trim().min(2).max(200).optional(),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('clear_override'),
    partGroupId: z.string().trim().min(2).max(160),
    overrideType: z.enum(['pin_top', 'suppress', 'edit_arabic']),
  }),
  z.object({
    action: z.literal('update_vehicle'),
    id: z.string().trim().min(2).max(160),
    soldInEgypt: z.boolean(),
    egyptPopularity: z.number().int().min(0).max(100).optional(),
  }),
  z.object({
    action: z.literal('create_family'),
    slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/),
    nameEn: z.string().trim().min(2).max(120),
    nameAr: z.string().trim().min(2).max(120),
    parentCompany: z.string().trim().max(120).optional(),
    brands: z.array(z.string().trim().min(1).max(40)).min(1).max(12),
    modelsPreview: z.string().trim().max(240).optional(),
    descriptionAr: z.string().trim().max(500).optional(),
    descriptionEn: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal('create_vehicle'),
    familySlug: z.string().trim().min(2).max(60),
    brandEn: z.string().trim().min(2).max(60),
    modelEn: z.string().trim().min(1).max(80),
    modelAr: z.string().trim().max(80).optional(),
    yearsLabel: z.string().trim().max(40).optional(),
    engineCode: z.string().trim().max(60).optional(),
    powertrain: z.enum(['ice', 'hybrid', 'phev', 'ev']).default('ice'),
    egyptPopularity: z.number().int().min(0).max(100).default(85),
    soldInEgypt: z.boolean().default(true),
  }),
  z.object({
    action: z.literal('create_part'),
    familySlug: z.string().trim().min(2).max(60),
    category: z.string().trim().min(2).max(60),
    nameAr: z.string().trim().min(2).max(180),
    nameEn: z.string().trim().min(2).max(180),
    oemNumber: z.string().trim().regex(/^[a-z0-9 .\/-]*\d[a-z0-9 .\/-]*$/i).max(60),
    aftermarketBrand: z.string().trim().min(2).max(60),
    aftermarketMpn: z.string().trim().regex(/^[a-z0-9 .\/-]*\d[a-z0-9 .\/-]*$/i).max(60),
    vehicleBrand: z.string().trim().min(2).max(60),
    vehicleModel: z.string().trim().min(1).max(80),
    yearsLabel: z.string().trim().regex(/^(19|20)\d{2}[-–](19|20)\d{2}$/),
    engineCode: z.string().trim().min(2).max(60),
    position: z.string().trim().min(2).max(60),
    specs: z.string().trim().min(3).max(300),
    sourceProof: z.string().trim().max(1600).refine(hasIndependentCatalogLinks),
    safetySensitive: z.boolean().default(false),
  }),
  z.object({
    action: z.literal('create_alias'),
    aliasKind: z.enum(['brand', 'model', 'synonym_group']),
    canonicalKey: z.string().trim().min(2).max(60),
    aliasValue: z.string().trim().min(1).max(80),
    familySlug: z.string().trim().max(60).optional(),
  }),
  z.object({
    action: z.literal('create_diagnostic'),
    id: z.string().trim().min(2).max(60).regex(/^[a-z0-9_-]+$/),
    pattern: z.string().trim().min(2).max(200),
    symptomAr: z.string().trim().min(3).max(140),
    symptomEn: z.string().trim().min(3).max(140),
    summaryAr: z.string().trim().max(240).optional(),
    causeCategory: z.string().trim().min(2).max(60),
    causeTitleAr: z.string().trim().min(2).max(100),
    causeWhyAr: z.string().trim().max(240).optional(),
    tipAr: z.string().trim().max(260).optional(),
  }),
]);

async function requireStaff() {
  const session = await auth();
  if (!session?.user || !['admin', 'staff'].includes(session.user.role)) {
    return null;
  }
  return session;
}

export async function GET(request: Request) {
  const session = await requireStaff();
  if (!session) return new NextResponse(null, { status: 403 });

  const sql = getV2Sql();
  if (!sql) {
    return NextResponse.json({ error: 'V2 database not configured' }, { status: 503 });
  }

  const url = new URL(request.url);
  const entity = url.searchParams.get('entity') || 'parts';
  const q = (url.searchParams.get('q') || '').trim();
  const family = (url.searchParams.get('family') || 'all').trim();
  const source = (url.searchParams.get('source') || 'all').trim();
  const sold = (url.searchParams.get('sold') || 'all').trim();
  const page = Math.max(1, Math.min(100000, Number.parseInt(url.searchParams.get('page') || '1',10) || 1));
  const pageSize = 40;
  const offset = (page - 1) * pageSize;

  try {
    if (entity === 'families') {
      const items = await sql`
        SELECT slug, name_en, name_ar, parent_company, brands, models_preview, display_order, active, updated_at
        FROM carzbot_v2.families
        ORDER BY display_order ASC, slug ASC
        LIMIT 100
      `;
      return NextResponse.json({ items }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (entity === 'aliases') {
      const like = q ? `%${q}%` : null;
      const items = await sql`
        SELECT id, alias_kind, canonical_key, alias_value, family_slug, source, active, updated_at
        FROM carzbot_v2.vehicle_aliases
        WHERE (${like}::text IS NULL OR canonical_key ILIKE ${like} OR alias_value ILIKE ${like} OR family_slug ILIKE ${like})
        ORDER BY id DESC
        LIMIT 120
      `;
      return NextResponse.json({ items }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (entity === 'diagnostics') {
      const items = await sql`
        SELECT id, patterns, symptom_ar, symptom_en, summary_ar, causes, tip_ar, priority, source, active, updated_at
        FROM carzbot_v2.diagnostic_rules
        ORDER BY priority ASC, id ASC
        LIMIT 100
      `;
      return NextResponse.json({ items }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (entity === 'vehicles') {
      const like = q ? `%${q}%` : null;
      const famFilter = family !== 'all' ? family : null;
      const soldBool = sold === 'true' ? true : sold === 'false' ? false : null;

      const [items, counts] = await Promise.all([
        sql`
          SELECT id, family_slug, brand_en, model_en, model_ar, model_slug,
                 years_label, powertrain, egypt_popularity, photo_url, active, sold_in_egypt
          FROM carzbot_v2.egypt_vehicles
          WHERE (${famFilter}::text IS NULL OR family_slug = ${famFilter})
            AND (${soldBool}::boolean IS NULL OR sold_in_egypt = ${soldBool})
            AND (${like}::text IS NULL OR brand_en ILIKE ${like} OR model_en ILIKE ${like} OR model_ar ILIKE ${like} OR model_slug ILIKE ${like})
          ORDER BY sold_in_egypt DESC, egypt_popularity DESC, family_slug ASC, model_en ASC
          LIMIT 300
        `,
        sql`
          SELECT count(*)::int AS total,
                 count(*) FILTER (WHERE sold_in_egypt = TRUE)::int AS sold_count,
                 count(DISTINCT family_slug)::int AS families_count
          FROM carzbot_v2.egypt_vehicles
        `,
      ]);

      return NextResponse.json(
        {
          stats: counts[0] ?? { total: 0, sold_count: 0, families_count: 0 },
          items,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    // Default: parts (strictly active verified parts unless includeInactive=true is passed)
    const like = q ? `%${q}%` : null;
    const famFilter = family !== 'all' ? family : null;
    const srcFilter = source !== 'all' ? source : null;
    const includeInactive = url.searchParams.get('includeInactive') === 'true';

    const [items, totalRows] = await Promise.all([
      sql`
        SELECT
          pg.id,
          pg.family_slug,
          pg.system_slug,
          pg.category,
          pg.name_ar,
          pg.name_en,
          pg.source_kind,
          pg.best_tier,
          pg.safety_sensitive,
          pg.active,
          (SELECT count(*)::int FROM carzbot_v2.part_numbers pn WHERE pn.part_group_id = pg.id) AS numbers_count,
          (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf WHERE vf.part_group_id = pg.id AND vf.is_egypt_market = TRUE) AS fitments_count,
          COALESCE(
            (SELECT array_agg(DISTINCT o.override_type) FROM carzbot_v2.curated_overrides o WHERE o.part_group_id = pg.id AND o.active = TRUE),
            '{}'::text[]
          ) AS active_overrides
        FROM carzbot_v2.part_groups pg
        WHERE (${includeInactive}::boolean OR pg.active = TRUE)
          AND (${famFilter}::text IS NULL OR pg.family_slug = ${famFilter})
          AND (${srcFilter}::text IS NULL OR pg.source_kind = ${srcFilter})
          AND (
            ${like}::text IS NULL
            OR pg.id ILIKE ${like}
            OR pg.name_ar ILIKE ${like}
            OR pg.name_en ILIKE ${like}
            OR pg.category ILIKE ${like}
            OR EXISTS (
              SELECT 1 FROM carzbot_v2.part_numbers pn
              WHERE pn.part_group_id = pg.id AND (pn.mpn ILIKE ${like} OR pn.brand ILIKE ${like})
            )
          )
        ORDER BY
          CASE pg.source_kind WHEN 'phase4_egypt_core' THEN 0 WHEN 'ws3_egypt_top25' THEN 0 WHEN 'master_family' THEN 1 WHEN 'llm_approved' THEN 2 ELSE 3 END,
          pg.updated_at DESC,
          pg.id ASC
        LIMIT ${pageSize} OFFSET ${offset}
      `,
      sql`
        SELECT count(*)::int AS total
        FROM carzbot_v2.part_groups pg
        WHERE (${includeInactive}::boolean OR pg.active = TRUE)
          AND (${famFilter}::text IS NULL OR pg.family_slug = ${famFilter})
          AND (${srcFilter}::text IS NULL OR pg.source_kind = ${srcFilter})
          AND (
            ${like}::text IS NULL
            OR pg.id ILIKE ${like}
            OR pg.name_ar ILIKE ${like}
            OR pg.name_en ILIKE ${like}
            OR pg.category ILIKE ${like}
            OR EXISTS (
              SELECT 1 FROM carzbot_v2.part_numbers pn
              WHERE pn.part_group_id = pg.id AND (pn.mpn ILIKE ${like} OR pn.brand ILIKE ${like})
            )
          )
      `,
    ]);

    const total = Number((totalRows[0] as { total?: number } | undefined)?.total ?? 0);
    return NextResponse.json(
      {
        total,
        page,
        pageSize,
        items,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    console.error('Admin v2-catalog GET failed');
    return NextResponse.json({ error: 'تعذر تحميل بيانات CarzBot 2.0' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json')) {
    return new NextResponse(null, { status: 403 });
  }
  const session = await requireStaff();
  if (!session) return new NextResponse(null, { status: 403 });

  const parsed = postSchema.safeParse(await boundedJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });
  }

  const sql = getV2Sql();
  if (!sql) {
    return NextResponse.json({ error: 'V2 database not configured' }, { status: 503 });
  }

  const author = session.user.email || session.user.name || 'admin';
  const d = parsed.data;

  try {
    if (d.action === 'override_part') {
      const payload = d.overrideType === 'edit_arabic' && d.nameAr ? { name_ar: d.nameAr } : {};
      await sql`
        UPDATE carzbot_v2.curated_overrides
        SET active = FALSE
        WHERE part_group_id = ${d.partGroupId} AND override_type = ${d.overrideType} AND active = TRUE
      `;
      await sql`
        INSERT INTO carzbot_v2.curated_overrides
          (part_group_id, override_type, payload, reason, author_email, active)
        VALUES (${d.partGroupId}, ${d.overrideType}, ${JSON.stringify(payload)}::jsonb, ${d.reason ?? 'Updated via Admin Parts'}, ${author}, TRUE)
      `;
      if (d.overrideType === 'edit_arabic' && d.nameAr) {
        await sql`
          UPDATE carzbot_v2.part_groups
          SET name_ar = ${d.nameAr}, updated_at = now()
          WHERE id = ${d.partGroupId}
        `;
      }
      clearV2SearchCaches();
      clearLiveFamilyCache();
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'clear_override') {
      await sql`
        UPDATE carzbot_v2.curated_overrides
        SET active = FALSE
        WHERE part_group_id = ${d.partGroupId} AND override_type = ${d.overrideType}
      `;
      clearV2SearchCaches();
      clearLiveFamilyCache();
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'update_vehicle') {
      if (typeof d.egyptPopularity === 'number') {
        await sql`
          UPDATE carzbot_v2.egypt_vehicles
          SET sold_in_egypt = ${d.soldInEgypt}, egypt_popularity = ${d.egyptPopularity}, updated_at = now()
          WHERE id = ${d.id}
        `;
      } else {
        await sql`
          UPDATE carzbot_v2.egypt_vehicles
          SET sold_in_egypt = ${d.soldInEgypt}, updated_at = now()
          WHERE id = ${d.id}
        `;
      }
      clearV2SearchCaches();
      clearLiveFamilyCache();
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'create_family') {
      await sql`
        INSERT INTO carzbot_v2.families
          (slug, name_en, name_ar, parent_company, brands, models_preview, description_ar, description_en, active, updated_at)
        VALUES (
          ${d.slug}, ${d.nameEn}, ${d.nameAr}, ${d.parentCompany ?? ''},
          ${d.brands}::text[], ${d.modelsPreview ?? ''},
          ${d.descriptionAr ?? ''}, ${d.descriptionEn ?? ''}, TRUE, now()
        )
        ON CONFLICT (slug) DO UPDATE SET
          name_en = EXCLUDED.name_en,
          name_ar = EXCLUDED.name_ar,
          parent_company = EXCLUDED.parent_company,
          brands = EXCLUDED.brands,
          models_preview = EXCLUDED.models_preview,
          active = TRUE,
          updated_at = now()
      `;
      clearV2SearchCaches();
      clearLiveFamilyCache();
      return NextResponse.json({ ok: true, slug: d.slug });
    }

    if (d.action === 'create_vehicle') {
      const mSlug = `${d.brandEn} ${d.modelEn}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const id = `${d.familySlug}:${mSlug}`;
      const engines = d.engineCode ? [d.engineCode] : [];
      await sql`
        INSERT INTO carzbot_v2.egypt_vehicles
          (id, family_slug, brand_en, model_en, model_ar, model_slug, years_label,
           engine_codes, powertrain, egypt_popularity, active, sold_in_egypt, updated_at)
        VALUES (
          ${id}, ${d.familySlug}, ${d.brandEn}, ${d.modelEn}, ${d.modelAr ?? ''},
          ${mSlug}, ${d.yearsLabel ?? '2020–2026'}, ${engines}::text[],
          ${d.powertrain}, ${d.egyptPopularity}, TRUE, ${d.soldInEgypt}, now()
        )
        ON CONFLICT (id) DO UPDATE SET
          years_label = EXCLUDED.years_label,
          egypt_popularity = EXCLUDED.egypt_popularity,
          sold_in_egypt = EXCLUDED.sold_in_egypt,
          updated_at = now()
      `;
      clearV2SearchCaches();
      clearLiveFamilyCache();
      return NextResponse.json({ ok: true, id });
    }

    if (d.action === 'create_part') {
      const slugPart = `${d.category}-${d.vehicleBrand}-${d.vehicleModel}-${Date.now().toString(36)}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 72);
      const id = `manual:${slugPart}`;
      const sysSlug = d.category.includes('filter')
        ? 'filters'
        : d.category.includes('brake')
          ? 'brakes'
          : d.category.includes('spark') || d.category.includes('coil')
            ? 'ignition'
            : d.category.includes('shock') || d.category.includes('spring') || d.category.includes('arm') || d.category.includes('link')
              ? 'suspension_steering'
              : 'engine';

      const [first, last] = d.yearsLabel.split(/[-–]/).map(Number);
      const normalized = (n: string) => n.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const proof = [d.sourceProof, d.vehicleBrand, d.vehicleModel, d.yearsLabel, d.engineCode, d.position, d.specs].join(' · ');
      if (last < first || /@|01[0125][0-9]{8}/.test([proof, d.nameAr, d.nameEn, d.aftermarketBrand].join(' ')) ||
          (/^kyb/i.test(d.aftermarketBrand) && d.category === 'shock_absorber' && !/^\d{6}$/.test(normalized(d.aftermarketMpn))) ||
          (/^denso/i.test(d.aftermarketBrand) && /^(DCRI|DCRP|DCRS|DG)/.test(normalized(d.aftermarketMpn)))) {
        return NextResponse.json({ error: 'راجع بيانات القطعة ومصادرها' }, { status: 400 });
      }
      const sensitive = d.safetySensitive || /^(brake_|shock_|control_arm|tie_rod|wheel_bearing)/.test(d.category);
      await sql.transaction([
        sql`INSERT INTO carzbot_v2.part_groups
          (id, family_slug, system_slug, category, photo_category, name_en, name_ar, position,
           specs, safety_sensitive, best_tier, source_kind, active, verification_status, source_proof, updated_at)
          VALUES (${id}, ${d.familySlug}, ${sysSlug}, ${d.category}, ${d.category},
            ${d.nameEn}, ${d.nameAr}, ${d.position}, ${d.specs}, ${sensitive}, 'manufacturer_catalog',
            'admin_manual', TRUE, 'verified_primary', ${proof}, now())`,
        sql`INSERT INTO carzbot_v2.part_numbers
          (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, notes)
          VALUES (${id}, ${d.vehicleBrand}, ${d.oemNumber}, ${normalized(d.oemNumber)}, 'oem', 'manufacturer_catalog', 96, 'Manual review'),
                 (${id}, ${d.aftermarketBrand}, ${d.aftermarketMpn}, ${normalized(d.aftermarketMpn)}, 'aftermarket', 'manufacturer_catalog', 94, 'Manual review')`,
        sql`INSERT INTO carzbot_v2.vehicle_fitments
          (part_group_id, brand_en, model_en, years_label, year_from, year_to, engine_spec, shared_number,
           confidence_tier, is_egypt_market, fitment_role, egypt_rank_score, notes)
          VALUES (${id}, ${d.vehicleBrand}, ${d.vehicleModel}, ${d.yearsLabel}, ${first}, ${last}, ${d.engineCode},
            ${d.aftermarketMpn}, 'manufacturer_catalog', TRUE, 'native', 95, 'Manual review')`,
      ]);
      clearV2SearchCaches();
      clearLiveFamilyCache();
      return NextResponse.json({ ok: true, id });
    }

    if (d.action === 'create_alias') {
      await sql`
        INSERT INTO carzbot_v2.vehicle_aliases
          (alias_kind, canonical_key, alias_value, family_slug, source, active, updated_at)
        VALUES (${d.aliasKind}, ${d.canonicalKey.toLowerCase()}, ${d.aliasValue}, ${d.familySlug ?? ''}, ${'admin:' + author}, TRUE, now())
        ON CONFLICT (alias_kind, canonical_key, alias_value) DO UPDATE SET active = TRUE, updated_at = now()
      `;
      clearV2SearchCaches();
      clearLiveFamilyCache();
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'create_diagnostic') {
      const causes = [
        {
          titleAr: d.causeTitleAr,
          titleEn: d.causeCategory.replace(/_/g, ' '),
          whyAr: d.causeWhyAr ?? '',
          whyEn: d.causeWhyAr ?? '',
          category: d.causeCategory,
          searchAr: d.causeTitleAr,
          searchEn: d.causeCategory.replace(/_/g, ' '),
        },
      ];
      await sql`
        INSERT INTO carzbot_v2.diagnostic_rules
          (id, patterns, symptom_ar, symptom_en, summary_ar, summary_en, causes, tip_ar, tip_en, priority, source, active, updated_at)
        VALUES (
          ${d.id}, ARRAY[${d.pattern}]::text[], ${d.symptomAr}, ${d.symptomEn},
          ${d.summaryAr ?? 'القطعة الأكثر احتمالاً لهذا العطل:'}, 'Most likely component:',
          ${JSON.stringify(causes)}::jsonb, ${d.tipAr ?? ''}, '', 50, ${'admin:' + author}, TRUE, now()
        )
        ON CONFLICT (id) DO UPDATE SET
          patterns = EXCLUDED.patterns,
          symptom_ar = EXCLUDED.symptom_ar,
          symptom_en = EXCLUDED.symptom_en,
          causes = EXCLUDED.causes,
          active = TRUE,
          updated_at = now()
      `;
      return NextResponse.json({ ok: true, id: d.id });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch {
    console.error('Admin v2-catalog POST failed');
    return NextResponse.json({ error: 'تعذر حفظ التعديل' }, { status: 500 });
  }
}

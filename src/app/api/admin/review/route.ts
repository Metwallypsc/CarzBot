import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import { boundedJson } from '@/lib/bounded-json';
import { isSameOrigin } from '@/lib/guest-session';
import { getV2Sql } from '@/lib/v2-db';
import { typesenseHealth } from '@/lib/search/typesense-v2';
import { clearV2SearchCaches } from '@/lib/search/v2-search';
import { categoryToSystem, clearLiveFamilyCache } from '@/lib/search/families/live-catalog';
import { canonicalBrand } from '@/lib/search/intent';

export const dynamic = 'force-dynamic';

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('approve_extraction'),
    id: z.number().int().positive(),
    nameAr: z.string().trim().min(2).max(200).optional(),
    partNumber: z.string().trim().max(64).optional(),
    donorBrand: z.string().trim().max(80).optional(),
    donorModel: z.string().trim().max(100).optional(),
  }),
  z.object({
    action: z.literal('reject_extraction'),
    id: z.number().int().positive(),
  }),
  z.object({
    action: z.literal('create_override'),
    partGroupId: z.string().trim().min(2).max(160),
    overrideType: z.enum(['pin_top', 'suppress', 'edit_arabic']),
    nameAr: z.string().trim().max(200).optional(),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('toggle_override'),
    id: z.number().int().positive(),
    active: z.boolean(),
  }),
  z.object({
    action: z.literal('resolve_demand'),
    id: z.number().int().positive(),
    status: z.enum(['open', 'in_progress', 'resolved']),
  }),
]);

async function requireStaff() {
  const session = await auth();
  if (!session?.user || !['admin', 'staff'].includes(session.user.role)) {
    return null;
  }
  return session;
}

export async function GET() {
  const session = await requireStaff();
  if (!session) return new NextResponse(null, { status: 403 });

  const sql = getV2Sql();
  if (!sql) {
    return NextResponse.json({ error: 'V2 database not configured' }, { status: 503 });
  }

  try {
    const [counts, extractions, overrides, demand, ts] = await Promise.all([
      sql`SELECT
        (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles ev JOIN carzbot_v2.families f ON f.slug = ev.family_slug WHERE ev.active = TRUE AND f.active = TRUE) AS vehicles,
        (SELECT count(*)::int FROM carzbot_v2.part_groups pg JOIN carzbot_v2.families f ON f.slug = pg.family_slug WHERE pg.active = TRUE AND f.active = TRUE) AS part_groups,
        (SELECT count(*)::int FROM carzbot_v2.part_groups WHERE active = FALSE) AS quarantined_part_groups,
        (SELECT count(*)::int FROM carzbot_v2.part_numbers pn JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id JOIN carzbot_v2.families f ON f.slug = pg.family_slug WHERE pg.active = TRUE AND f.active = TRUE) AS part_numbers,
        (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id JOIN carzbot_v2.families f ON f.slug = pg.family_slug WHERE pg.active = TRUE AND f.active = TRUE AND vf.is_egypt_market = TRUE) AS fitments,
        (SELECT count(*)::int FROM carzbot_v2.llm_extractions WHERE status = 'pending') AS pending_extractions,
        (SELECT count(*)::int FROM carzbot_v2.demand_backlog WHERE status = 'open') AS open_demand`,
      sql`SELECT id, source_name, source_ref, raw_snippet, extracted_json, model_id,
                 confidence_score, safety_sensitive, status, reviewed_by, reviewed_at, created_at
          FROM carzbot_v2.llm_extractions
          ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC
          LIMIT 50`,
      sql`SELECT o.id, o.part_group_id, o.override_type, o.payload, o.reason, o.author_email, o.active, o.created_at,
                 pg.name_ar, pg.name_en
          FROM carzbot_v2.curated_overrides o
          LEFT JOIN carzbot_v2.part_groups pg ON pg.id = o.part_group_id
          ORDER BY o.created_at DESC
          LIMIT 50`,
      sql`SELECT id, kind, query_or_part, hit_count, last_seen_at::text, status, notes
          FROM carzbot_v2.demand_backlog
          ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, hit_count DESC
          LIMIT 40`,
      typesenseHealth(),
    ]);

    return NextResponse.json(
      {
        stats: counts[0] ?? {},
        typesense: ts,
        extractions,
        overrides,
        demand,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    console.error('Admin review GET failed');
    return NextResponse.json({ error: 'تعذر تحميل بيانات المراجعة' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json')) {
    return new NextResponse(null, { status: 403 });
  }
  const session = await requireStaff();
  if (!session) return new NextResponse(null, { status: 403 });

  const parsed = actionSchema.safeParse(await boundedJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });
  }

  const sql = getV2Sql();
  if (!sql) {
    return NextResponse.json({ error: 'V2 database not configured' }, { status: 503 });
  }

  const reviewer = session.user.email || session.user.name || 'admin';
  const d = parsed.data;

  try {
    if (d.action === 'reject_extraction') {
      await sql`
        UPDATE carzbot_v2.llm_extractions
        SET status = 'rejected', reviewed_by = ${reviewer}, reviewed_at = now()
        WHERE id = ${d.id}
      `;
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'approve_extraction') {
      const rows = await sql`
        SELECT id, source_ref, extracted_json, safety_sensitive
        FROM carzbot_v2.llm_extractions
        WHERE id = ${d.id}
      `;
      const rec = rows[0] as
        | { id: number; source_ref: string; extracted_json: Record<string, unknown>; safety_sensitive: boolean }
        | undefined;
      if (!rec) return NextResponse.json({ error: 'السجل غير موجود' }, { status: 404 });

      const ext = rec.extracted_json ?? {};
      const cat = String(ext.part_category || 'engine_assembly');
      const targetVeh = String(ext.target_vehicle || '').trim();
      const donorBrand = d.donorBrand || String(ext.replacement_brand || '').trim();
      const donorModel = d.donorModel || String(ext.replacement_model || '').trim();
      const partNo = d.partNumber || String(ext.part_number || '').trim();
      const nameAr = d.nameAr || String(ext.summary_ar || `بديل معتمد (${targetVeh || donorBrand || 'مصر'})`).slice(0, 180);
      const pgId = `llm:approved-${rec.id}`;
      const sysSlug = categoryToSystem(cat);

      // Dynamically infer family_slug from target_vehicle (or donor brand) — NEVER hardcode 'vgv'!
      let inferredFamily = 'vgv';
      const firstToken = targetVeh.split(/\s+/)[0] || donorBrand || '';
      const brandGuess = canonicalBrand(firstToken);
      const famMatch = (await sql`
        SELECT slug FROM carzbot_v2.families
        WHERE active = TRUE
          AND (
            lower(${brandGuess}) = ANY(SELECT lower(b) FROM unnest(brands) b)
            OR lower(${targetVeh}) LIKE '%' || lower(slug) || '%'
          )
        ORDER BY display_order ASC
        LIMIT 1
      `) as unknown as Array<{ slug: string }>;
      if (famMatch[0]?.slug) {
        inferredFamily = famMatch[0].slug;
      } else if (targetVeh) {
        const vehMatch = (await sql`
          SELECT family_slug FROM carzbot_v2.egypt_vehicles
          WHERE active = TRUE AND (
            lower(${targetVeh}) LIKE '%' || lower(model_en) || '%'
            OR lower(brand_en || ' ' || model_en) LIKE '%' || lower(${targetVeh}) || '%'
          )
          ORDER BY egypt_popularity DESC
          LIMIT 1
        `) as unknown as Array<{ family_slug: string }>;
        if (vehMatch[0]?.family_slug) inferredFamily = vehMatch[0].family_slug;
      }

      const queued=await sql`
        INSERT INTO carzbot_v2.part_groups
          (id, family_slug, system_slug, category, photo_category, name_en, name_ar,
           specs, warnings, safety_sensitive, best_tier, source_kind,
           active, verification_status, source_proof, updated_at)
        VALUES
          (${pgId}, ${inferredFamily}, ${sysSlug}, ${cat}, ${cat},
           ${`Verified Community Replacement — ${targetVeh || donorBrand || inferredFamily}`}, ${nameAr},
           ${`Human-approved from AI extraction #${rec.id} (${rec.source_ref})`},
           ${rec.safety_sensitive ? 'قطعة أمان: يرجى المطابقة مع الفني قبل التركيب.' : ''},
           ${Boolean(rec.safety_sensitive)}, 'shared_oe_cross_ref', 'llm_approved',
           FALSE, 'pending_review', ${`admin_review:${rec.id}:${reviewer}`}, now())
        ON CONFLICT (id) DO UPDATE SET
          family_slug = EXCLUDED.family_slug,
          system_slug = EXCLUDED.system_slug,
          name_ar = EXCLUDED.name_ar,
          active = FALSE,
          verification_status = 'pending_review',
          source_proof = EXCLUDED.source_proof,
          updated_at = now()
        WHERE NOT part_groups.active AND part_groups.verification_status <> 'verified_primary'
        RETURNING id
      `;
      if (!queued.length) return NextResponse.json({error:'هذا السجل منشور بالفعل.'},{status:409});

      if (partNo) {
        const norm = partNo.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (norm) {
          await sql`
            INSERT INTO carzbot_v2.part_numbers
              (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, notes)
            VALUES (${pgId}, ${donorBrand || 'Verified'}, ${partNo}, ${norm}, 'aftermarket', 'shared_oe_cross_ref', 85, 'Admin approved from AI extraction')
            ON CONFLICT (part_group_id, brand, mpn_norm, kind) DO NOTHING
          `;
        }
      }

      if (donorBrand) {
        await sql`
          INSERT INTO carzbot_v2.vehicle_fitments
            (part_group_id, brand_en, model_en, years_label, region, shared_number,
             confidence_tier, is_egypt_market, fitment_role, egypt_rank_score, notes)
          VALUES (${pgId}, ${donorBrand}, ${donorModel || 'Shared Fitment'}, '2020–2026', 'Japanese_Korean',
                  ${partNo}, 'shared_oe_cross_ref', TRUE, 'donor', 90, 'Admin approved from AI extraction')
          ON CONFLICT (part_group_id, brand_en, model_en, years_label, fitment_role) DO NOTHING
        `;
      }

      await sql`
        UPDATE carzbot_v2.llm_extractions
        SET status = 'approved', reviewed_by = ${reviewer}, reviewed_at = now()
        WHERE id = ${d.id}
      `;
      clearV2SearchCaches();
      clearLiveFamilyCache();
      return NextResponse.json({ ok: true, promotedPartId: pgId, familySlug: inferredFamily, systemSlug: sysSlug });
    }

    if (d.action === 'create_override') {
      const payload = d.overrideType === 'edit_arabic' && d.nameAr ? { name_ar: d.nameAr } : {};
      await sql`
        INSERT INTO carzbot_v2.curated_overrides
          (part_group_id, override_type, payload, reason, author_email, active)
        VALUES (${d.partGroupId}, ${d.overrideType}, ${JSON.stringify(payload)}::jsonb, ${d.reason ?? ''}, ${reviewer}, TRUE)
      `;
      clearV2SearchCaches();
      clearLiveFamilyCache();
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'toggle_override') {
      await sql`
        UPDATE carzbot_v2.curated_overrides
        SET active = ${d.active}
        WHERE id = ${d.id}
      `;
      clearV2SearchCaches();
      clearLiveFamilyCache();
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'resolve_demand') {
      await sql`
        UPDATE carzbot_v2.demand_backlog
        SET status = ${d.status}
        WHERE id = ${d.id}
      `;
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch {
    console.error('Admin review POST failed');
    return NextResponse.json({ error: 'تعذر حفظ التعديل' }, { status: 500 });
  }
}

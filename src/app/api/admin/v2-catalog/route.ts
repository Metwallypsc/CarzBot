import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import { boundedJson } from '@/lib/bounded-json';
import { isSameOrigin } from '@/lib/guest-session';
import { getV2Sql } from '@/lib/v2-db';

export const dynamic = 'force-dynamic';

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
  const page = Math.max(1, Math.min(200, Number(url.searchParams.get('page') || 1) || 1));
  const pageSize = 40;
  const offset = (page - 1) * pageSize;

  try {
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

    // Default: parts
    const like = q ? `%${q}%` : null;
    const famFilter = family !== 'all' ? family : null;
    const srcFilter = source !== 'all' ? source : null;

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
          (SELECT count(*)::int FROM carzbot_v2.part_numbers pn WHERE pn.part_group_id = pg.id) AS numbers_count,
          (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf WHERE vf.part_group_id = pg.id AND vf.is_egypt_market = TRUE) AS fitments_count,
          COALESCE(
            (SELECT array_agg(DISTINCT o.override_type) FROM carzbot_v2.curated_overrides o WHERE o.part_group_id = pg.id AND o.active = TRUE),
            '{}'::text[]
          ) AS active_overrides
        FROM carzbot_v2.part_groups pg
        WHERE (${famFilter}::text IS NULL OR pg.family_slug = ${famFilter})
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
          CASE pg.source_kind WHEN 'master_family' THEN 0 WHEN 'llm_approved' THEN 1 ELSE 2 END,
          pg.updated_at DESC,
          pg.id ASC
        LIMIT ${pageSize} OFFSET ${offset}
      `,
      sql`
        SELECT count(*)::int AS total
        FROM carzbot_v2.part_groups pg
        WHERE (${famFilter}::text IS NULL OR pg.family_slug = ${famFilter})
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
  } catch (err) {
    console.error('Admin v2-catalog GET failed', err instanceof Error ? err.message : 'unknown');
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
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'clear_override') {
      await sql`
        UPDATE carzbot_v2.curated_overrides
        SET active = FALSE
        WHERE part_group_id = ${d.partGroupId} AND override_type = ${d.overrideType}
      `;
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
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('Admin v2-catalog POST failed', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'تعذر حفظ التعديل' }, { status: 500 });
  }
}

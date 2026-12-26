import { boundedJson } from '@/lib/bounded-json';
import { z } from 'zod';
import { auth } from '@/auth';
import { isSameOrigin } from '@/lib/guest-session';
import { sqlClient } from '@/db';
import { resolveV2PartGroupId } from '@/lib/search/offers';

const priceField = z
  .string()
  .trim()
  .regex(/^\d{1,9}(?:\.\d{1,2})?$/)
  .refine((v) => Number(v) > 0);

const phoneField = z
  .string()
  .trim()
  .regex(/^\+?\d{8,15}$/)
  .or(z.literal(''));

const bulkRowSchema = z
  .object({
    identifier: z.string().trim().min(2).max(160),
    price: priceField,
    district: z.string().trim().min(2).max(100).optional(),
    phone: phoneField.optional(),
    stock: z.enum(['available', 'order', 'sold_out']).default('available'),
    days: z.number().int().min(1).max(30).optional(),
  })
  .strict();

const schema = z.union([
  z.object({ withdraw: z.string().uuid() }).strict(),
  z
    .object({
      supplierId: z.number().int().positive().max(2147483647),
      resultId: z.string().trim().min(2).max(256),
      price: priceField,
      district: z.string().trim().min(2).max(100),
      phone: phoneField,
      stock: z.enum(['available', 'order', 'sold_out']),
      sponsored: z.boolean(),
      days: z.number().int().min(1).max(30),
      active: z.boolean(),
    })
    .strict(),
  z
    .object({
      bulk: z
        .object({
          supplierId: z.number().int().positive().max(2147483647),
          defaultDistrict: z.string().trim().min(2).max(100),
          defaultPhone: phoneField.optional(),
          defaultDays: z.number().int().min(1).max(30).default(14),
          active: z.boolean().default(true),
          rows: z.array(bulkRowSchema).min(1).max(200),
        })
        .strict(),
    })
    .strict(),
]);

export async function POST(request: Request) {
  if (!isSameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json')) {
    return new Response(null, { status: 403 });
  }
  const session = await auth();
  if (!session?.user || !['staff', 'admin'].includes(session.user.role)) {
    return new Response(null, { status: 403 });
  }
  const body = schema.safeParse(await boundedJson(request));
  if (!body.success) return Response.json({ ok: false, error: 'invalid_payload' }, { status: 400 });

  const d = body.data;
  try {
    if ('withdraw' in d) {
      await sqlClient`
        UPDATE carzbot_supplier_offers
        SET active = false, updated_at = now()
        WHERE id = ${d.withdraw}::uuid
      `;
      return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if ('bulk' in d) {
      const b = d.bulk;
      let imported = 0;
      const matchedIds: string[] = [];
      const unmatched: string[] = [];

      for (const row of b.rows) {
        const targetId = await resolveV2PartGroupId(row.identifier);
        if (!targetId) {
          unmatched.push(row.identifier);
          continue;
        }
        const district = (row.district || b.defaultDistrict).trim();
        const phone = (row.phone ?? b.defaultPhone ?? '').trim() || null;
        const days = row.days ?? b.defaultDays;
        await sqlClient`
          INSERT INTO carzbot_supplier_offers
            (supplier_id, result_id, price_egp, district, public_phone, stock, sponsored, active, expires_at)
          VALUES
            (${b.supplierId}, ${targetId}, ${row.price}, ${district}, ${phone}, ${row.stock}, false, ${b.active},
             now() + ${days}::int * interval '1 day')
          ON CONFLICT (supplier_id, result_id, district) DO UPDATE SET
            price_egp = excluded.price_egp,
            stock = excluded.stock,
            public_phone = COALESCE(excluded.public_phone, carzbot_supplier_offers.public_phone),
            active = excluded.active,
            expires_at = excluded.expires_at,
            updated_at = now()
        `;
        imported += 1;
        matchedIds.push(targetId);
      }
      return Response.json(
        { ok: true, imported, matchedIds, unmatched },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const resolvedId = await resolveV2PartGroupId(d.resultId);
    if (!resolvedId) {
      return Response.json({ ok: false, error: 'part_not_found' }, { status: 422 });
    }
    await sqlClient`
      INSERT INTO carzbot_supplier_offers
        (supplier_id, result_id, price_egp, district, public_phone, stock, sponsored, active, expires_at)
      VALUES
        (${d.supplierId}, ${resolvedId}, ${d.price}, ${d.district}, ${d.phone || null}, ${d.stock}, ${d.sponsored}, ${d.active},
         now() + ${d.days}::int * interval '1 day')
      ON CONFLICT (supplier_id, result_id, district) DO UPDATE SET
        price_egp = excluded.price_egp,
        stock = excluded.stock,
        public_phone = excluded.public_phone,
        sponsored = excluded.sponsored,
        active = excluded.active,
        expires_at = excluded.expires_at,
        updated_at = now()
    `;
    return Response.json({ ok: true, resultId: resolvedId }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return new Response(null, { status: (e as { code?: string }).code === '23503' ? 422 : 503 });
  }
}

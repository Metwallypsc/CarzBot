import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { boundedJson } from '@/lib/bounded-json';
import { isSameOrigin } from '@/lib/guest-session';
import { reserveRate } from '@/lib/rate-limit';
import { resolveOemCompatibles } from '@/lib/search/oem-compatibles';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  partNumber: z.string().trim().min(4).max(64),
  inventorySkus: z.array(z.string().trim().min(2).max(64)).max(500).optional(),
});

const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request) {
  if (!isSameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'طلب غير صالح' }, { status: 403, headers });
  }

  const parsed = bodySchema.safeParse(await boundedJson(request, 48 * 1024));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'أدخل رقم قطعة صحيح (4 خانات على الأقل مثل 26300-35504 أو 20009413).' },
      { status: 400, headers },
    );
  }

  try {
    if (!(await reserveRate('compatibles:global', 900))) {
      return NextResponse.json({ error: 'حاول مرة أخرى بعد قليل' }, { status: 429, headers });
    }
    const result = await resolveOemCompatibles(parsed.data.partNumber, {
      inventorySkus: parsed.data.inventorySkus,
    });
    return NextResponse.json(result, { headers });
  } catch (e) {
    console.error('OEM compatibles lookup failed', e instanceof Error ? e.name : 'unknown');
    return NextResponse.json({ error: 'تعذر فحص بدائل رقم القطعة مؤقتًا.' }, { status: 503, headers });
  }
}

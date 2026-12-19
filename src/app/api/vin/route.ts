import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { boundedJson } from '@/lib/bounded-json';
import { isSameOrigin } from '@/lib/guest-session';
import { reserveRate } from '@/lib/rate-limit';
import {
  fetchEpcFigureDetail,
  lookupVin,
  normalizeVinInput,
} from '@/lib/search/automotive-dataset';

export const dynamic = 'force-dynamic';

const requestSchema = z.object({
  vin: z.string().trim().min(5).max(40),
  lang: z.enum(['ar', 'en']).optional(),
  includeFluids: z.boolean().optional(),
  includeMaintenance: z.boolean().optional(),
  epcFigure: z
    .object({
      region: z.string().trim().min(1).max(20),
      groupCode: z.string().trim().min(1).max(40),
      figureNumber: z.string().trim().min(1).max(40),
    })
    .optional(),
});

const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request) {
  if (!isSameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'طلب غير صالح' }, { status: 403, headers });
  }

  const parsed = requestSchema.safeParse(await boundedJson(request));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'أدخل رقم شاسيه صحيح (17 حرفًا ورقمًا بدون I أو O أو Q).' },
      { status: 400, headers },
    );
  }

  try {
    if (!(await reserveRate('vin:global', 600))) {
      return NextResponse.json({ error: 'حاول مرة أخرى بعد قليل' }, { status: 429, headers });
    }

    const vin = normalizeVinInput(parsed.data.vin);
    const lang = parsed.data.lang ?? 'ar';

    if (parsed.data.epcFigure) {
      const detail = await fetchEpcFigureDetail({
        region: parsed.data.epcFigure.region,
        groupCode: parsed.data.epcFigure.groupCode,
        figureNumber: parsed.data.epcFigure.figureNumber,
        vin,
        lang,
      });
      if (!detail) {
        return NextResponse.json(
          { error: 'تعذر تحميل مخطط OEM لهذا الرقم حالياً.' },
          { status: 404, headers },
        );
      }
      return NextResponse.json({ figure: detail }, { headers });
    }

    const result = await lookupVin(vin, {
      lang,
      includeFluids: parsed.data.includeFluids ?? true,
      includeMaintenance: parsed.data.includeMaintenance ?? true,
    });
    if (!result) {
      return NextResponse.json(
        { error: 'رقم الشاسيه غير مطابق لمعيار ISO 3779 (17 خانة بدون حروف I أو O أو Q).' },
        { status: 400, headers },
      );
    }

    return NextResponse.json(result, { headers });
  } catch (e) {
    console.error('VIN lookup failed', e instanceof Error ? e.name : 'unknown');
    return NextResponse.json({ error: 'تعذر فحص رقم الشاسيه مؤقتًا.' }, { status: 503, headers });
  }
}

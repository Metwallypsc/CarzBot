import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { boundedJson } from '@/lib/bounded-json';
import { isSameOrigin } from '@/lib/guest-session';
import { bridgeExtractCommunityTip, bridgeRateLimit } from '@/lib/oracle-bridge';
import { cacheDigest, clientIpFromRequest } from '@/lib/privacy';
import { privateScope } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const tipSchema = z.object({
  vehicle: z.string().trim().min(2).max(120),
  partName: z.string().trim().max(120).optional().default(''),
  note: z.string().trim().min(8).max(1000),
  contributorRole: z.enum(['owner', 'mechanic', 'club_admin', 'supplier']).optional().default('owner'),
});

const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request) {
  if (!isSameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'طلب غير صالح' }, { status: 403, headers });
  }

  const parsed = tipSchema.safeParse(await boundedJson(request, 4096));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'من فضلك اكتب اسم العربية وتفاصيل البديل المجرّب (8 أحرف على الأقل).' },
      { status: 400, headers },
    );
  }

  const ip = clientIpFromRequest(request);
  const ipKey = process.env.AUTH_SECRET
    ? privateScope('tip:ip', ip)
    : `tip:ip:${cacheDigest([ip])}`;

  const rl = await bridgeRateLimit(`rl:${ipKey}`, 8, 3600);
  if (rl && !rl.allowed) {
    return NextResponse.json(
      { error: 'تم إرسال عدد كافٍ من المساهمات حالياً. شكراً لك، حاول لاحقاً.' },
      { status: 429, headers },
    );
  }

  const extracted = await bridgeExtractCommunityTip({
    vehicle: parsed.data.vehicle,
    partName: parsed.data.partName,
    note: parsed.data.note,
    contributorRole: parsed.data.contributorRole,
  });

  if (!extracted?.ok) {
    return NextResponse.json(
      { error: 'تعذر إرسال المساهمة مؤقتاً. حاول مرة أخرى بعد قليل.' },
      { status: 503, headers },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      extractionId: extracted.extractionId,
      safetySensitive: extracted.safetySensitive,
      summaryAr: extracted.summaryAr,
    },
    { headers },
  );
}

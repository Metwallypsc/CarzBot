import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { boundedJson } from '@/lib/bounded-json';
import { isSameOrigin } from '@/lib/guest-session';
import { bridgeCacheGet, bridgeCacheSet, bridgeRateLimit } from '@/lib/oracle-bridge';
import { cacheDigest, clientIpFromRequest } from '@/lib/privacy';
import { privateScope, reserveRate } from '@/lib/rate-limit';
import {
  fetchEpcFigureDetail,
  filterDrivetrainFluids,
  lookupVin,
  normalizeVinInput,
} from '@/lib/search/automotive-dataset';
import type { EpcFigureDetail, VinLookupResult } from '@/lib/search/automotive-dataset-types';

export const dynamic = 'force-dynamic';

const VIN_CACHE_TTL_SEC = 30 * 24 * 60 * 60; // 30 days in Oracle Redis
const VIN_IP_LIMIT = 12; // max 12 VIN lookups per 15 min per IP
const VIN_IP_WINDOW_SEC = 15 * 60;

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
    // 1. Per-IP rate limit via Oracle Redis HTTPS bridge (protects paid VIN credits from bots)
    const ip = clientIpFromRequest(request);
    const ipKey = process.env.AUTH_SECRET
      ? privateScope('vin:ip', ip)
      : `vin:ip:${cacheDigest([ip])}`;
    const redisLimit = await bridgeRateLimit(`rl:${ipKey}`, VIN_IP_LIMIT, VIN_IP_WINDOW_SEC);
    if (redisLimit && !redisLimit.allowed) {
      return NextResponse.json(
        { error: 'تم تجاوز الحد المؤقت لفحص رقم الشاسيه. حاول بعد قليل.' },
        { status: 429, headers },
      );
    }
    // Fail-closed Postgres per-IP fallback when Oracle Redis bridge is unavailable
    if (!redisLimit && !(await reserveRate(ipKey, VIN_IP_LIMIT))) {
      return NextResponse.json(
        { error: 'تم تجاوز الحد المؤقت لفحص رقم الشاسيه. حاول بعد قليل.' },
        { status: 429, headers },
      );
    }

    // 2. Global Postgres/local fallback safety cap
    if (!(await reserveRate('vin:global', 600))) {
      return NextResponse.json({ error: 'حاول مرة أخرى بعد قليل' }, { status: 429, headers });
    }

    const vin = normalizeVinInput(parsed.data.vin);
    const lang = parsed.data.lang ?? 'ar';

    if (parsed.data.epcFigure) {
      const epcCacheKey = `epc:v1:${cacheDigest([
        vin,
        lang,
        parsed.data.epcFigure.region,
        parsed.data.epcFigure.groupCode,
        parsed.data.epcFigure.figureNumber,
      ])}`;
      const cachedFigure = await bridgeCacheGet<EpcFigureDetail>(epcCacheKey);
      if (cachedFigure) {
        return NextResponse.json(
          { figure: cachedFigure },
          { headers: { ...headers, 'X-CarzBot-Cache': 'HIT' } },
        );
      }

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
      await bridgeCacheSet(epcCacheKey, detail, VIN_CACHE_TTL_SEC);
      return NextResponse.json(
        { figure: detail },
        { headers: { ...headers, 'X-CarzBot-Cache': 'MISS' } },
      );
    }

    const includeFluids = parsed.data.includeFluids ?? true;
    const includeMaintenance = parsed.data.includeMaintenance ?? true;
    const environment = process.env.VERCEL_ENV === 'production' ? 'prod' : 'preview';
    const vinCacheKey = `vin:v4:${environment}:${cacheDigest([
      vin,
      lang,
      String(includeFluids),
      String(includeMaintenance),
    ])}`;

    const cachedVin = await bridgeCacheGet<VinLookupResult>(vinCacheKey);
    if (cachedVin) {
      const sanitized: VinLookupResult = {
        ...cachedVin,
        fluids: filterDrivetrainFluids(cachedVin.fluids ?? [], cachedVin.vehicle),
      };
      return NextResponse.json(sanitized, {
        headers: { ...headers, 'X-CarzBot-Cache': 'HIT' },
      });
    }

    const result = await lookupVin(vin, {
      lang,
      includeFluids,
      includeMaintenance,
    });
    if (!result) {
      return NextResponse.json(
        { error: 'رقم الشاسيه غير مطابق لمعيار ISO 3779 (17 خانة بدون حروف I أو O أو Q).' },
        { status: 400, headers },
      );
    }

    await bridgeCacheSet(vinCacheKey, result, VIN_CACHE_TTL_SEC);
    return NextResponse.json(result, {
      headers: { ...headers, 'X-CarzBot-Cache': 'MISS' },
    });
  } catch (e) {
    console.error('VIN lookup failed', e instanceof Error ? e.name : 'unknown');
    return NextResponse.json({ error: 'تعذر فحص رقم الشاسيه مؤقتًا.' }, { status: 503, headers });
  }
}

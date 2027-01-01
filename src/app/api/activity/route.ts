import { z } from 'zod';
import { auth } from '@/auth';
import { isSameOrigin } from '@/lib/guest-session';
import { boundedJson } from '@/lib/bounded-json';
import { privateScope, reserveRate } from '@/lib/rate-limit';
import { clientIpFromRequest } from '@/lib/privacy';
import { actions, pages, allowMeasurement } from '@/lib/analytics';
import { recordEvent } from '@/lib/record-event';
import { cookies } from 'next/headers';
import { loadV2ActiveVehicles } from '@/lib/search/v2-search';

const schema = z.strictObject({
  page: z.enum(pages),
  kind: z.enum(['view', 'click', 'feature', 'brand', 'model', 'failure']),
  label: z.enum(actions).optional(),
  brand: z.string().max(64).optional(),
  model: z.string().max(100).optional(),
});
const reply = (status: number) =>
  new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(request: Request) {
  if (!isSameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json'))
    return reply(403);
  const jar = await cookies();
  if (
    !allowMeasurement(
      jar.get('cb_measure')?.value,
      request.headers.get('dnt'),
      request.headers.get('sec-gpc'),
    )
  )
    return reply(204);
  const parsed = schema.safeParse(await boundedJson(request, 768));
  if (!parsed.success) return reply(400);
  const { kind, brand, model } = parsed.data;
  try {
    if (!(await reserveRate(privateScope('activity', clientIpFromRequest(request)), 450))) return reply(429);
    if (kind === 'brand' || kind === 'model') {
      if (
        !brand ||
        (kind === 'model') !== !!model ||
        !(await loadV2ActiveVehicles()).some((v) => v.brand === brand && (!model || v.model === model))
      )
        return reply(400);
    } else if (brand !== undefined || model !== undefined) return reply(400);
    await recordEvent(parsed.data, (await auth())?.user.id);
    return reply(204);
  } catch {
    console.warn('Activity storage unavailable');
    return reply(503);
  }
}

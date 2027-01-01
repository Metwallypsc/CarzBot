import 'server-only';
import { cookies, headers } from 'next/headers';
import { after } from 'next/server';
import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { sqlClient } from '@/db';
import { allowMeasurement, platform, sources } from './analytics';

type Event = {
  kind: 'view' | 'click' | 'feature' | 'brand' | 'model' | 'search' | 'registration' | 'login' | 'failure';
  page: string;
  label?: string | null;
  brand?: string | null;
  model?: string | null;
  id?: string;
};

export async function recordEvent(event: Event, userId?: string | number | null) {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  if (!allowMeasurement(jar.get('cb_measure')?.value, h.get('dnt'), h.get('sec-gpc'))) return;
  const visitor = jar.get('cb_visitor')?.value;
  const visit = jar.get('cb_visit')?.value;
  if (!z.uuid().safeParse(visitor).success || !z.uuid().safeParse(visit).success) return;
  const source = sources.find((s) => s === jar.get('cb_source')?.value) ?? 'direct';
  const ua = h.get('user-agent') ?? '';
  if (/bot\b|spider|crawler/i.test(ua)) return;
  const { browser, device } = platform(ua);
  const code = process.env.VERCEL === '1' ? h.get('x-vercel-ip-country') : null;
  const country = code && /^[A-Z]{2}$/.test(code) ? code : null;
  const area = country === 'EG' ? h.get('x-vercel-ip-country-region') : null;
  const region = area && /^[A-Z0-9]{1,4}$/.test(area) ? area : null;
  const member =
    userId && process.env.AUTH_SECRET
      ? createHmac('sha256', process.env.AUTH_SECRET)
          .update('reporting:' + userId)
          .digest('hex')
      : null;
  await sqlClient`INSERT INTO product_events
    (id,visitor,visit,member,kind,page,label,brand,model,source,country,region,device,browser)
    VALUES (coalesce(${event.id ?? null}::uuid,gen_random_uuid()),${visitor},${visit},${member},${event.kind},
      ${event.page},${event.label ?? null},${event.brand ?? null},${event.model ?? null},${source},${country},${region},${device},${browser})
    ON CONFLICT (id) DO NOTHING`;
  if (event.kind === 'view') await sqlClient`SELECT expire_product_events()`;
}

// Only call from request handlers, never during session revalidation or rendering.
export function reportLater(event: Event, userId?: string | number | null) {
  after(async () => {
    try {
      await recordEvent(event, userId);
    } catch {
      console.warn('Product measurement unavailable', event.kind);
    }
  });
}

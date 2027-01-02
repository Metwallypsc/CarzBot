import 'server-only';
import { headers } from 'next/headers';
import { after } from 'next/server';
import { sqlClient } from '@/db';
import { allowAggregate, platform, type sources } from './analytics';
import { loadV2ActiveVehicles } from './search/v2-search';

type Event = {
  kind: 'view' | 'click' | 'feature' | 'brand' | 'model' | 'search' | 'registration' | 'login' | 'failure';
  page: string;
  label?: string | null;
  brand?: string | null;
  model?: string | null;
  source?: (typeof sources)[number];
};

export async function recordEvent(event: Event) {
  const h = await headers();
  if (!allowAggregate(h.get('dnt'), h.get('sec-gpc'))) return;
  const ua = h.get('user-agent') ?? '';
  if (/bot\b|spider|crawler/i.test(ua)) return;
  const { browser, device } = platform(ua);
  const code = process.env.VERCEL === '1' ? h.get('x-vercel-ip-country') : null;
  const country = code && /^[A-Z]{2}$/.test(code) ? code : '';
  const area = country === 'EG' ? h.get('x-vercel-ip-country-region') : null;
  const region = area && /^[A-Z0-9]{1,4}$/.test(area) ? area : '';
  // Use only directory names, even if a parser supplied an unrecognised token.
  const vehicles = event.brand ? await loadV2ActiveVehicles() : [];
  const brand = vehicles.find(v => v.brand.toLowerCase() === event.brand?.toLowerCase())?.brand ?? '';
  const model = vehicles.find(v => v.brand === brand && v.model.toLowerCase() === event.model?.toLowerCase())?.model ?? '';
  await sqlClient`INSERT INTO public.activity_counts
    (kind,page,label,brand,model,source,country,region,device,browser)
    VALUES (${event.kind},${event.page},${event.label ?? ''},${brand},${model},
      ${event.source ?? 'server'},${country},${region},${device},${browser})
    ON CONFLICT (day,kind,page,label,brand,model,source,country,region,device,browser)
    DO UPDATE SET total=activity_counts.total+1`;
  if (event.kind === 'view') await sqlClient`SELECT expire_product_events(), expire_activity_counts()`;
}

// Only after a committed operation. Replayed searches return before scheduling.
export function reportLater(event: Event) {
  after(async () => {
    try { await recordEvent(event); }
    catch { console.warn('Aggregate counter unavailable', event.kind); }
  });
}

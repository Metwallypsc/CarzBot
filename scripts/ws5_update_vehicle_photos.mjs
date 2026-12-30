#!/usr/bin/env node
import postgres from 'postgres';

const target = process.argv.includes('--prod') ? 'prod' : 'staging';
const dbUrl = target === 'prod' ? process.env.MAIN_DATABASE_URL : process.env.DATABASE_URL;
if (!dbUrl) {
  console.error(`Missing DB URL for ${target}`);
  process.exit(1);
}

const PHOTO_MAP = {
  // Replaced bad photos + generation splits
  'kia-sportage-nq5': '/cars/kia-sportage-nq5.webp',
  'kia-sportage-ql': '/cars/kia-sportage-ql.webp',
  'kia-sportage-sl': '/cars/kia-sportage-sl.webp',
  'skoda-octavia-a7': '/cars/skoda-octavia-a7.webp',
  'skoda-octavia-a8': '/cars/skoda-octavia-a7.webp',
  'skoda-octavia-a5': '/cars/skoda-octavia-a5.webp',
  'peugeot-3008': '/cars/peugeot-3008-p84.webp',
  'hyundai-elantra-cn7': '/cars/hyundai-elantra-cn7.webp',
  'hyundai-elantra-ad': '/cars/hyundai-elantra-ad.webp',
  'hyundai-elantra-md': '/cars/hyundai-elantra-md.webp',
  'hyundai-elantra-hd': '/cars/hyundai-elantra-hd.webp',
  'hyundai-tucson-nx4': '/cars/hyundai-tucson.webp',
  'hyundai-tucson-tl': '/cars/hyundai-tucson-tl.webp',
  'hyundai-accent-rb': '/cars/hyundai-accent-rb.webp',
  'hyundai-accent-hci': '/cars/hyundai-accent-rb.webp',
  'hyundai-verna': '/cars/hyundai-verna.webp',
  'kia-cerato-bd': '/cars/kia-cerato-bd.webp',
  'kia-cerato-yd': '/cars/kia-cerato-yd.webp',
  'kia-cerato-td': '/cars/kia-cerato-yd.webp',
  'toyota-corolla-e210': '/cars/toyota-corolla.webp',
  'toyota-corolla-e170': '/cars/toyota-corolla-e170.webp',
  'toyota-corolla-e140-e150': '/cars/toyota-corolla-e150.webp',
  'toyota-corolla-e120': '/cars/toyota-corolla-e150.webp',
  'nissan-sunny-n17': '/cars/nissan-sunny.webp',
  'nissan-sunny-n16': '/cars/nissan-sunny-n16.webp',
  'nissan-qashqai-j11': '/cars/nissan-qashqai-j11.webp',
  'nissan-qashqai-j10': '/cars/nissan-qashqai-j11.webp',
  'nissan-qashqai-j12': '/cars/nissan-qashqai-j11.webp',
  'nissan-sentra-b17': '/cars/nissan-sentra.webp',
  'mitsubishi-lancer-ex-shark': '/cars/mitsubishi-lancer.webp',
  'mitsubishi-lancer-puma': '/cars/mitsubishi-lancer-puma.webp',
  'mitsubishi-xpander': '/cars/mitsubishi-xpander.webp',
  'chevrolet-lanos': '/cars/chevrolet-lanos.webp',
  'chevrolet-aveo': '/cars/chevrolet-aveo.webp',
  'chevrolet-new-optra': '/cars/chevrolet-new-optra.webp',
  'chevrolet-cruze': '/cars/chevrolet-cruze.webp',
  'mg-5': '/cars/mg-5.webp',
  'mg-zs': '/cars/mg-zs.webp',
  'mg-zs-ev': '/cars/mg-zs.webp',
  'geely-emgrand-7': '/cars/geely-emgrand-7.webp',
  'citroen-c-elysee': '/cars/citroen-c-elysee.webp',
  'renault-logan': '/cars/renault-logan.webp',
  'suzuki-ciaz': '/cars/suzuki-ciaz.webp',
  'suzuki-dzire': '/cars/suzuki-dzire.webp',
  'fiat-punto': '/cars/fiat-punto.webp',
  'honda-civic-8': '/cars/honda-civic-fd.webp',
  'honda-civic-9': '/cars/honda-civic-fd.webp',
  'honda-civic-10': '/cars/honda-civic.webp',
  'honda-civic-11': '/cars/honda-civic.webp',
  'chery-tiggo-7-pro': '/cars/chery-tiggo-7.webp',
};

const sql = postgres(dbUrl, { max: 1 });
try {
  // 1) Normalize any legacy .jpg photo_url to .webp
  const normRes = await sql`
    UPDATE carzbot_v2.egypt_vehicles
    SET photo_url = regexp_replace(photo_url, '\\.jpg$', '.webp'), updated_at = now()
    WHERE photo_url LIKE '/cars/%.jpg'
  `;

  // 2) Apply all 50 exact model/generation photo mappings
  let updated = 0;
  for (const [slug, url] of Object.entries(PHOTO_MAP)) {
    const r = await sql`
      UPDATE carzbot_v2.egypt_vehicles
      SET photo_url = ${url}, updated_at = now()
      WHERE model_slug = ${slug}
    `;
    updated += r.count;
  }

  const [stats] = await sql`
    SELECT
      count(*) FILTER (WHERE active = TRUE)::int AS active_vehicles,
      count(*) FILTER (WHERE active = TRUE AND COALESCE(photo_url, '') <> '')::int AS active_with_photo,
      count(DISTINCT photo_url) FILTER (WHERE active = TRUE AND COALESCE(photo_url, '') <> '')::int AS distinct_photos,
      count(*) FILTER (WHERE photo_url LIKE '%.jpg')::int AS remaining_jpgs
    FROM carzbot_v2.egypt_vehicles
  `;
  console.log(`[${target.toUpperCase()}] normalized=${normRes.count} mapped_updates=${updated} stats=`, JSON.stringify(stats));
} finally {
  await sql.end();
}

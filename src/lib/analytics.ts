export const pages = [
  'home',
  'search',
  'brands',
  'families',
  'parts',
  'cars',
  'register',
  'login',
  'history',
  'account',
  'contribute',
  'ev',
  'privacy',
  'vin',
  'vgv',
  'reset',
  'catalogs',
  'other',
] as const;
export const sources = [
  'direct',
  'google',
  'facebook',
  'instagram',
  'youtube',
  'whatsapp',
  'tiktok',
  'bing',
  'referral',
  'email',
  'paid',
] as const;
export const actions = [
  'button',
  'submit',
  'link',
  'filter',
  'vehicle',
  'language',
  'feedback',
  'offer',
  'suggestion',
  'search',
  'login',
  'registration',
  'vin',
  'contribute',
] as const;
export type Action = (typeof actions)[number];

export function pageName(path: string) {
  const name = path.split(/[/?#]/)[1] || 'home';
  return pages.find((p) => p === name) ?? 'other';
}

export function channel(url: string, referrer: string) {
  const current = new URL(url);
  const tag = current.searchParams.get('utm_source')?.toLowerCase();
  const medium = current.searchParams.get('utm_medium')?.toLowerCase();
  if (medium === 'cpc' || medium === 'paid') return 'paid';
  if (medium === 'email') return 'email';
  if (tag) return sources.find((s) => s === tag) ?? 'referral';
  if (!referrer) return 'direct';
  try {
    const ref = new URL(referrer);
    if (ref.origin === current.origin) return 'direct';
    return (
      sources.find((s) => new RegExp('(^|[.])' + s + '[.](com|com[.]eg|net|be)$').test(ref.hostname)) ??
      'referral'
    );
  } catch {
    return 'direct';
  }
}

export function platform(ua: string) {
  const device = /ipad|tablet|android(?!.*mobile)/i.test(ua)
    ? 'tablet'
    : /mobile|iphone/i.test(ua)
      ? 'mobile'
      : 'desktop';
  const browser = /edg/i.test(ua)
    ? 'Edge'
    : /firefox|fxios/i.test(ua)
      ? 'Firefox'
      : /chrome|crios/i.test(ua)
        ? 'Chrome'
        : /safari/i.test(ua)
          ? 'Safari'
          : 'Other';
  return { device, browser };
}

export function allowMeasurement(consent?: string, dnt?: string | null, gpc?: string | null) {
  return consent === '1' && dnt !== '1' && gpc !== '1';
}

// Keep publisher ownership explicit. Separate domains can belong to the same publisher.
const publishers: Record<string, string> = {
  'kyb-europe.com': 'kyb',
  'kybme.com': 'kyb',
  'cms.kyb.co.th': 'kyb',
  'highfil.com': 'highfil',
  'trialli.ru': 'trialli',
  'by.alta-karter.com': 'alta-karter',
  'azfilter.jp': 'azumi',
  'denso-am.eu': 'denso',
  'assets.denso-am.eu': 'denso',
  'vgvmotor.ru': 'vgv',
  'mann-filter.com': 'mann',
  'bremboparts.com': 'brembo',
  'brembostore.com': 'brembo',
  'partsouq.com': 'partsouq',
  'autodoc.co.uk': 'autodoc',
  'autodoc.parts': 'autodoc',
  'buycarparts.co.uk': 'autodoc',
  'trodo.com': 'trodo',
  'spareto.com': 'spareto',
  'winparts.eu': 'winparts',
};
export const decisions = ['verified', 'pending', 'rejected', 'conflict'] as const;

export function sourceOwner(value: string) {
  if (/^https:\/\/www\.highfil\.com\/Productdetail\.aspx\?ppid=\d{1,8}$/.test(value)) return 'highfil';
  if (!URL.canParse(value) || value.length > 450 || /[\s@?\\]|(?:vin|token|secret|password)/i.test(value))
    return;
  const url = new URL(value);
  if (
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    /^\/(?:parts|catalog|parts\/catalog|catalogue|products)\/?$/i.test(url.pathname) ||
    !/^\/[\w./-]+$/.test(url.pathname) ||
    !/[a-z0-9]/i.test(url.pathname) ||
    (url.hash && !/^#page=\d{1,4}$/.test(url.hash))
  )
    return;
  const host = url.hostname.replace(/^www\./, '');
  return Object.hasOwn(publishers, host) ? publishers[host] : undefined;
}
// Pages on different domains from the same company are one publisher.
export function independentPublishers(refs: string[]) {
  return new Set(refs.map(sourceOwner).filter(Boolean)).size >= 2;
}
export function validReview(decision: string, reason: string, refs: string[], checked: boolean) {
  const owners = refs.map(sourceOwner);
  return (
    decisions.some((d) => d === decision) &&
    reason.trim().length >= 10 &&
    reason.length <= 600 &&
    !/[@]|https?:|(?:\d[ .-]*){11}/i.test(reason) &&
    refs.length <= 2 &&
    owners.every(Boolean) &&
    (decision !== 'verified' || (checked && independentPublishers(refs)))
  );
}

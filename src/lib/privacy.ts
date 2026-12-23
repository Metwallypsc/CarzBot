import 'server-only';
import { createHash } from 'node:crypto';

// Matches 17-character ISO 3779 VIN tokens (alphanumeric excluding I, O, Q) containing both letters and digits.
const VIN_TOKEN_RE = /\b([A-HJ-NPR-Z0-9]{17})\b/gi;

export function redactVinPii(text: string): string {
  return text.replace(VIN_TOKEN_RE, (match) => {
    const upper = match.toUpperCase();
    if (!/[A-Z]/.test(upper) || !/[0-9]/.test(upper)) return match;
    return `${upper.slice(0, 3)}**********${upper.slice(13)}`;
  });
}

export function clientIpFromRequest(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function cacheDigest(parts: string[]): string {
  return createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 32);
}

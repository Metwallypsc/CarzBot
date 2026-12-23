import 'server-only';

/**
 * Thin HTTPS client for the CarzBot Oracle VPS Redis Bridge (`/internal/*`).
 * Gives Vercel serverless functions sub-50ms distributed rate limiting & 30-day VIN caching
 * without raw TCP connection pool leaks. Gracefully returns null if not configured or unreachable.
 */
const BRIDGE_TIMEOUT_MS = 1_800;

function bridgeConfig(): { baseUrl: string; apiKey: string } | null {
  const baseUrl = process.env.CARZBOT_BRIDGE_URL?.trim().replace(/\/+$/, '');
  const apiKey = process.env.CARZBOT_INTERNAL_API_KEY?.trim();
  if (!baseUrl || !apiKey) return null;
  return { baseUrl, apiKey };
}

export async function bridgeCacheGet<T>(key: string): Promise<T | null> {
  const cfg = bridgeConfig();
  if (!cfg) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BRIDGE_TIMEOUT_MS);
  try {
    const res = await fetch(`${cfg.baseUrl}/kv?key=${encodeURIComponent(key)}`, {
      method: 'GET',
      headers: { 'X-CarzBot-Key': cfg.apiKey, Accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { hit?: boolean; value?: T };
    return data.hit && data.value !== undefined ? data.value : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function bridgeCacheSet(key: string, value: unknown, ttlSec = 2_592_000): Promise<boolean> {
  const cfg = bridgeConfig();
  if (!cfg) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BRIDGE_TIMEOUT_MS);
  try {
    const res = await fetch(`${cfg.baseUrl}/kv`, {
      method: 'POST',
      headers: {
        'X-CarzBot-Key': cfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ key, value, ex: ttlSec }),
      signal: controller.signal,
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function bridgeRateLimit(
  key: string,
  limit: number,
  windowSec = 900,
): Promise<{ allowed: boolean; remaining: number; resetSec: number } | null> {
  const cfg = bridgeConfig();
  if (!cfg) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BRIDGE_TIMEOUT_MS);
  try {
    const res = await fetch(`${cfg.baseUrl}/ratelimit`, {
      method: 'POST',
      headers: {
        'X-CarzBot-Key': cfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ key, limit, window_sec: windowSec }),
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { allowed?: boolean; remaining?: number; reset_sec?: number };
    return {
      allowed: Boolean(data.allowed),
      remaining: Number(data.remaining ?? 0),
      resetSec: Number(data.reset_sec ?? windowSec),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

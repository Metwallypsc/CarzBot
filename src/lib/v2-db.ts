import 'server-only';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

export type V2SqlClient = NeonQueryFunction<false, false>;

let cachedClient: V2SqlClient | null | undefined;

/**
 * Isolated Neon HTTP SQL client for CarzBot 2.0 (`carzbot_v2` schema).
 * Uses `V2_DATABASE_URL` when configured (e.g. pointing to persistent `carzbot-staging`
 * so legacy production tables remain untouched), falling back to `DATABASE_URL`.
 */
export function getV2Sql(): V2SqlClient | null {
  if (cachedClient !== undefined) return cachedClient;
  const url = (process.env.V2_DATABASE_URL || process.env.DATABASE_URL || '').trim();
  if (!url || !/^postgres(?:ql)?:\/\//i.test(url)) {
    cachedClient = null;
    return null;
  }
  cachedClient = neon(url);
  return cachedClient;
}

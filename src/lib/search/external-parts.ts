import { norm, type Intent } from './intent';
import { automotiveDatasetProvider } from './automotive-dataset';

export type ExternalPartCandidate = {
  recordId: string;
  name: string;
  category: string;
  manufacturer: string | null;
  identifier: string | null;
  sourceUrl: string;
};

export type ExternalEvidence = {
  key: string;
  name: string;
  category: string;
  manufacturer: string | null;
  identifier: string | null;
  provenance: { providerId: string; recordId: string; sourceUrl: string; retrievedAt: string }[];
};

export type ExternalPartsProvider = {
  id: string;
  search(query: string, intent: Intent, signal: AbortSignal): Promise<ExternalPartCandidate[]>;
};

export const externalPartsProviders: ExternalPartsProvider[] = [automotiveDatasetProvider];

const cache = new Map<string, { expiresAt: number; retrievedAt: string; candidates: ExternalPartCandidate[] }>();
const lastRequest = new Map<string, number>();
const cacheTtlMs = 5 * 60_000;
const minimumIntervalMs = 3_000;
const timeoutMs = 2_500;

function isCandidate(value: unknown): value is ExternalPartCandidate {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.recordId === 'string' && typeof candidate.name === 'string' &&
    typeof candidate.category === 'string' &&
    (candidate.manufacturer === null || typeof candidate.manufacturer === 'string') &&
    (candidate.identifier === null || typeof candidate.identifier === 'string') &&
    typeof candidate.sourceUrl === 'string' && candidate.sourceUrl.startsWith('https://');
}

function candidateKey(candidate: ExternalPartCandidate, providerId: string) {
  const identifier = norm(candidate.identifier ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();
  return identifier ? `${candidate.category}:${identifier}` : `${providerId}:${candidate.recordId}`;
}

export async function searchExternalParts(
  query: string,
  intent: Intent,
  providers: readonly ExternalPartsProvider[] = externalPartsProviders,
): Promise<ExternalEvidence[]> {
  if (!providers.length) return [];
  const normalizedQuery = norm(query);
  const now = Date.now();
  const results = await Promise.all(providers.map(async provider => {
    const cacheKey = `${provider.id}:${normalizedQuery}`;
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > now) return cached.candidates.map(candidate => ({ provider, candidate, retrievedAt: cached.retrievedAt }));
    if (now - (lastRequest.get(provider.id) ?? 0) < minimumIntervalMs) return [];

    lastRequest.set(provider.id, now);
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('provider_timeout'));
        }, timeoutMs);
      });
      const candidates = await Promise.race([provider.search(query, intent, controller.signal), timeout]);
      if (!Array.isArray(candidates)) throw new TypeError('Provider returned an invalid response');
      const valid = candidates.filter(isCandidate);
      if (valid.length !== candidates.length) console.warn('External parts provider returned invalid records', { providerId: provider.id });
      const retrievedAt = new Date().toISOString();
      cache.set(cacheKey, { candidates: valid, expiresAt: Date.now() + cacheTtlMs, retrievedAt });
      return valid.map(candidate => ({ provider, candidate, retrievedAt }));
    } catch (error) {
      console.warn('External parts provider lookup failed', { providerId: provider.id, error: error instanceof Error ? error.name : 'unknown' });
      return [];
    } finally {
      if (timer) clearTimeout(timer);
    }
  }));

  const deduplicated = new Map<string, ExternalEvidence>();
  for (const result of results.flat()) {
    const { provider, candidate, retrievedAt } = result;
    const key = candidateKey(candidate, provider.id);
    const provenance = {
      providerId: provider.id,
      recordId: candidate.recordId,
      sourceUrl: candidate.sourceUrl,
      retrievedAt,
    };
    const existing = deduplicated.get(key);
    if (existing) {
      if (!existing.provenance.some(item => item.providerId === provenance.providerId && item.recordId === provenance.recordId)) existing.provenance.push(provenance);
    } else {
      deduplicated.set(key, {
        key,
        name: candidate.name,
        category: candidate.category,
        manufacturer: candidate.manufacturer,
        identifier: candidate.identifier,
        provenance: [provenance],
      });
    }
  }
  return [...deduplicated.values()];
}

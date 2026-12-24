import 'server-only';
import type { DiagnosticAdvice } from '@/lib/search/diagnostics';

/**
 * Thin HTTPS client for the CarzBot Oracle VPS Bridge (`/internal/*`).
 * Gives Vercel serverless functions authenticated HTTPS access to:
 *  - Oracle Redis 7 KV Cache & Per-IP Rate Limiter
 *  - Stage 4 AWS Bedrock Egyptian Slang & Symptom Fallback (24h cached in Redis)
 *  - Compliant Mechanic/Owner Tip Extractor (PII-scrubbed -> Bedrock -> Neon llm_extractions)
 */
const BRIDGE_TIMEOUT_MS = 1_800;
const BEDROCK_TIMEOUT_MS = 5_500;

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

export type BedrockSlangUnderstanding = {
  brand: string | null;
  model: string | null;
  year: number | null;
  advice: DiagnosticAdvice;
  cached: boolean;
};

/**
 * Stage 4 Online AWS Bedrock Fallback (24h cached in Oracle Redis).
 * Translates messy Egyptian colloquial symptoms into structured diagnostic causes without ever inventing part numbers.
 */
export async function bridgeUnderstandSlang(query: string): Promise<BedrockSlangUnderstanding | null> {
  const cfg = bridgeConfig();
  if (!cfg || query.trim().length < 8) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BEDROCK_TIMEOUT_MS);
  try {
    const res = await fetch(`${cfg.baseUrl}/understand`, {
      method: 'POST',
      headers: {
        'X-CarzBot-Key': cfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: query.trim().slice(0, 280) }),
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      cached?: boolean;
      result?: {
        is_automotive?: boolean;
        brand?: string | null;
        model?: string | null;
        year?: number | null;
        symptomAr?: string;
        symptomEn?: string;
        summaryAr?: string;
        summaryEn?: string;
        tipAr?: string;
        tipEn?: string;
        causes?: DiagnosticAdvice['causes'];
      };
    };
    const r = data.result;
    if (!r?.is_automotive || !Array.isArray(r.causes) || !r.causes.length) return null;
    return {
      brand: typeof r.brand === 'string' && r.brand.trim() ? r.brand.trim() : null,
      model: typeof r.model === 'string' && r.model.trim() ? r.model.trim() : null,
      year: typeof r.year === 'number' && r.year >= 1995 && r.year <= 2028 ? r.year : null,
      cached: Boolean(data.cached),
      advice: {
        id: 'bedrock-ai-diagnostic',
        symptomAr: r.symptomAr || 'تشخيص ذكي للعطل المحتمل',
        symptomEn: r.symptomEn || 'Smart symptom analysis',
        summaryAr: r.summaryAr || 'دي أكتر القطع المحتملة حسب وصفك — اختار أي قطعة عشان تشوف بدائلها المعتمدة:',
        summaryEn: r.summaryEn || 'Most likely parts based on your description:',
        tipAr: r.tipAr || 'تأكد دايماً من فحص العربية عند فني متخصص قبل شراء أو تركيب قطع الأمان والعفشة.',
        tipEn: r.tipEn || 'Always confirm with a mechanic before purchasing or installing safety/suspension parts.',
        causes: r.causes,
      },
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function bridgeExtractCommunityTip(input: {
  vehicle: string;
  partName: string;
  note: string;
  contributorRole: string;
}): Promise<{ ok: boolean; extractionId?: number; safetySensitive?: boolean; summaryAr?: string } | null> {
  const cfg = bridgeConfig();
  if (!cfg) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BEDROCK_TIMEOUT_MS);
  try {
    const res = await fetch(`${cfg.baseUrl}/extract-tip`, {
      method: 'POST',
      headers: {
        'X-CarzBot-Key': cfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        vehicle: input.vehicle,
        part_name: input.partName,
        note: input.note,
        contributor_role: input.contributorRole,
      }),
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      extraction_id?: number;
      safety_sensitive?: boolean;
      summary_ar?: string;
    };
    return {
      ok: Boolean(data.ok),
      extractionId: data.extraction_id,
      safetySensitive: Boolean(data.safety_sensitive),
      summaryAr: data.summary_ar,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function bridgeTriggerTypesenseSync(): Promise<{
  ok: boolean;
  status?: string;
  flowRunId?: string;
  flowRunName?: string;
  message?: string;
} | null> {
  const cfg = bridgeConfig();
  if (!cfg) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(`${cfg.baseUrl}/sync-typesense`, {
      method: 'POST',
      headers: {
        'X-CarzBot-Key': cfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: '{}',
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      status?: string;
      flow_run_id?: string;
      flow_run_name?: string;
      message?: string;
    };
    return {
      ok: Boolean(data.ok),
      status: data.status,
      flowRunId: data.flow_run_id,
      flowRunName: data.flow_run_name,
      message: data.message,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export type OracleAgentName =
  | 'nightly-egypt-sync'
  | 'daily-flywheel-and-backup'
  | 'inbox-ai-extractor'
  | 'weekly-public-harvester'
  | 'egypt-web-harvester'
  | 'ai-enrichment-agent';

export async function bridgeTriggerAgent(agent: OracleAgentName): Promise<{
  ok: boolean;
  status?: string;
  agent?: string;
  flowRunId?: string;
  flowRunName?: string;
} | null> {
  const cfg = bridgeConfig();
  if (!cfg) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(`${cfg.baseUrl}/trigger-agent`, {
      method: 'POST',
      headers: {
        'X-CarzBot-Key': cfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ agent }),
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      status?: string;
      agent?: string;
      flow_run_id?: string;
      flow_run_name?: string;
    };
    return {
      ok: Boolean(data.ok),
      status: data.status,
      agent: data.agent,
      flowRunId: data.flow_run_id,
      flowRunName: data.flow_run_name,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function bridgeUploadToInbox(input: {
  filename: string;
  content: string;
  triggerNow?: boolean;
}): Promise<{ ok: boolean; s3Key?: string; flowRunId?: string | null } | null> {
  const cfg = bridgeConfig();
  if (!cfg) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(`${cfg.baseUrl}/inbox-upload`, {
      method: 'POST',
      headers: {
        'X-CarzBot-Key': cfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        filename: input.filename,
        content: input.content,
        trigger_now: input.triggerNow ?? true,
      }),
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      s3_key?: string;
      flow_run_id?: string | null;
    };
    return {
      ok: Boolean(data.ok),
      s3Key: data.s3_key,
      flowRunId: data.flow_run_id ?? null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

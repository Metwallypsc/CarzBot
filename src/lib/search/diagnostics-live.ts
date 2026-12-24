import 'server-only';
import { getV2Sql } from '@/lib/v2-db';
import { normalizeArabic } from './normalize';
import { diagnoseSymptom, type DiagnosticAdvice, type DiagnosticCause } from './diagnostics';

type CompiledRule = {
  patterns: RegExp[];
  advice: DiagnosticAdvice;
};

let dynamicRulesCache: { expiresAt: number; rules: CompiledRule[] } | null = null;
const DYNAMIC_RULES_TTL_MS = 60_000;

async function loadDynamicDiagnosticRules(): Promise<CompiledRule[]> {
  if (dynamicRulesCache && dynamicRulesCache.expiresAt > Date.now()) {
    return dynamicRulesCache.rules;
  }
  const sql = getV2Sql();
  if (!sql) return [];
  try {
    const rows = (await sql`
      SELECT id, patterns, symptom_ar, symptom_en, summary_ar, summary_en, causes, tip_ar, tip_en
      FROM carzbot_v2.diagnostic_rules
      WHERE active = TRUE
      ORDER BY priority ASC, id ASC
      LIMIT 100
    `) as unknown as Array<{
      id: string;
      patterns: string[];
      symptom_ar: string;
      symptom_en: string;
      summary_ar: string;
      summary_en: string;
      causes: DiagnosticCause[];
      tip_ar: string;
      tip_en: string;
    }>;

    const compiled: CompiledRule[] = [];
    for (const r of rows) {
      const rxs: RegExp[] = [];
      for (const pat of r.patterns ?? []) {
        if (!pat || pat.length > 260) continue;
        try {
          rxs.push(new RegExp(pat, 'iu'));
        } catch {
          // ignore malformed admin regex safely
        }
      }
      if (!rxs.length) continue;
      compiled.push({
        patterns: rxs,
        advice: {
          id: r.id,
          symptomAr: r.symptom_ar,
          symptomEn: r.symptom_en,
          summaryAr: r.summary_ar,
          summaryEn: r.summary_en,
          causes: Array.isArray(r.causes) ? r.causes : [],
          tipAr: r.tip_ar,
          tipEn: r.tip_en,
        },
      });
    }
    dynamicRulesCache = { expiresAt: Date.now() + DYNAMIC_RULES_TTL_MS, rules: compiled };
    return compiled;
  } catch {
    return [];
  }
}

/**
 * Dynamic-first Egyptian symptom diagnostician backed by Neon `carzbot_v2.diagnostic_rules`
 * (60s TTL cache, graceful fallback to static rules if DB is unavailable).
 */
export async function diagnoseSymptomDynamic(raw: string): Promise<DiagnosticAdvice | null> {
  const cleaned = normalizeArabic(raw).trim();
  if (!cleaned || cleaned.length < 3) return null;
  const dynamicRules = await loadDynamicDiagnosticRules();
  for (const rule of dynamicRules) {
    if (rule.patterns.some(rx => rx.test(cleaned))) {
      return rule.advice;
    }
  }
  return diagnoseSymptom(raw);
}

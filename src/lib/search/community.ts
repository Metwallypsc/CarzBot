import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { Intent } from "./intent";
import { previewEnabled } from "./local-preview";

/**
 * Private community-knowledge layer (internal research only).
 * - Never treated as confirmed compatibility, never merged into catalog hits.
 * - Raw chat text is not stored here: only hand-curated technical paraphrases.
 * - For safety-sensitive categories the candidate vehicles are withheld so nothing reads as an installation tip.
 */
const schema = z.object({
  publication_status: z.literal("internal_only"), review_status: z.literal("unverified"),
  vehicle_brand: z.literal("VGV"), vehicle_model: z.null(), engine_code: z.null(), vehicle_year: z.null(),
  category: z.string(), evidence_type: z.string(), safety_sensitive: z.boolean(),
  candidate_brand: z.string(), candidate_model_label: z.string()
});
type Claim = z.infer<typeof schema>;
function privateClaims() {
  if (process.env.NODE_ENV !== "development") return [];
  const file = join(process.cwd(), "data_engine", "community", "community_claims.json");
  if (!existsSync(file)) return [];
  const parsed = z.array(schema).safeParse(JSON.parse(readFileSync(file, "utf8")));
  return parsed.success ? parsed.data : [];
}

export type CommunityGroup = {
  id: string;
  category: string;
  label: string;
  reportCount: number;
  evidence: { type: string; label: string; count: number }[];
  hasConflict: boolean;
  safetySensitive: boolean;
  vehicleScope: string;
  candidates: { brand: string; model: string; types: string[] }[];
};

const INTENT_CATEGORY: Record<string, string> = {
  front_brake_pad: "brake_pad", rear_brake_pad: "brake_pad", engine_air_filter: "air_filter",
  thermostat: "thermostat", ignition_coil: "ignition_coil", head_gasket: "head_gasket", piston_ring: "piston_ring",
  cabin_filter: "cabin_filter", oil_filter: "oil_filter", fuel_filter: "fuel_filter", spark_plug: "spark_plug", shock_absorber: "shock_absorber",
};
const LABEL: Record<string, string> = {
  front_brake_pad: "تيل فرامل أمامي", rear_brake_pad: "تيل فرامل خلفي", engine_air_filter: "فلتر هواء المحرك", thermostat: "ثرموستات",
  ignition_coil: "بوبينة", head_gasket: "جوان وش", piston_ring: "شنابر", cabin_filter: "فلتر تكييف", oil_filter: "فلتر زيت",
  fuel_filter: "فلتر بنزين", spark_plug: "بوجيهات", shock_absorber: "مساعدين",
};
const EVIDENCE: Record<string, string> = {
  suggested: "مقترح من عضو", reported_install: "عضو ذكر إنه ركّبها", reported_problem: "مشكلة مُبلَّغ عنها", reported_mismatch: "عدم تطابق مُبلَّغ عنه",
  disputed: "محل خلاف", question: "سؤال بدون إجابة", measurement_only: "قياسات فقط", conditional_height_change: "بشرط تغيير الارتفاع",
};
const CONFLICT = new Set(["reported_problem", "reported_mismatch", "disputed", "conditional_height_change"]);

export const communityEnabled = () => previewEnabled();

export function communityGroups(intent: Intent): CommunityGroup[] {
  // The source group is a VGV owners community: claims are only offered for VGV searches and never as another brand's fitment.
  const { category: intentCategory, brand } = intent;
  // This handoff has no model, date, engine or part-number evidence.
  if (intent.compareWith || intent.powerKw != null || intent.generation || intent.side || intent.positions?.some(p=>p!=="front"&&p!=="rear")) return [];
  if (intent.hasUnknownTerms || intent.model || intent.year || intent.engineCode || intent.engineHint || intent.exactNumber || intent.mode !== 'part') return [];
  if (!communityEnabled() || !intentCategory || brand !== "VGV") return [];
  const byCategory = new Map<string, Claim[]>();
  for (const c of privateClaims()) {
    if (INTENT_CATEGORY[c.category] !== intentCategory || c.publication_status !== "internal_only") continue;
    if (intent.positions?.some(p=>c.category!==p+"_brake_pad")) continue;
    byCategory.set(c.category, [...(byCategory.get(c.category) ?? []), c]);
  }
  return [...byCategory.entries()].map(([category, list]) => {
    const safety = ["front_brake_pad","rear_brake_pad","fuel_filter","shock_absorber"].includes(category) || list.some(c => c.safety_sensitive);
    const counts = new Map<string, number>();
    for (const c of list) counts.set(c.evidence_type, (counts.get(c.evidence_type) ?? 0) + 1);
    const candidates = new Map<string, { brand: string; model: string; types: Set<string> }>();
    if (!safety) for (const c of list) {
      const key = `${c.candidate_brand}|${c.candidate_model_label}`;
      const entry = candidates.get(key) ?? { brand: c.candidate_brand, model: c.candidate_model_label, types: new Set<string>() };
      entry.types.add(c.evidence_type);
      candidates.set(key, entry);
    }
    return {
      id: `community:${category}`,
      category,
      label: LABEL[category] ?? category,
      reportCount: list.length,
      evidence: [...counts.entries()].map(([type, count]) => ({ type, label: EVIDENCE[type] ?? type, count })),
      hasConflict: list.some(c => CONFLICT.has(c.evidence_type)),
      safetySensitive: safety,
      vehicleScope: "عربيات VGV — الموديل وسنة الصنع والمحرك غير محددة في التقارير",
      candidates: [...candidates.values()].map(c => ({ brand: c.brand, model: c.model, types: [...c.types].map(t => EVIDENCE[t] ?? t) })),
    };
  });
}

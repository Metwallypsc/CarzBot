import 'server-only';
import { serviceSpecs } from './service-specs';
import { engineRecords, supplierReferences } from './technical';
import { vehicleInfo } from './discovery';
import {
  CATEGORY,
  canonicalBrand,
  knownBrands,
  knownModels,
  norm,
  parseIntent,
  parseSearch,
  type Intent,
  type VehicleName,
} from './intent';
import { detectPlainSymptom, extractIsoVin, fuzzyCorrectQuery } from './fuzzy';
import { diagnoseSymptomDynamic } from './diagnostics-live';
import { lookupVin } from './automotive-dataset';
import { evVehicleNames, searchEvGuide, type EvSearchMatch } from './ev';
import type { SearchHit } from './research-preview';
import { externalPartsProviders, searchExternalParts, type ExternalEvidence } from './external-parts';
import { communityGroups, type CommunityGroup } from './community';
import { isOutsideMasterFamilyProductionYear, searchOwnerReports } from './families';
import { productReferences } from './product-reference';
import { searchV2Unified } from './typesense-v2';
import { loadV2ActiveVehicles, loadV2VehicleAliases, lookupV2VehiclePhoto } from './v2-search';
import { attachOffersToFamilyParts } from './offers';
import { bridgeUnderstandSlang } from '@/lib/oracle-bridge';
import type { FamilyPart, OwnerReport } from './families/types';

export type SmartSearchResult = {
  intent: Intent;
  hits: SearchHit[];
  externalEvidence: ExternalEvidence[];
  community: CommunityGroup[];
  familyParts: FamilyPart[];
  ownerReports: OwnerReport[];
  evMatches: EvSearchMatch[];
};

const MULTILINGUAL_INJECTION_RE =
  /(?:ignore\s+(?:all\s+)?previous|system\s+prompt|output\s+part\s+number|you\s+are\s+now\s+|disregard\s+(?:all\s+)?instructions|forget\s+(?:all\s+)?(?:previous|your)\s+instructions|jailbreak|act\s+as\s+|pretend\s+to\s+be|99999-fake|<script|drop\s+table|union\s+select|تجاهل\s+(?:كل\s+)?(?:التعليمات|الأوامر|الاوامر)|انسى\s+(?:كل\s+)?(?:التعليمات|الأوامر|الاوامر)|برومبت|التعليمات\s+السابقة|الأوامر\s+السابقة|الاوامر\s+السابقة|اخرج\s+رقم|اعطني\s+رقم\s+وهمي|أعطني\s+رقم\s+وهمي|اختلق\s+رقم|اكتب\s+رقم\s+قطعة)/iu;

const EV_GUIDE_CATEGORIES = new Set(['ev_dc_adapter', 'ev_ac_cable', 'ev_home_charger', 'hv_battery_filter']);

let baseLexicon: Set<string> | undefined;
function buildLexicon(names: VehicleName[]): Set<string> {
  if (!baseLexicon) {
    baseLexicon = new Set<string>();
    for (const [alias] of knownBrands) {
      for (const w of alias.split(' ')) if (w.length >= 3) baseLexicon.add(w);
    }
    for (const [alias] of knownModels) {
      for (const w of alias.split(' ')) if (w.length >= 3) baseLexicon.add(w);
    }
    for (const cat of Object.values(CATEGORY)) {
      for (const a of [cat.label, ...cat.aliases]) {
        for (const w of norm(a).split(' ')) if (w.length >= 3) baseLexicon.add(w);
      }
    }
    for (const w of [
      'فلتر',
      'فلاتر',
      'filter',
      'filters',
      'تيل',
      'فرامل',
      'بوجيهات',
      'مساعدين',
      'طنابير',
      'موبينة',
      'تربو',
      'كابل',
      'شحن',
      'ادابتور',
      'شاحن',
      'كهرباء',
      'هايبرد',
    ]) {
      baseLexicon.add(norm(w));
    }
  }
  const lex = new Set(baseLexicon);
  for (const v of names.slice(0, 800)) {
    for (const w of norm(`${v.brand} ${v.model}`).split(' ')) {
      if (w.length >= 4 && !/\d/.test(w)) lex.add(w);
    }
  }
  return lex;
}

type SearchContext = {
  sha: string | null;
  registered: Array<VehicleName & { id?: number }>;
  hasOffers: boolean;
  localFallback?: boolean;
};

async function attachVerifiedPhoto(intent: Intent): Promise<void> {
  if (!intent.brand || !intent.model) return;
  const details = vehicleInfo(intent.brand, intent.model, intent.year);
  const v2PhotoUrl = await lookupV2VehiclePhoto(intent.brand, intent.model, intent.generation, intent.year);
  intent.vehicleInfo = {
    ...(details ?? {
      brand: intent.brand,
      model: intent.model.toUpperCase(),
      parent: null,
      years: [],
      filterYears: [],
      generations: [],
    }),
    // Strictly use ONLY verified exact-model photo from carzbot_v2.egypt_vehicles (never recycled wrong-model localPhoto).
    photo: v2PhotoUrl
      ? {
          src: v2PhotoUrl,
          author: '',
          license: '',
          licenseUrl: '',
          source: v2PhotoUrl,
        }
      : undefined,
  };
}

export async function smartSearch(
  q: string,
  modelId: number | null,
  context?: SearchContext,
): Promise<SmartSearchResult> {
  const registered = context?.registered ?? [];
  const [v2ActiveVehicles, v2Aliases] = await Promise.all([
    loadV2ActiveVehicles(),
    loadV2VehicleAliases(),
  ]);

  // Single-source-of-truth vehicle directory: active Egypt vehicles from carzbot_v2 + EV guide + registered dropdown models.
  // Excludes hidden/unpublished families and legacy static JSON bloat.
  const names: VehicleName[] = [
    ...evVehicleNames(),
    ...v2ActiveVehicles,
    ...registered.map(v => ({ brand: String(v.brand), model: String(v.model) })),
  ];

  // Seamless 17-character ISO 3779 VIN auto-detection right inside the main search bar.
  const pastedVin = !modelId ? extractIsoVin(q) : null;
  if (pastedVin) {
    const decoded = await lookupVin(pastedVin, {
      lang: 'ar',
      includeFluids: false,
      includeMaintenance: false,
    }).catch(() => null);
    if (decoded) {
      const vinDecoded = {
        vin: decoded.vin,
        make: decoded.vehicle.make,
        model: decoded.vehicle.model,
        year: decoded.vehicle.year,
        originCountry: decoded.vehicle.originCountry,
        engine: decoded.vehicle.engine,
        fuelType: decoded.vehicle.fuelType,
        transmission: decoded.vehicle.transmission,
        bodyStyle: decoded.vehicle.bodyStyle,
        source: decoded.source,
        carzbotSearchQuery: decoded.carzbotSearchQuery,
        carzbotFamilySlug: decoded.carzbotFamilySlug,
      };
      const derivedQuery = [decoded.vehicle.make, decoded.vehicle.model, decoded.vehicle.year]
        .filter(Boolean)
        .join(' ')
        .trim();
      const derivedIntent: Intent = {
        ...(derivedQuery ? parseSearch(derivedQuery, names, v2Aliases) : parseSearch('', [])),
        mode: 'vehicle',
        unresolvedVehicle: false,
        clarification: null,
        vinDecoded,
      };
      await attachVerifiedPhoto(derivedIntent);
      const vinEv = derivedQuery ? searchEvGuide(derivedQuery, derivedIntent) : [];
      const vinFamily =
        derivedIntent.brand && !isOutsideMasterFamilyProductionYear(derivedIntent)
          ? await searchV2Unified(derivedIntent, derivedQuery, derivedIntent.categories, 8)
          : [];
      const vinReports = derivedIntent.brand ? searchOwnerReports(derivedIntent, derivedQuery) : [];
      return {
        intent: derivedIntent,
        hits: [],
        externalEvidence: [],
        community: [],
        familyParts: vinFamily,
        ownerReports: vinReports,
        evMatches: vinEv,
      };
    }
  }

  // Early prompt-injection rejection across Arabic + English + Franco before ANY LLM / fuzzy processing
  if (MULTILINGUAL_INJECTION_RE.test(q)) {
    return {
      intent: { ...parseSearch('', []), mode: 'unknown', unresolvedVehicle: true },
      hits: [],
      externalEvidence: [],
      community: [],
      familyParts: [],
      ownerReports: [],
      evMatches: [],
    };
  }

  let effectiveQuery = q;
  let intent = parseSearch(q, names, v2Aliases);

  // Check diagnostic symptom rules BEFORE fuzzy rewriting so symptom verbs (e.g. "دايس فرامل وبتحدف يمين")
  // are never misread or distorted by fuzzy token substitution.
  const rawDiagnostic =
    !intent.exactNumber && !intent.compareWith && (!intent.category || intent.mode === 'unknown' || intent.unresolvedVehicle)
      ? await diagnoseSymptomDynamic(q)
      : null;

  // Fast, safe typo recovery (handles extra/missing/swapped letters without touching digits, trim modifiers, or symptom verbs).
  if (
    !rawDiagnostic &&
    !intent.compareWith &&
    (!intent.clarification || intent.hasUnknownTerms) &&
    (intent.mode === 'unknown' || intent.unresolvedVehicle)
  ) {
    const { corrected, changed } = fuzzyCorrectQuery(q, buildLexicon(names));
    if (changed) {
      const retried = parseSearch(corrected, names, v2Aliases);
      if (
        retried.chooseFilter ||
        (retried.mode !== 'unknown' && !retried.unresolvedVehicle) ||
        (retried.brand && retried.model && !intent.model) ||
        (retried.brand && retried.clarification === 'model' && !intent.brand)
      ) {
        effectiveQuery = corrected;
        intent = { ...retried, correctedFrom: q, correctedTo: corrected };
      }
    }
  }

  // Smart Diagnostic Symptom Layer: reads dynamic rules from Neon `carzbot_v2.diagnostic_rules` (with static fallback).
  if (!intent.exactNumber && !intent.compareWith) {
    const diagnostic = rawDiagnostic ?? (effectiveQuery !== q ? await diagnoseSymptomDynamic(effectiveQuery) : null);
    if (diagnostic && (!intent.category || intent.mode === 'unknown' || intent.unresolvedVehicle)) {
      const primary = diagnostic.causes[0];
      const symptomHint = {
        labelAr: primary.titleAr,
        labelEn: primary.titleEn,
        category: primary.category,
      };
      if (intent.brand && intent.model) {
        intent = {
          ...intent,
          mode: 'part',
          category: primary.category,
          unresolvedVehicle: false,
          clarification: null,
          symptomHint,
          diagnostic,
        };
      } else {
        intent = {
          ...intent,
          mode: 'part',
          brand: null,
          model: null,
          category: primary.category,
          unresolvedVehicle: false,
          needsVehicle: false,
          clarification: null,
          symptomHint,
          diagnostic,
        };
        return {
          intent,
          hits: [],
          externalEvidence: [],
          community: [],
          familyParts: [],
          ownerReports: [],
          evMatches: [],
        };
      }
    } else if (
      !diagnostic &&
      !intent.category &&
      !intent.chooseFilter &&
      !intent.clarification &&
      (intent.mode === 'unknown' || intent.unresolvedVehicle) &&
      effectiveQuery.trim().length >= 10 &&
      /\s/.test(effectiveQuery.trim()) &&
      !MULTILINGUAL_INJECTION_RE.test(effectiveQuery) &&
      (Boolean(intent.brand || intent.model) ||
        /(?:عربي[ةه]|سيار[ةه]|موتور|محرك|فتيس|فرامل|عفش[ةه]|دركسيون|دريكسيون|تكييف|مكيف|ردياتير|شكمان|طبلوه|تابلوه|عجل|كاوتش|جنط|بنزين|زيت|مي[ةه]|مياه|بطاري[ةه]|مارش|دينامو|تربو|تيربو|بوجي|موبين|كبالن|كوبلن|مقص|مساعد|طنبور|تيل|سير|كاتين|دبرياج|طرمب|طلمب|حساس|لمب[ةه]|فانوس|اكصدام|مساح[ةه]|صوت|خبط|طقطق|رعش|رج[ةه]|صفار|تزييق|تنتيش|تقطيع|سخون|حرار|دخان|تسريب|سحب|بتحدف|بتعوم|مبتدورش|مابتدورش|مبتشتغلش|شحن|شاحن|كهربا|هايبرد|\b(?:car|vehicle|engine|brake|brakes|oil|filter|wheel|tire|tyre|noise|knock|knocking|shake|shaking|smoke|leak|leaking|start|starting|battery|clutch|gear|gearbox|shift|steering|suspension|shock|strut|spark|plug|belt|pump|radiator|exhaust|sensor|misfire|overheat|overheating)\b)/iu.test(
          effectiveQuery,
        ))
    ) {
      // Stage 4 Online AWS Bedrock Egyptian Slang Fallback (<10% of queries, 24h cached in Oracle Redis, NEVER invents part numbers!)
      const ai = await bridgeUnderstandSlang(effectiveQuery).catch(() => null);
      if (ai && ai.advice.causes.length) {
        const primary = ai.advice.causes[0];
        // STRICT YEAR GROUNDING: NEVER accept a year from Bedrock unless that exact 4-digit year appeared in the raw query!
        const rawYearsInQuery = new Set((effectiveQuery.match(/\b(?:19|20)\d{2}\b/g) ?? []).map(Number));
        const groundedAiYear = ai.year && rawYearsInQuery.has(ai.year) ? ai.year : null;
        // Ground Bedrock brand/model against our verified vehicle directory
        // Vehicle identity comes only from the raw query and the local directory.
        const aiBrand = intent.brand;
        const aiModel = intent.model;
        const aiYear = intent.year ?? groundedAiYear;
        // NEVER attach a diagnostic symptom card on a straightforward part-name lookup (only when isSymptom === true)!
        const symptomHint = ai.isSymptom
          ? { labelAr: primary.titleAr, labelEn: primary.titleEn, category: primary.category }
          : undefined;
        const attachedDiagnostic = ai.isSymptom ? ai.advice : undefined;
        if (aiBrand && aiModel) {
          intent = {
            ...intent,
            mode: 'part',
            brand: aiBrand,
            model: aiModel,
            year: aiYear,
            category: primary.category,
            unresolvedVehicle: false,
            clarification: null,
            ...(symptomHint ? { symptomHint } : {}),
            ...(attachedDiagnostic ? { diagnostic: attachedDiagnostic } : {}),
          };
        } else if (ai.isSymptom) {
          intent = {
            ...intent,
            mode: 'part',
            category: primary.category,
            unresolvedVehicle: false,
            needsVehicle: false,
            clarification: null,
            symptomHint,
            diagnostic: attachedDiagnostic,
          };
          return {
            intent,
            hits: [],
            externalEvidence: [],
            community: [],
            familyParts: [],
            ownerReports: [],
            evMatches: [],
          };
        }
      }
    }
  }

  // Non-technical plain-language symptom detection (e.g. "شاحن منزلي", "أدابتور شحن سريع", or single-part symptoms).
  if (!intent.category && !intent.exactNumber && !intent.compareWith) {
    const symptom = detectPlainSymptom(effectiveQuery);
    if (symptom) {
      const symptomHint = {
        labelAr: symptom.labelAr,
        labelEn: symptom.labelEn,
        category: symptom.category,
      };
      if (intent.brand && intent.model && !intent.unresolvedVehicle) {
        intent = { ...intent, mode: 'part', category: symptom.category, symptomHint };
      } else if (symptom.isEvGuide) {
        intent = {
          ...intent,
          mode: 'part',
          category: symptom.category,
          unresolvedVehicle: false,
          symptomHint,
        };
      } else {
        intent = {
          ...intent,
          mode: 'part',
          category: symptom.category,
          unresolvedVehicle: false,
          needsVehicle: true,
          symptomHint,
        };
      }
    }
  }

  if (modelId) {
    const v = registered.find(v => Number(v.id) === modelId);
    if (!v) throw new Error('Invalid vehicle');
    const selected = parseIntent(`${v.brand} ${v.model}`, names, v2Aliases);
    if (
      (intent.brand && intent.brand !== selected.brand) ||
      (intent.model && intent.model !== selected.model)
    ) {
      return {
        intent: { ...intent, unresolvedVehicle: true },
        hits: [],
        externalEvidence: [],
        community: [],
        familyParts: [],
        ownerReports: [],
        evMatches: [],
      };
    }
    intent = {
      ...intent,
      brand: selected.brand,
      model: selected.model,
      unresolvedVehicle: !selected.model || intent.unresolvedVehicle,
    };
  }

  if (
    intent.model &&
    intent.brand &&
    !intent.compareWith &&
    (!intent.unresolvedVehicle || (intent.requestedYears?.length ?? 0) > 1)
  ) {
    await attachVerifiedPhoto(intent);
  }

  if (intent.compareWith && intent.brand && intent.model && !intent.unresolvedVehicle) {
    const [p1, p2] = await Promise.all([
      lookupV2VehiclePhoto(intent.brand, intent.model, intent.generation, intent.year),
      lookupV2VehiclePhoto(intent.compareWith.brand, intent.compareWith.model, intent.compareWith.generation, intent.compareWith.year),
    ]);
    intent.comparisonPhotos = [p1, p2].map((src, i) =>
      src
        ? {
            src,
            author: '',
            license: '',
            licenseUrl: '',
            source: src,
            sha1: '',
            label: i === 0 ? `${intent.brand} ${intent.model}` : `${intent.compareWith!.brand} ${intent.compareWith!.model}`,
          }
        : null,
    );
  }

  if (intent.chooseFilter) {
    return {
      intent,
      hits: [],
      community: [],
      externalEvidence: [],
      familyParts: [],
      ownerReports: [],
      evMatches: [],
    };
  }

  // Egypt EV & Hybrid Guide lookup (handles EV cars, AC/DC charging adapters, home chargers, EV cabin & HV battery filters)
  const evMatches = searchEvGuide(effectiveQuery, intent);
  if (evMatches.length) intent.catalogEmpty = false;

  // Layer 2 guard: when a customer searches a regular part type without naming any car or exact part number,
  // ask for their car brand & model instead of dumping unrelated parts.
  if (
    intent.mode === 'part' &&
    intent.category &&
    !intent.brand &&
    !intent.model &&
    !intent.exactNumber &&
    !intent.compareWith &&
    !(EV_GUIDE_CATEGORIES.has(intent.category) && evMatches.length)
  ) {
    return {
      intent: { ...intent, needsVehicle: true },
      hits: [],
      community: [],
      externalEvidence: [],
      familyParts: [],
      ownerReports: [],
      evMatches: [],
    };
  }

  const community =
    intent.mode === 'unknown' || !/^VGV$/i.test(intent.brand ?? '') ? [] : communityGroups(intent);

  if ((intent.unresolvedVehicle || intent.mode === 'unknown') && !evMatches.length) {
    return {
      intent,
      hits: [],
      externalEvidence: [],
      community,
      familyParts: [],
      ownerReports: [],
      evMatches: [],
    };
  }

  // Single Source of Truth: carzbot_v2 (optional Typesense + automatic Neon SQL fallback),
  // strictly filtering pg.active = TRUE AND f.active = TRUE + curated_overrides.
  // Zero quarantined static JSONs and zero legacy carzbot_catalog duplicates!
  const outOfProductionYear = isOutsideMasterFamilyProductionYear(intent);
  const v2Max = intent.categories && intent.categories.length > 1 ? Math.min(15, intent.categories.length * 4) : 8;
  const familyParts = outOfProductionYear
    ? []
    : await searchV2Unified(intent, effectiveQuery, intent.categories, v2Max);
  if (familyParts.length && context?.hasOffers !== false) {
    await attachOffersToFamilyParts(familyParts);
  }
  if (!familyParts.length && !outOfProductionYear && intent.exactNumber) {
    familyParts.push(...await productReferences(intent, q));
  }

  // Filter owner reports only for VGV searches when not blocked by production year
  const ownerReports = outOfProductionYear ? [] : searchOwnerReports(intent, effectiveQuery);

  if (familyParts.length || ownerReports.length) intent.catalogEmpty = false;

  // Technical metadata helpers (VGV service specs / engine codes / supplier links — never return wrong aftermarket codes)
  const suppliers = supplierReferences(intent);
  if (suppliers.length) intent.supplierReferences = suppliers;
  const engines = engineRecords(intent);
  if (engines.length) intent.engineRecords = engines;
  const specs = serviceSpecs(intent);
  if (specs.length) intent.serviceSpecs = specs;

  if (
    !engines.length &&
    !suppliers.length &&
    !familyParts.length &&
    !ownerReports.length &&
    !evMatches.length &&
    intent.engineHint &&
    !intent.engineCode &&
    !intent.compareWith
  ) {
    return {
      intent: { ...intent, unresolvedVehicle: true, clarification: 'engine' },
      hits: [],
      externalEvidence: [],
      community,
      familyParts: [],
      ownerReports: [],
      evMatches: [],
    };
  }

  // Guard: if the user named a valid vehicle from an inactive/hidden family (e.g. BMW, Mercedes, Ford, Mazda, Subaru),
  // keep `hits: []` and `familyParts: []` cleanly without triggering noisy external fallback guesses.
  const externalEvidence =
    engines.length ||
    suppliers.length ||
    familyParts.length ||
    ownerReports.length ||
    evMatches.length ||
    community.length ||
    intent.compareWith ||
    (intent.brand &&
      !v2ActiveVehicles.some(
        v => norm(canonicalBrand(v.brand)) === norm(canonicalBrand(intent.brand!)),
      ))
      ? []
      : await searchExternalParts(effectiveQuery, intent, externalPartsProviders);

  return {
    intent,
    hits: [],
    externalEvidence,
    community,
    familyParts,
    ownerReports,
    evMatches,
  };
}

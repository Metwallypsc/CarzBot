import 'server-only';
import { engineLabels } from '@/lib/catalog';
import { getV2Sql } from '@/lib/v2-db';
import { canonicalBrand, norm, numberKey } from '../intent';
import { generationCompatible, loadV2CuratedOverrides } from '../v2-search';
import { attachOffersToFamilyParts } from '../offers';
import { getConnectedFamilies, getFamilyOwnerReports } from './index';
import type {
  ConfidenceTier,
  DonorRegion,
  FamilyConnection,
  FamilyDatabase,
  FamilyDonor,
  FamilyModel,
  FamilyPart,
  FamilyReplacement,
  FamilySystem,
  OwnerReport,
  PhotoCredit,
} from './types';

export type FamilyDirectoryItem = {
  slug: string;
  nameEn: string;
  nameAr: string;
  parentCompany: string;
  originEn: string;
  originAr: string;
  platformEn: string;
  platformAr: string;
  brands: string[];
  photoSlug: string;
  photo: PhotoCredit | null;
  accent: string;
  modelsPreview: string;
  stats: {
    models: number;
    partGroups: number;
    replacements: number;
    ownerReports: number;
  };
  hasOwnerReports: boolean;
  isMasterDb: boolean;
  connectedFamilies: FamilyConnection[];
};

const SYSTEM_DEF: Readonly<Record<string, FamilySystem>> = {
  filters: { id: 'filters', nameEn: 'Filters', nameAr: 'الفلاتر' },
  ignition: { id: 'ignition', nameEn: 'Ignition & Spark', nameAr: 'البوجيهات والإشعال' },
  brakes: { id: 'brakes', nameEn: 'Brakes', nameAr: 'الفرامل' },
  engine: { id: 'engine', nameEn: 'Engine & Belts', nameAr: 'المحرك والسيور' },
  cooling_ac: { id: 'cooling_ac', nameEn: 'Cooling & A/C', nameAr: 'التبريد والتكييف' },
  fuel_exhaust: { id: 'fuel_exhaust', nameEn: 'Fuel & Exhaust', nameAr: 'الوقود والشكمان' },
  suspension_steering: { id: 'suspension_steering', nameEn: 'Suspension & Steering', nameAr: 'العفشة والدركسيون' },
  drivetrain: { id: 'drivetrain', nameEn: 'Drivetrain & Clutch', nameAr: 'الفتيس والدبرياج' },
  wipers_lighting: { id: 'wipers_lighting', nameEn: 'Wipers & Lighting', nameAr: 'المساحات والإضاءة' },
  electrical: { id: 'electrical', nameEn: 'Electrical & Sensors', nameAr: 'الكهرباء والحساسات' },
  body_wheels_fluids: { id: 'body_wheels_fluids', nameEn: 'Fluids & Body', nameAr: 'الزيوت والهيكل' },
};

const VALID_TIERS = new Set<ConfidenceTier>([
  'manufacturer_catalog',
  'shared_oe_cross_ref',
  'vgv_regional_oem',
  'manual_spec',
  'dimensional_match',
  'supplier_catalog_lead',
  'community_unverified',
]);

const VALID_REGIONS = new Set<DonorRegion>([
  'European',
  'Chinese',
  'Japanese_Korean',
  'American',
]);

function safeTier(raw: string | null | undefined): ConfidenceTier {
  return raw && VALID_TIERS.has(raw as ConfidenceTier)
    ? (raw as ConfidenceTier)
    : 'manufacturer_catalog';
}

function safeRegion(raw: string | null | undefined): DonorRegion {
  return raw && VALID_REGIONS.has(raw as DonorRegion)
    ? (raw as DonorRegion)
    : 'Japanese_Korean';
}

export function categoryToSystem(cat: string): string {
  if (cat.includes('filter')) return 'filters';
  if (cat === 'spark_plug' || cat === 'ignition_coil' || cat === 'glow_plug') return 'ignition';
  if (cat.includes('brake')) return 'brakes';
  if (['wiper', 'headlamp', 'tail_lamp', 'lighting', 'daytime_running_light'].some(k => cat.includes(k)) || cat.includes('bulb'))
    return 'wipers_lighting';
  if (['radiator', 'water_pump', 'thermostat', 'condenser', 'ac_compressor', 'cooling_fan', 'intercooler', 'cooling_ac', 'ac_component', 'cabin_blower'].includes(cat))
    return 'cooling_ac';
  if (['fuel_pump', 'fuel_system', 'fuel_injector', 'exhaust', 'exhaust_sensor', 'oxygen_sensor', 'catalytic_converter', 'egr_valve'].includes(cat))
    return 'fuel_exhaust';
  if (['shock_absorber', 'coil_spring', 'control_arm', 'stabilizer_link', 'wheel_bearing', 'wheel_hub', 'tie_rod', 'cv_joint', 'steering_rack', 'steering', 'suspension'].includes(cat))
    return 'suspension_steering';
  if (['clutch_kit', 'transmission', 'transmission_fluid', 'gearbox'].includes(cat))
    return 'drivetrain';
  if (['battery', 'alternator', 'starter', 'starter_motor', 'tpms_sensor', 'crank_cam_sensor', 'maf_sensor', 'engine_sensor', 'wiring_electrical'].includes(cat))
    return 'electrical';
  if (cat.includes('fluid') || ['tyre', 'body_exterior', 'interior_trim', 'airbag_safety'].includes(cat))
    return 'body_wheels_fluids';
  return 'engine';
}

const liveFamilyCache = new Map<string, { expiresAt: number; data: FamilyDatabase; brands: string[] }>();
let directoryCache: { expiresAt: number; items: FamilyDirectoryItem[] } | null = null;
const CACHE_TTL_MS = 3 * 60_000;

export function clearLiveFamilyCache() {
  liveFamilyCache.clear();
  directoryCache = null;
}

function makePhotoCredit(url: string | null | undefined, label: string): PhotoCredit | null {
  const clean = url?.trim();
  if (!clean) return null;
  return {
    src: clean,
    author: '',
    license: '',
    licenseUrl: '',
    source: clean,
    sha1: '',
    label,
  };
}

type PrecomputedVehicle = {
  slug: string;
  brandNorm: string;
  brandCompat: Set<string>;
  modelNorm: string;
  fullModelNorm: string;
  modelCompact: string;
  tokens: string[];
};

function brandCompatSet(brandNorm: string): Set<string> {
  const s = new Set([brandNorm]);
  if (brandNorm === 'kia' || brandNorm === 'kia motors') { s.add('kia'); s.add('kia motors'); }
  else if (brandNorm === 'vw' || brandNorm === 'volkswagen') { s.add('vw'); s.add('volkswagen'); }
  else if (brandNorm === 'renault' || brandNorm === 'dacia') { s.add('renault'); s.add('dacia'); }
  else if (brandNorm === 'chevrolet' || brandNorm === 'daewoo') { s.add('chevrolet'); s.add('daewoo'); }
  else if (brandNorm === 'chery' || brandNorm === 'speranza') { s.add('chery'); s.add('speranza'); }
  else if (brandNorm === 'vgv' || brandNorm === 'sinotruk') { s.add('vgv'); s.add('sinotruk'); }
  return s;
}

function precomputeVehicles(
  vehRows: Array<{ model_slug: string; brand_en: string; model_en: string }>,
): PrecomputedVehicle[] {
  return vehRows.map(v => {
    const brandNorm = norm(canonicalBrand(v.brand_en));
    const modelNorm = norm(v.model_en.replace(/\s*\([^)]*\)\s*$/u, ''));
    const fullModelNorm = norm(v.model_en);
    return {
      slug: v.model_slug,
      brandNorm,
      brandCompat: brandCompatSet(brandNorm),
      modelNorm,
      fullModelNorm,
      modelCompact: modelNorm.replace(/\s+/g, ''),
      tokens: modelNorm.split(' ').filter(Boolean),
    };
  });
}

function fitmentMatchesPrecomputed(
  fbNorm: string,
  fmNorm: string,
  fmCompact: string,
  pv: PrecomputedVehicle,
  fitYearFrom?: number | null,
  fitYearTo?: number | null,
): boolean {
  if (!pv.brandCompat.has(fbNorm)) return false;
  if (!pv.modelNorm || !fmNorm) return false;
  // Separate New Optra (Baojun 630) from Classic Optra (J200)
  if (pv.modelNorm === 'new optra') {
    return ` ${fmNorm} `.includes(' new optra ') || ` ${fmNorm} `.includes(' baojun ');
  }
  if (pv.modelNorm === 'optra' && (` ${fmNorm} `.includes(' new optra ') || ` ${fmNorm} `.includes(' baojun '))) {
    return false;
  }
  // Enforce generation & year compatibility so Corolla E120 / E150 / E170 / E210, Octavia A5 / A7 / A8,
  // Sportage SL / QL / NQ5, and Lancer Booma / Shark get accurate per-generation part counts!
  if (!generationCompatible(pv.fullModelNorm, fmNorm, null, fitYearFrom, fitYearTo)) {
    return false;
  }
  if (` ${fmNorm} `.includes(` ${pv.modelNorm} `)) return true;
  if (pv.modelCompact.length >= 3 && fmCompact.includes(pv.modelCompact)) return true;
  if (pv.tokens.length >= 2) {
    return pv.tokens.every(tok =>
      tok.length === 1 ? ` ${fmNorm} `.includes(` ${tok} `) : fmNorm.includes(tok),
    );
  }
  return pv.tokens.length === 1 && pv.tokens[0].length >= 2 && ` ${fmNorm} `.includes(` ${pv.tokens[0]} `);
}

/**
 * Single Source of Truth `/families/[slug]` loader:
 * - Reads strictly from Neon `carzbot_v2` (`f.active = TRUE` and `pg.active = TRUE`)
 * - Applies `carzbot_v2.curated_overrides` (`suppress`, `pin_top`, `edit_arabic`)
 * - Matches each part strictly to the exact `egypt_vehicles` it fits via `vehicle_fitments` (NEVER `slice(0, 6)`!)
 * - Hidden families (`active = FALSE`) cleanly return `null` (404).
 */
export async function loadFamilyBySlug(slug: string): Promise<{
  family: FamilyDatabase;
  ownerReports: OwnerReport[];
  brands: string[];
  connectedFamilies: FamilyConnection[];
} | null> {
  const cleanSlug = slug.toLowerCase().trim();
  if (!cleanSlug) return null;

  const cached = liveFamilyCache.get(cleanSlug);
  if (cached && cached.expiresAt > Date.now()) {
    const freshParts = cached.data.parts.map(p => ({ ...p, offers: undefined }));
    await attachOffersToFamilyParts(freshParts);
    return {
      family: { ...cached.data, parts: freshParts },
      ownerReports: getFamilyOwnerReports(cleanSlug),
      brands: cached.brands,
      connectedFamilies: getConnectedFamilies(cleanSlug),
    };
  }

  const v2 = getV2Sql();
  if (!v2) return null;

  try {
    const fRows = (await v2`
      SELECT slug, name_en, name_ar, parent_company, description_en, description_ar, brands
      FROM carzbot_v2.families
      WHERE slug = ${cleanSlug} AND active = TRUE
      LIMIT 1
    `) as unknown as Array<{
      slug: string;
      name_en: string;
      name_ar: string;
      parent_company: string;
      description_en: string;
      description_ar: string;
      brands: string[];
    }>;
    const f = fRows[0];
    if (!f) return null;

    const [vehRows, totalStatsRows, pgRows, overrides] = await Promise.all([
      v2`
        SELECT model_slug, brand_en, model_en, model_ar, years_label, engine_codes, photo_url
        FROM carzbot_v2.egypt_vehicles
        WHERE family_slug = ${cleanSlug} AND active = TRUE
        ORDER BY egypt_popularity DESC, model_en ASC
        LIMIT 120
      ` as unknown as Promise<
        Array<{
          model_slug: string;
          brand_en: string;
          model_en: string;
          model_ar: string;
          years_label: string;
          engine_codes: string[] | null;
          photo_url: string | null;
        }>
      >,
      v2`
        SELECT
          (SELECT count(*)::int FROM carzbot_v2.part_groups pg
            WHERE pg.family_slug = ${cleanSlug} AND pg.active = TRUE AND pg.verification_status = 'verified_primary' AND btrim(pg.source_proof) <> ''
              AND NOT EXISTS (
                SELECT 1 FROM carzbot_v2.curated_overrides co
                WHERE co.part_group_id = pg.id AND co.active = TRUE AND co.override_type = 'suppress'
              )
          ) AS total_parts,
          (SELECT count(*)::int FROM carzbot_v2.part_numbers pn
            JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id
            WHERE pg.family_slug = ${cleanSlug} AND pg.active = TRUE AND pg.verification_status = 'verified_primary' AND btrim(pg.source_proof) <> '' AND pn.kind <> 'oem'
              AND NOT EXISTS (
                SELECT 1 FROM carzbot_v2.curated_overrides co
                WHERE co.part_group_id = pg.id AND co.active = TRUE AND co.override_type = 'suppress'
              )
          ) AS total_reps
      ` as unknown as Promise<Array<{ total_parts: number; total_reps: number }>>,
      v2`
        SELECT pg.id, pg.system_slug, pg.category, pg.photo_category, pg.source_kind, pg.best_tier,
               pg.name_en, pg.name_ar, pg.position, pg.specs, pg.warnings, pg.safety_sensitive
        FROM carzbot_v2.part_groups pg
        WHERE pg.family_slug = ${cleanSlug} AND pg.active = TRUE AND pg.verification_status = 'verified_primary' AND btrim(pg.source_proof) <> ''
          AND NOT EXISTS (
            SELECT 1 FROM carzbot_v2.curated_overrides co
            WHERE co.part_group_id = pg.id AND co.active = TRUE AND co.override_type = 'suppress'
          )
        ORDER BY
          CASE pg.source_kind
            WHEN 'phase4_egypt_core' THEN 0
            WHEN 'ws3_egypt_top25' THEN 0
            WHEN 'ws2_reverified' THEN 0
            WHEN 'master_family' THEN 1
            WHEN 'admin_manual' THEN 2
            WHEN 'mannfilter_catalog' THEN 3
            WHEN 'ngk_catalog' THEN 4
            WHEN 'bosch_catalog' THEN 5
            WHEN 'denso_catalog' THEN 6
            WHEN 'kyb_catalog' THEN 7
            ELSE 8
          END,
          CASE WHEN pg.category IN ('oil_filter','air_filter','cabin_filter','fuel_filter','spark_plug','ignition_coil','brake_pad','brake_disc','shock_absorber','coil_spring','wiper','radiator','thermostat','oxygen_sensor','alternator','starter','starter_motor') THEN 0 ELSE 1 END,
          pg.id ASC
        LIMIT 240
      ` as unknown as Promise<
        Array<{
          id: string;
          system_slug: string;
          category: string;
          photo_category: string | null;
          source_kind: string;
          best_tier: string | null;
          name_en: string;
          name_ar: string;
          position: string | null;
          specs: string | null;
          warnings: string | null;
          safety_sensitive: boolean;
        }>
      >,
      loadV2CuratedOverrides(),
    ]);

    const visiblePgRows = pgRows.filter(r => !overrides.get(r.id)?.suppressed);
    const ids = visiblePgRows.map(r => r.id);
    const exactTotalParts = Number(totalStatsRows[0]?.total_parts ?? visiblePgRows.length);
    const exactTotalReps = Number(totalStatsRows[0]?.total_reps ?? 0);

    const [pnRows, vfRows] = ids.length
      ? await Promise.all([
          v2`
            SELECT part_group_id, brand, mpn, kind, confidence_tier, brand_rank, source_url, notes
            FROM (
              SELECT pn.part_group_id, pn.brand, pn.mpn, pn.kind, pn.confidence_tier, pn.brand_rank, pn.source_url, pn.notes,
                     ROW_NUMBER() OVER (PARTITION BY pn.part_group_id, pn.kind ORDER BY pn.brand_rank DESC, pn.id ASC) AS rn
              FROM carzbot_v2.part_numbers pn
              WHERE pn.part_group_id = ANY(${ids}::text[])
            ) sub
            WHERE rn <= 6
            ORDER BY part_group_id, brand_rank DESC, kind ASC
          ` as unknown as Promise<
            Array<{
              part_group_id: string;
              brand: string;
              mpn: string;
              kind: string;
              confidence_tier: string;
              brand_rank: number;
              source_url: string;
              notes: string;
            }>
          >,
          v2`
            SELECT part_group_id, brand_en, model_en, years_label, year_from, year_to, engine_spec, region,
                   shared_number, confidence_tier, fitment_role, egypt_rank_score, source_url, notes
            FROM (
              SELECT vf.part_group_id, vf.brand_en, vf.model_en, vf.years_label, vf.year_from, vf.year_to, vf.engine_spec, vf.region,
                     vf.shared_number, vf.confidence_tier, vf.fitment_role, vf.egypt_rank_score, vf.source_url, vf.notes,
                     ROW_NUMBER() OVER (PARTITION BY vf.part_group_id ORDER BY vf.egypt_rank_score DESC, vf.fitment_role ASC, vf.id ASC) AS rn
              FROM carzbot_v2.vehicle_fitments vf
              WHERE vf.part_group_id = ANY(${ids}::text[]) AND vf.is_egypt_market = TRUE
            ) sub
            WHERE rn <= 8
            ORDER BY part_group_id, egypt_rank_score DESC, fitment_role ASC
          ` as unknown as Promise<
            Array<{
              part_group_id: string;
              brand_en: string;
              model_en: string;
              years_label: string;
              year_from: number | null;
              year_to: number | null;
              engine_spec: string;
              region: string;
              shared_number: string;
              confidence_tier: string;
              fitment_role: string;
              egypt_rank_score: number;
              source_url: string;
              notes: string;
            }>
          >,
        ])
      : [[], []];

    const pnByPg = new Map<string, typeof pnRows>();
    for (const pn of pnRows) {
      const arr = pnByPg.get(pn.part_group_id) ?? [];
      arr.push(pn);
      pnByPg.set(pn.part_group_id, arr);
    }

    const vfByPg = new Map<string, typeof vfRows>();
    for (const vf of vfRows) {
      const arr = vfByPg.get(vf.part_group_id) ?? [];
      arr.push(vf);
      vfByPg.set(vf.part_group_id, arr);
    }

    const modelPartCounts = new Map<string, { parts: number; reps: number; donors: number }>();
    for (const v of vehRows) modelPartCounts.set(v.model_slug, { parts: 0, reps: 0, donors: 0 });
    const preVehs = precomputeVehicles(vehRows);

    const usedSys = new Set<string>();
    const donorsByRegion: Record<string, number> = {};
    const parts: FamilyPart[] = [];

    for (const r of visiblePgRows) {
      const ov = overrides.get(r.id);
      const sys = SYSTEM_DEF[r.system_slug] ? r.system_slug : categoryToSystem(r.category || 'engine_assembly');
      usedSys.add(sys);

      const nums = pnByPg.get(r.id) ?? [];
      const oems: string[] = [];
      const replacements: FamilyReplacement[] = [];
      const seenRep = new Set<string>();
      for (const n of nums) {
        if (n.kind === 'oem') {
          if (!oems.includes(n.mpn) && oems.length < 12) oems.push(n.mpn);
        } else {
          const rk = `${n.brand.toLowerCase()}|${numberKey(n.mpn)}`;
          if (!seenRep.has(rk) && replacements.length < 6) {
            seenRep.add(rk);
            replacements.push({
              brand: n.brand,
              mpn: n.mpn,
              tier: safeTier(n.confidence_tier),
              sourceUrl: n.source_url || '',
              notes: n.notes || '',
            });
          }
        }
      }

      const rawFits = vfByPg.get(r.id) ?? [];
      // Map this part strictly to the active egypt_vehicles whose brand+model appear in its vehicle_fitments!
      const matchedModelSlugs = new Set<string>();
      for (const fit of rawFits) {
        const fbNorm = norm(canonicalBrand(fit.brand_en));
        const fmNorm = norm(fit.model_en);
        const fmCompact = fmNorm.replace(/\s+/g, '');
        for (const pv of preVehs) {
          if (fitmentMatchesPrecomputed(fbNorm, fmNorm, fmCompact, pv, fit.year_from, fit.year_to)) {
            matchedModelSlugs.add(pv.slug);
          }
        }
      }

      const seenPair = new Set<string>();
      const donors: FamilyDonor[] = [];
      for (const d of rawFits) {
        const pk = `${d.brand_en.toLowerCase()}|${d.model_en.toLowerCase()}`;
        if (seenPair.has(pk)) continue;
        seenPair.add(pk);
        const region = safeRegion(d.region);
        donorsByRegion[region] = (donorsByRegion[region] ?? 0) + 1;
        donors.push({
          brand: d.brand_en,
          model: d.model_en,
          years: d.years_label || '—',
          engine: d.engine_spec || '',
          region,
          sharedNumber: d.shared_number || '',
          tier: safeTier(d.confidence_tier),
          sourceUrl: d.source_url || '',
          notes: d.notes || '',
        });
        if (donors.length >= 12) break;
      }

      for (const slugKey of matchedModelSlugs) {
        const st = modelPartCounts.get(slugKey);
        if (st) {
          st.parts += 1;
          st.reps += replacements.length;
          st.donors += donors.length;
        }
      }

      parts.push({
        id: r.id,
        system: sys,
        category: r.category || 'engine_assembly',
        photoCategory: r.photo_category || r.category || 'engine_assembly',
        safetySensitive: Boolean(r.safety_sensitive),
        bestTier: safeTier(r.best_tier),
        nameEn: r.name_en,
        nameAr: ov?.nameAr || r.name_ar || r.name_en,
        position: r.position || '',
        vgvModels: [...matchedModelSlugs],
        engineCodes: [...new Set(rawFits.map(d => (d.engine_spec || '').trim()).filter(Boolean))].slice(0, 4),
        oemNumbers: oems,
        specs: r.specs || '',
        warnings: r.warnings || '',
        replacements,
        donors,
      });
    }

    // Apply pin_top overrides first
    parts.sort((a, b) => (overrides.get(b.id)?.pinBoost ?? 0) - (overrides.get(a.id)?.pinBoost ?? 0));

    const models: FamilyModel[] = vehRows.map(v => {
      const st = modelPartCounts.get(v.model_slug) ?? { parts: 0, reps: 0, donors: 0 };
      const displayName = v.model_en.toLowerCase().startsWith(v.brand_en.toLowerCase() + ' ')
        ? v.model_en
        : `${v.brand_en} ${v.model_en}`;
      return {
        slug: v.model_slug,
        brand: v.brand_en,
        name: displayName,
        nameAr: v.model_ar || displayName,
        bodyType: v.brand_en,
        bodyTypeAr: v.brand_en,
        years: v.years_label || '—',
        markets: ['Egypt'],
        wheelSpec: '',
        photo: makePhotoCredit(v.photo_url, displayName),
        status: 'active',
        notesEn: '',
        notesAr: '',
        engines: engineLabels(v.engine_codes).map(code => ({
          models: [v.model_slug],
          modelLabel: displayName,
          code,
          cc: null,
          kw: null,
          market: 'Egypt',
          firstListing: '',
          notes: '',
          source: 'carzbot_v2',
        })),
        gearboxes: [],
        stats: { parts: st.parts, replacements: st.reps, donors: st.donors },
      };
    });

    const systems = Object.values(SYSTEM_DEF).filter(s => usedSys.has(s.id));
    const brands = Array.isArray(f.brands) && f.brands.length ? f.brands : [f.name_en];

    const familyDb: FamilyDatabase = {
      family: {
        id: `family:${f.slug}`,
        slug: f.slug,
        brand: brands[0],
        brands,
        nameEn: f.name_en,
        nameAr: f.name_ar,
        parentCompany: f.parent_company,
        descriptionEn: f.description_en,
        descriptionAr: f.description_ar,
        updatedAt: new Date().toISOString().slice(0, 10),
        stats: {
          models: models.length,
          partGroups: exactTotalParts,
          replacements: exactTotalReps || parts.reduce((s, p) => s + p.replacements.length, 0),
          uniqueDonors: parts.reduce((s, p) => s + p.donors.length, 0),
          donorsByRegion,
          systems: systems.length,
          vehiclePhotos: models.filter(m => m.photo).length,
          partCategoryPhotos: systems.length,
        },
      },
      systems,
      models,
      parts,
      discrepancies: [],
    };

    liveFamilyCache.set(cleanSlug, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: familyDb,
      brands,
    });

    const partsWithOffers = parts.map(p => ({ ...p, offers: undefined }));
    await attachOffersToFamilyParts(partsWithOffers);

    return {
      family: { ...familyDb, parts: partsWithOffers },
      ownerReports: getFamilyOwnerReports(cleanSlug),
      brands,
      connectedFamilies: getConnectedFamilies(cleanSlug),
    };
  } catch (err) {
    console.warn('carzbot_v2 loadFamilyBySlug failed', {
      slug: cleanSlug,
      err: err instanceof Error ? err.message : 'unknown',
    });
    return null;
  }
}

/**
 * Single Source of Truth `/families` directory loader:
 * Counts strictly active `part_groups` (excluding active `suppress` overrides) and active `egypt_vehicles`
 * so `/families` part counts match `/families/[slug]` 1:1 with zero hidden families and zero recycled photos.
 */
export async function listAllFamiliesLive(): Promise<FamilyDirectoryItem[]> {
  if (directoryCache && directoryCache.expiresAt > Date.now()) {
    return directoryCache.items;
  }

  const v2 = getV2Sql();
  if (!v2) return [];

  try {
    const [famRows, statRows, photoRows] = await Promise.all([
      v2`
        SELECT slug, name_en, name_ar, parent_company, origin_en, origin_ar,
               platform_en, platform_ar, description_en, description_ar,
               brands, photo_slug, accent, models_preview
        FROM carzbot_v2.families
        WHERE active = TRUE
        ORDER BY display_order ASC, slug ASC
      ` as unknown as Promise<
        Array<{
          slug: string;
          name_en: string;
          name_ar: string;
          parent_company: string;
          origin_en: string;
          origin_ar: string;
          platform_en: string;
          platform_ar: string;
          description_en: string;
          description_ar: string;
          brands: string[];
          photo_slug: string;
          accent: string;
          models_preview: string;
        }>
      >,
      v2`
        SELECT
          f.slug AS family_slug,
          (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles ev WHERE ev.family_slug = f.slug AND ev.active = TRUE) AS models,
          (SELECT count(*)::int FROM carzbot_v2.part_groups pg
            WHERE pg.family_slug = f.slug AND pg.active = TRUE AND pg.verification_status = 'verified_primary' AND btrim(pg.source_proof) <> ''
              AND NOT EXISTS (
                SELECT 1 FROM carzbot_v2.curated_overrides co
                WHERE co.part_group_id = pg.id AND co.active = TRUE AND co.override_type = 'suppress'
              )
          ) AS parts,
          (SELECT count(*)::int FROM carzbot_v2.part_numbers pn
            JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id
            WHERE pg.family_slug = f.slug AND pg.active = TRUE AND pg.verification_status = 'verified_primary' AND btrim(pg.source_proof) <> '' AND pn.kind <> 'oem'
              AND NOT EXISTS (
                SELECT 1 FROM carzbot_v2.curated_overrides co
                WHERE co.part_group_id = pg.id AND co.active = TRUE AND co.override_type = 'suppress'
              )
          ) AS replacements
        FROM carzbot_v2.families f
        WHERE f.active = TRUE
      ` as unknown as Promise<
        Array<{ family_slug: string; models: number; parts: number; replacements: number }>
      >,
      v2`
        SELECT DISTINCT ON (family_slug) family_slug, model_en, photo_url
        FROM carzbot_v2.egypt_vehicles
        WHERE active = TRUE AND COALESCE(photo_url, '') <> ''
        ORDER BY family_slug, egypt_popularity DESC, model_en ASC
      ` as unknown as Promise<Array<{ family_slug: string; model_en: string; photo_url: string }>>,
    ]);

    const statsBySlug = new Map(statRows.map(r => [r.family_slug, r]));
    const photoBySlug = new Map(photoRows.map(r => [r.family_slug, makePhotoCredit(r.photo_url, r.model_en)]));

    const items: FamilyDirectoryItem[] = famRows.map(f => {
      const st = statsBySlug.get(f.slug);
      const ownerReports = getFamilyOwnerReports(f.slug);
      return {
        slug: f.slug,
        nameEn: f.name_en,
        nameAr: f.name_ar,
        parentCompany: f.parent_company,
        originEn: f.origin_en,
        originAr: f.origin_ar,
        platformEn: f.platform_en,
        platformAr: f.platform_ar,
        brands: Array.isArray(f.brands) ? f.brands : [],
        photoSlug: f.photo_slug || '',
        photo: photoBySlug.get(f.slug) ?? null,
        accent: f.accent || 'from-teal-700 to-emerald-800',
        modelsPreview: f.models_preview || '',
        stats: {
          models: Number(st?.models ?? 0),
          partGroups: Number(st?.parts ?? 0),
          replacements: Number(st?.replacements ?? 0),
          ownerReports: ownerReports.length,
        },
        hasOwnerReports: ownerReports.length > 0,
        isMasterDb: true,
        connectedFamilies: getConnectedFamilies(f.slug),
      };
    });

    directoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, items };
    return items;
  } catch (err) {
    console.warn('carzbot_v2 listAllFamiliesLive failed', err instanceof Error ? err.message : 'unknown');
    return [];
  }
}

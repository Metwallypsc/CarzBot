export type ConfidenceTier =
  | 'manufacturer_catalog'
  | 'shared_oe_cross_ref'
  | 'vgv_regional_oem'
  | 'manual_spec'
  | 'dimensional_match'
  | 'supplier_catalog_lead'
  | 'community_unverified';

export type DonorRegion = 'European' | 'Chinese' | 'Japanese_Korean' | 'American';

export type PhotoCredit = {
  src: string;
  author: string;
  license: string;
  licenseUrl: string;
  source: string;
  sha1: string;
  label?: string;
  kind?: string;
};

export type FamilySystem = {
  id: string;
  nameEn: string;
  nameAr: string;
};

export type FamilyEngine = {
  models: string[];
  modelLabel: string;
  code: string;
  cc: number | null;
  kw: number | null;
  market: string;
  firstListing: string;
  notes: string;
  source: string;
};

export type FamilyGearbox = {
  models: string[];
  modelLabel: string;
  code: string;
  maxNm: number | null;
  limits: string;
  source: string;
};

export type FamilyModel = {
  slug: string;
  brand?: string;
  name: string;
  nameAr: string;
  bodyType: string;
  bodyTypeAr: string;
  years: string;
  markets: string[];
  wheelSpec: string;
  photo: PhotoCredit | null;
  photoNote?: string;
  status: 'active' | 'limited' | 'unreleased';
  notesEn: string;
  notesAr: string;
  engines: FamilyEngine[];
  gearboxes: FamilyGearbox[];
  stats: {
    parts: number;
    replacements: number;
    donors: number;
  };
};

export type FamilyReplacement = {
  brand: string;
  mpn: string;
  tier: ConfidenceTier;
  sourceUrl: string;
  notes: string;
};

export type FamilyDonor = {
  brand: string;
  model: string;
  years: string;
  engine: string;
  region: DonorRegion;
  sharedNumber: string;
  tier: ConfidenceTier;
  sourceUrl: string;
  notes: string;
};

export type FamilyPartOffer = {
  id: string;
  supplierName: string;
  district: string;
  priceEgp: number;
  stock: 'available' | 'order';
  sponsored: boolean;
  phone: string | null;
  whatsapp: string | null;
  updatedAt: string;
  expiresAt: string;
};

export type FamilyPart = {
  productSources?: string[];
  id: string;
  system: string;
  category: string;
  photoCategory: string;
  safetySensitive: boolean;
  bestTier: ConfidenceTier;
  nameEn: string;
  nameAr: string;
  position: string;
  vgvModels: string[];
  engineCodes: string[];
  oemNumbers: string[];
  specs: string;
  warnings: string;
  replacements: FamilyReplacement[];
  donors: FamilyDonor[];
  offers?: FamilyPartOffer[];
};

export type FamilyDiscrepancy = {
  issue: string;
  firstValue: string;
  secondValue: string;
  firstSource: string;
  secondSource: string;
};

export type OwnerReportStatus =
  | 'reported_install'
  | 'mixed_feedback'
  | 'conditional'
  | 'community_table'
  | 'suggested'
  | 'reported_mismatch';

export type OwnerReportAlternative = {
  brand: string;
  model: string;
  years: string;
  status: OwnerReportStatus;
  statusAr: string;
  statusEn: string;
  noteAr: string;
  noteEn: string;
};

export type OwnerReport = {
  id: string;
  family: string;
  category: string;
  relatedCategories: string[];
  photoCategory: string;
  nameAr: string;
  nameEn: string;
  models: string[];
  safetySensitive: boolean;
  hasConflict: boolean;
  summaryAr: string;
  summaryEn: string;
  cautionAr: string;
  cautionEn: string;
  partRefs: string[];
  alternatives: OwnerReportAlternative[];
};

export type FamilyConnection = {
  slug: string;
  nameEn: string;
  nameAr: string;
  sharedCount: number;
  examples: string[];
};

export type FamilyDatabase = {
  family: {
    id: string;
    slug: string;
    brand: string;
    brands?: string[];
    nameEn: string;
    nameAr: string;
    parentCompany: string;
    descriptionEn: string;
    descriptionAr: string;
    updatedAt: string;
    stats: {
      models: number;
      partGroups: number;
      replacements: number;
      uniqueDonors: number;
      donorsByRegion: Record<string, number>;
      systems: number;
      vehiclePhotos: number;
      partCategoryPhotos: number;
    };
  };
  systems: FamilySystem[];
  models: FamilyModel[];
  parts: FamilyPart[];
  discrepancies: FamilyDiscrepancy[];
};

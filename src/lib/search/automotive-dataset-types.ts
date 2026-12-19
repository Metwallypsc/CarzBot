export type CatalogLang = 'ar' | 'en';

export type OfflineVinInfo = {
  vin: string;
  format: 'iso3779' | 'jdm_frame';
  checkDigitValid: boolean | null;
  wmi: string | null;
  make: string | null;
  originCountry: string | null;
  modelYear: number | null;
  modelYearNote: string | null;
  epcSupported: boolean;
  epcBrandSlug: string | null;
  carzbotFamilySlug: string | null;
};

export type DecodedVehicle = {
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  engine: string | null;
  displacement: string | null;
  cylinders?: string | null;
  fuelType: string | null;
  transmission: string | null;
  driveType: string | null;
  bodyStyle: string | null;
  originCountry: string | null;
  plantCity?: string | null;
  plantCode: string | null;
};

export type EpcCatalogueGroup = {
  code: string;
  name: string;
  figureCount: number | null;
};

export type EpcDiagramPart = {
  callout: string | null;
  partNumber: string;
  name: string;
  quantity: string | null;
  fitmentStatus: 'vin-confirmed' | 'catalogue-candidate' | 'unknown';
  xPercent: number | null;
  yPercent: number | null;
};

export type EpcFigureSummary = {
  figureNumber: string;
  title: string;
  groupCode: string | null;
};

export type EpcFigureDetail = {
  region: string;
  groupCode: string;
  figureNumber: string;
  title: string;
  diagramUrl: string | null;
  parts: EpcDiagramPart[];
};

export type FluidSpecItem = {
  system: string;
  spec: string | null;
  viscosity: string | null;
  capacityMetric: string | null;
  capacityImperial: string | null;
  drainPlugTorque: string | null;
};

export type MaintenanceMilestone = {
  mileage: number | null;
  intervalMonths: number | null;
  items: string[];
};

export type VinLookupResult = {
  vin: string;
  format: 'iso3779' | 'jdm_frame';
  source: 'automotive_dataset' | 'nhtsa_vpic' | 'offline_wmi';
  liveApiConfigured: boolean;
  checkDigitValid: boolean | null;
  vehicle: DecodedVehicle;
  epc: {
    supported: boolean;
    brandSlug: string | null;
    catalogueRegion: string | null;
    catalogueGroupCode: string | null;
    language: CatalogLang;
    groups: EpcCatalogueGroup[];
    figures: EpcFigureSummary[];
  };
  fluids: FluidSpecItem[];
  maintenance: MaintenanceMilestone[];
  carzbotSearchQuery: string | null;
  carzbotFamilySlug: string | null;
  providerUrl: string;
};

export type OemCrossRefItem = {
  issuer: string;
  number: string;
  normalized: string;
};

export type OemAftermarketItem = {
  brand: string;
  mpn: string;
  normalized: string;
  category: string;
  dimensionsMm: number[] | null;
  sourceUrl: string | null;
  inRetailerStock: boolean;
};

export type OemVehicleFitment = {
  brand: string;
  model: string;
  years: string;
  engine: string | null;
};

export type OemSupplierOfferItem = {
  supplier: string;
  priceEgp: number | null;
  stock: string;
  mpn: string;
};

export type OemCompatiblesResponse = {
  query: string;
  normalizedPartNumber: string;
  found: boolean;
  responseTimeMs: number;
  partNameAr: string | null;
  partNameEn: string | null;
  category: string | null;
  dimensionsMm: number[] | null;
  oeCrossReferences: OemCrossRefItem[];
  aftermarketEquivalents: OemAftermarketItem[];
  compatibleVehicles: OemVehicleFitment[];
  supplierOffers: OemSupplierOfferItem[];
  inventoryFilter: {
    active: boolean;
    suppliedSkus: number;
    matchedSkus: string[];
    unstockedEquivalentsCount: number;
  };
};

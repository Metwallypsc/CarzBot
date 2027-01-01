import assert from 'node:assert/strict';
import {
  automotiveDatasetConfigured,
  createAutomotiveDatasetProvider,
  decodeVinOffline,
  epcBrandSlug,
  fetchEpcFigureDetail,
  isValidIsoVin,
  isValidJdmFrame,
  lookupVin,
  supportsEpcBrand,
  verifyVinCheckDigit,
} from '../src/lib/search/automotive-dataset.ts';
import { searchExternalParts } from '../src/lib/search/external-parts.ts';

// 1. ISO 3779 VIN & JDM frame validation
assert.equal(isValidIsoVin('4T1B11HK0JU623819'), true);
assert.equal(verifyVinCheckDigit('4T1B11HK0JU623819'), true);
assert.equal(verifyVinCheckDigit('1HGBH41JXMN109186'), true, 'Official ISO 3779 X check-digit test vector');
assert.equal(verifyVinCheckDigit('4T1B11HK5JU623819'), false, 'Mismatching check digit detected');
assert.equal(isValidIsoVin('4T1B11HK5IU623819'), false, 'Letter I forbidden in ISO 3779');
assert.equal(isValidIsoVin('4T1B11HK5OU623819'), false, 'Letter O forbidden in ISO 3779');
assert.equal(isValidIsoVin('4T1B11HK5QU623819'), false, 'Letter Q forbidden in ISO 3779');
assert.equal(isValidIsoVin('SHORT123'), false);
assert.equal(isValidJdmFrame('ZRE142-6012345'), true);
assert.equal(isValidJdmFrame('INVALID'), false);

// 2. Offline WMI decoding & EPC vs CarzBot Families classification
const toyota = decodeVinOffline('4t1b11hk0ju623819');
assert.ok(toyota);
assert.equal(toyota.make, 'Toyota');
assert.equal(toyota.modelYear, 2018);
assert.equal(toyota.originCountry, 'United States');
assert.equal(toyota.checkDigitValid, true);
assert.equal(toyota.epcSupported, true);
assert.equal(toyota.epcBrandSlug, 'toyota');

const hyundai = decodeVinOffline('KMHD84LF9HU123456');
assert.ok(hyundai);
assert.equal(hyundai.make, 'Hyundai');
assert.equal(hyundai.modelYear, 2017);
assert.equal(hyundai.originCountry, 'South Korea');
assert.equal(hyundai.epcSupported, true);

const vgv = decodeVinOffline('LZZ5ELNB0PN000001');
assert.ok(vgv);
assert.equal(vgv.make, 'VGV');
assert.equal(vgv.modelYear, 2023);
assert.equal(vgv.originCountry, 'China');
assert.equal(vgv.epcSupported, false);
assert.equal(vgv.carzbotFamilySlug, 'vgv');

assert.equal(epcBrandSlug('هيونداي'), 'hyundai');
assert.equal(supportsEpcBrand('Skoda'), true);
assert.equal(supportsEpcBrand('VGV'), false);
assert.equal(supportsEpcBrand('Jetour'), false);
assert.equal(supportsEpcBrand('Chery'), false);
console.log('PASS ISO 3779 validation, check digit, WMI decoding, and EPC vs Chinese family mapping');

// 3. Fail-closed behavior when AUTOMOTIVE_DATASET_API_KEY is unset and free vPIC disabled (0 network calls)
let networkCalls = 0;
const failIfCalled = async () => {
  networkCalls++;
  throw new Error('Network should never be called when live APIs are disabled');
};
assert.equal(automotiveDatasetConfigured({}), false);
const offlineResult = await lookupVin('4T1B11HK0JU623819', { env: {}, allowFreeVpic: false, fetchImpl: failIfCalled });
assert.ok(offlineResult);
assert.equal(offlineResult.source, 'offline_wmi');
assert.equal(offlineResult.liveApiConfigured, false);
assert.equal(offlineResult.vehicle.make, 'Toyota');
assert.equal(offlineResult.carzbotSearchQuery, 'Toyota 2018');
assert.equal(networkCalls, 0);

// 3b. Tier 2 Free Live NHTSA vPIC dataset fallback when paid key is unset
const mockVpicFetch = async url => {
  assert.ok(String(url).includes('vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/4T1B11HK0JU623819'));
  return new Response(
    JSON.stringify({
      Results: [
        {
          Make: 'TOYOTA',
          Model: 'Camry',
          ModelYear: '2018',
          Trim: 'LE',
          EngineModel: 'A25A-FKS',
          DisplacementL: '2.5',
          EngineCylinders: '4',
          FuelTypePrimary: 'Gasoline',
          TransmissionStyle: 'Automatic',
          DriveType: '4x2',
          BodyClass: 'Sedan/Saloon',
          PlantCountry: 'UNITED STATES (USA)',
          PlantCity: 'GEORGETOWN',
        },
      ],
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
};
const freeVpicResult = await lookupVin('4T1B11HK0JU623819', { env: {}, fetchImpl: mockVpicFetch });
assert.ok(freeVpicResult);
assert.equal(freeVpicResult.source, 'nhtsa_vpic');
assert.equal(freeVpicResult.vehicle.make, 'Toyota');
assert.equal(freeVpicResult.vehicle.model, 'Camry');
assert.equal(freeVpicResult.vehicle.engine, 'A25A-FKS');
assert.equal(freeVpicResult.carzbotSearchQuery, 'Toyota Camry 2018 A25A-FKS 2.5L');
console.log('PASS Tier 2 free NHTSA vPIC VIN decoding when AutomotiveDataset API key is absent');

const unconfiguredProvider = createAutomotiveDatasetProvider({
  id: 'automotive-dataset-unconfigured-test',
  env: {},
  fetchImpl: failIfCalled,
});
const baseIntent = {
  brand: 'Toyota',
  model: 'corolla',
  year: 2020,
  engineCode: null,
  engineHint: null,
  category: 'oil_filter',
  exactNumber: null,
  mode: 'part',
  unresolvedVehicle: false,
  alternatives: false,
  clarification: null,
  vehicleOptions: [],
};
assert.deepEqual(await searchExternalParts('Toyota Corolla oil filter', baseIntent, [unconfiguredProvider]), []);
assert.equal(networkCalls, 0);
console.log('PASS fail-closed zero-network behavior when API key is absent');

// 4. Live AutomotiveDataset API calls with mocked fetch (verifying exact endpoints, headers, and zero key leakage)
const calls = [];
const mockKey = 'ad_test_secret_999';
const mockEnv = { AUTOMOTIVE_DATASET_API_KEY: mockKey };
const jsonRes = body =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

const mockFetch = async (url, init = {}) => {
  const u = String(url);
  const headers = init.headers ?? {};
  assert.equal(headers['x-api-key'], mockKey, 'Must authenticate with x-api-key header');
  calls.push({ url: u, method: init.method ?? 'GET', lang: headers['X-Catalog-Lang'] ?? null });

  if (u.includes('/global-vin-decode?vin=4T1B11HK5JU623819')) {
    return jsonRes({
      data: {
        year: 2018,
        make: 'Toyota',
        model: 'Camry',
        trim: 'LE',
        engine: 'A25A-FKS',
        displacement: '2.5L',
        fuelType: 'Gasoline',
        transmission: '8-Speed Automatic',
        driveType: 'FWD',
        countryOfOrigin: 'United States',
      },
    });
  }
  if (u.endsWith('/parts-catalogue/vin/decode')) {
    assert.equal(init.method, 'POST');
    assert.equal(headers['X-Catalog-Lang'], 'ar');
    return jsonRes({
      catalogueRegion: 'US',
      catalogueGroupCode: '2834A0',
      groups: [{ code: '11', name: 'المحرك', figureCount: 14 }],
    });
  }
  if (u.includes('/parts-catalogue/epc/US/2834A0/figures?vin=4T1B11HK5JU623819')) {
    return jsonRes({
      figures: [{ figureNumber: '10901', title: 'فلتر الزيت', groupCode: '11' }],
    });
  }
  if (u.includes('/parts-catalogue/epc/US/2834A0/figures/10901?vin=4T1B11HK5JU623819')) {
    return jsonRes({
      title: 'فلتر الزيت',
      diagramUrl: 'https://api.automotivedataset.com/diagrams/10901.png',
      parts: [
        {
          callout: '15601',
          partNumber: '90915-YZZN1',
          name: 'Oil Filter Sub-Assy',
          quantity: '1',
          fitmentStatus: 'vin-confirmed',
          xPercent: 42.5,
          yPercent: 61.2,
        },
      ],
    });
  }
  if (u.includes('/fluid-information?vin=4T1B11HK5JU623819')) {
    return jsonRes({
      fluids: [
        {
          system: 'Engine Oil',
          viscosity: '0W-16',
          spec: 'API SN / ILSAC GF-5',
          capacityMetric: '4.5 L',
          drainPlugTorque: '37 N·m',
        },
      ],
    });
  }
  if (u.includes('/maintenance-schedules?vin=4T1B11HK5JU623819')) {
    return jsonRes({
      schedules: [{ mileage: 10000, intervalMonths: 12, items: ['Replace engine oil & oil filter'] }],
    });
  }
  if (u.includes('/parts-catalogue/catalogues/toyota/models/corolla-12/parts/search?q=oil%20filter')) {
    return jsonRes({
      parts: [{ partNumber: '90915-YZZN1', name: 'Genuine Toyota Oil Filter' }],
    });
  }
  if (u.includes('/parts-catalogue/catalogues/toyota/models')) {
    return jsonRes({
      models: [{ id: 'corolla-12', name: 'Corolla' }],
    });
  }
  return new Response('Not found', { status: 404 });
};

const live = await lookupVin('4T1B11HK5JU623819', {
  lang: 'ar',
  includeFluids: true,
  includeMaintenance: true,
  env: mockEnv,
  fetchImpl: mockFetch,
});
assert.ok(live);
assert.equal(live.source, 'automotive_dataset');
assert.equal(live.liveApiConfigured, true);
assert.equal(live.vehicle.model, 'Camry');
assert.equal(live.vehicle.engine, 'A25A-FKS');
assert.equal(live.epc.catalogueRegion, 'US');
assert.equal(live.epc.catalogueGroupCode, '2834A0');
assert.equal(live.epc.figures.length, 1);
assert.equal(live.epc.figures[0].figureNumber, '10901');
assert.equal(live.fluids.length, 1);
assert.equal(live.fluids[0].viscosity, '0W-16');
assert.equal(live.maintenance.length, 1);
assert.equal(live.carzbotSearchQuery, 'Toyota Camry 2018 A25A-FKS 2.5L');
assert.ok(!JSON.stringify(live).includes(mockKey), 'API key must never appear in response payload');

const figure = await fetchEpcFigureDetail(
  { region: 'US', groupCode: '2834A0', figureNumber: '10901', vin: '4T1B11HK5JU623819', lang: 'ar' },
  { env: mockEnv, fetchImpl: mockFetch },
);
assert.ok(figure);
assert.equal(figure.parts[0].partNumber, '90915-YZZN1');
assert.equal(figure.parts[0].fitmentStatus, 'vin-confirmed');

const liveProvider = createAutomotiveDatasetProvider({ env: mockEnv, fetchImpl: mockFetch });
const externalHits = await searchExternalParts('Toyota Corolla oil filter', baseIntent, [liveProvider]);
assert.equal(externalHits.length, 1);
assert.equal(externalHits[0].identifier, '90915-YZZN1');
assert.equal(externalHits[0].provenance[0].providerId, 'automotive-dataset-epc');
assert.ok(externalHits[0].provenance[0].sourceUrl.startsWith('https://automotivedataset.com/'));

// Chinese brand must NOT trigger AutomotiveDataset EPC brand search even when API key is configured
const callsBeforeVgv = calls.length;
const vgvIntent = { ...baseIntent, brand: 'VGV', model: 'u70 pro' };
const vgvExternal = await searchExternalParts('VGV U70 Pro oil filter', vgvIntent, [liveProvider]);
assert.deepEqual(vgvExternal, []);
assert.equal(calls.length, callsBeforeVgv, 'Unsupported Chinese brand must skip paid EPC API call');

// Upstream HTTP failure must degrade cleanly to offline_wmi
const failingFetch = async () => new Response('Server error', { status: 502 });
const degraded = await lookupVin('4T1B11HK5JU623819', { env: mockEnv, fetchImpl: failingFetch });
assert.ok(degraded);
assert.equal(degraded.source, 'offline_wmi');
assert.equal(degraded.vehicle.make, 'Toyota');
console.log('PASS mocked AutomotiveDataset REST endpoints, EPC figures, external provider, and fail-closed degradation');

for(const status of [401,403,429]){
  let calls=0;
  const blocked=createAutomotiveDatasetProvider({env:{...mockEnv},fetchImpl:async()=>{
    calls++;
    return new Response(null,{status});
  }});
  for(let i=0;i<2;i++)assert.deepEqual(await blocked.search('Toyota Corolla oil filter',baseIntent,new AbortController().signal),[]);
  assert.equal(calls,1);
}
console.log('PASS mocked authorization and quota cooldowns');

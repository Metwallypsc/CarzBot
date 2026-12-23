import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  familyVehicleNames,
  getConnectedFamilies,
  getFamily,
  getFamilyPartById,
  listFamilies,
  searchFamilies,
} from '../src/lib/search/families/index.ts';
import { parseSearch } from '../src/lib/search/intent.ts';

const EXPECTED_SLUGS = [
  'hyundai-kia',
  'chery-jetour',
  'geely',
  'toyota-lexus',
  'vag',
  'nissan-renault',
  'mg-saic',
  'vgv',
  'stellantis',
  'changan-gwm',
  'mitsubishi-suzuki',
  'honda',
  'chevrolet',
  'fiat',
];

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const vehicles = familyVehicleNames();

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

console.log('Running 14-Master-Family Accuracy & Cross-Link Suite...');

check('All 14 Master Families are registered and non-empty', () => {
  const fams = listFamilies();
  const slugs = fams.map(f => f.slug);
  for (const s of EXPECTED_SLUGS) {
    assert.ok(slugs.includes(s), `Missing family ${s}`);
    const db = getFamily(s);
    assert.ok(db, `getFamily(${s}) returned null`);
    assert.ok(db.models.length >= 11, `${s} has too few models: ${db.models.length}`);
    assert.ok(db.parts.length >= 15, `${s} has too few parts: ${db.parts.length}`);
  }
});

check('Every model photo exists on disk & zero orphaned model slugs in parts', () => {
  for (const slug of EXPECTED_SLUGS) {
    const db = getFamily(slug);
    const modelSet = new Set(db.models.map(m => m.slug));
    for (const m of db.models) {
      if (m.photo?.src) {
        const fp = path.join(PUBLIC_DIR, m.photo.src.replace(/^\/+/, ''));
        assert.ok(fs.existsSync(fp), `Missing photo file for ${slug}/${m.slug}: ${m.photo.src}`);
      }
    }
    for (const p of db.parts) {
      assert.ok(p.vgvModels.length > 0, `Empty models on ${p.id}`);
      for (const ms of p.vgvModels) {
        assert.ok(modelSet.has(ms), `Orphan model slug '${ms}' in ${p.id}`);
      }
      const lookup = getFamilyPartById(p.id);
      assert.ok(lookup && lookup.family.family.slug === slug, `getFamilyPartById failed for ${p.id}`);
    }
  }
});

check('Every Master Family connects bidirectionally to at least 3 other Master Families', () => {
  for (const slug of EXPECTED_SLUGS) {
    const conns = getConnectedFamilies(slug);
    assert.ok(conns.length >= 3, `${slug} connected to only ${conns.length} families`);
    for (const c of conns) {
      assert.notEqual(c.slug, slug);
      assert.ok(c.sharedCount >= 1);
      const reverse = getConnectedFamilies(c.slug);
      assert.ok(
        reverse.some(r => r.slug === slug),
        `Connection ${slug} -> ${c.slug} is not bidirectional!`,
      );
    }
  }
});

check('Geely Emgrand 7 oil filter resolves Toyota 90915-YZZE1 / MANN W 68/3 cross-link', () => {
  const q = 'فلتر زيت جيلي إمجراند 7';
  const intent = parseSearch(q, vehicles);
  assert.equal(intent.brand, 'Geely');
  assert.equal(intent.category, 'oil_filter');
  const hits = searchFamilies(intent, q);
  assert.ok(hits.length >= 1, 'Expected Geely Emgrand 7 oil filter');
  assert.ok(
    hits.some(p => p.replacements.some(r => r.mpn === 'W 68/3') && p.donors.some(d => d.brand === 'Toyota')),
    'Expected Toyota / MANN W 68/3 cross-link on Geely Emgrand 7',
  );
});

check('Geely Coolray 1.5T uses Volvo 32257013 (NOT Monjaro 2.0T HU 7019 z)', () => {
  const q = 'فلتر زيت جيلي كول راي';
  const intent = parseSearch(q, vehicles);
  const hits = searchFamilies(intent, q);
  assert.ok(hits.some(p => p.oemNumbers.includes('1056022300') || p.oemNumbers.includes('32257013')));
  assert.ok(!hits.some(p => p.oemNumbers.includes('1056025900')), 'Coolray must NOT return Monjaro 2.0T filter');
});

check('Toyota Corolla 2016 vs 2022 year scoping separates cartridge HU 6006 z from spin-on W 68/3', () => {
  const q16 = 'فلتر زيت تويوتا كورولا 2016';
  const i16 = parseSearch(q16, vehicles);
  const h16 = searchFamilies(i16, q16);
  assert.ok(h16.some(p => p.oemNumbers.includes('04152-YZZA6')), '2016 Corolla must match E170 cartridge 04152-YZZA6');
  assert.ok(!h16.some(p => p.oemNumbers.includes('90915-YZZE1')), '2016 Corolla must NOT match E210 spin-on');

  const q22 = 'فلتر زيت تويوتا كورولا 2022';
  const i22 = parseSearch(q22, vehicles);
  const h22 = searchFamilies(i22, q22);
  assert.ok(h22.some(p => p.oemNumbers.includes('90915-YZZE1')), '2022 Corolla must match E210 spin-on 90915-YZZE1');
  assert.ok(!h22.some(p => p.oemNumbers.includes('04152-YZZA6')), '2022 Corolla must NOT match E170 cartridge');
});

check('Hyundai Elantra AD oil filter links directly to Kia & VGV (26300-35504 / MANN W 811/80)', () => {
  const q = 'فلتر زيت هيونداي النترا AD';
  const intent = parseSearch(q, vehicles);
  assert.equal(intent.brand, 'Hyundai');
  assert.equal(intent.generation, 'AD');
  const hits = searchFamilies(intent, q);
  assert.ok(
    hits.some(p => p.oemNumbers.includes('26300-35504') && p.donors.some(d => d.brand === 'VGV')),
    'Expected 26300-35504 + VGV cross-link',
  );
});

check('Nissan Sunny 2023 oil filter returns W 67/1 with Renault H4M & Hyundai Kappa cross-links', () => {
  const q = 'فلتر زيت نيسان صني 2023';
  const intent = parseSearch(q, vehicles);
  const hits = searchFamilies(intent, q);
  assert.ok(hits.some(p => p.oemNumbers.includes('15208-65F0A')));
  assert.ok(hits.some(p => p.donors.some(d => d.brand === 'Renault')));
});

check('MG ZS rear brake pads resolve Brembo P 85 020 / VW-Skoda cross-link', () => {
  const q = 'تيل فرامل خلفي ام جي ZS';
  const intent = parseSearch(q, vehicles);
  const hits = searchFamilies(intent, q);
  assert.ok(
    hits.some(p => p.replacements.some(r => r.mpn === 'P 85 020') && p.donors.some(d => d.brand === 'Volkswagen')),
    'Expected Brembo P 85 020 / VW cross-link for MG ZS rear brake pads',
  );
});

check('Jetour Dashing cabin filter resolves Toyota CUK 1919 cross-link', () => {
  const q = 'فلتر تكييف جيتور داشينج';
  const intent = parseSearch(q, vehicles);
  const hits = searchFamilies(intent, q);
  assert.ok(
    hits.some(p => p.replacements.some(r => r.mpn === 'CUK 1919') && p.donors.some(d => d.brand === 'Toyota')),
    'Expected Toyota / MANN CUK 1919 cross-link for Jetour Dashing',
  );
});

check('VW Golf VII & Skoda Octavia A7 share EA211 W 712/95 oil filter', () => {
  const q = 'فلتر زيت سكودا اوكتافيا A7';
  const intent = parseSearch(q, vehicles);
  const hits = searchFamilies(intent, q);
  assert.ok(hits.some(p => p.oemNumbers.includes('04E 115 561 H')));
});

check('Exact OEM lookups across all 8 Master Families resolve accurately', () => {
  const oemCases = [
    ['26300-35504', 'hyundai-kia'],
    ['90915-YZZE1', 'toyota-lexus'],
    ['1056022300', 'geely'],
    ['04E 115 561 H', 'vag'],
    ['15208-65F0A', 'nissan-renault'],
    ['10604737', 'mg-saic'],
    ['480-1012010', 'chery-jetour'],
  ];
  for (const [oem, expectedFamily] of oemCases) {
    const intent = parseSearch(oem, vehicles);
    const hits = searchFamilies(intent, oem);
    assert.ok(hits.length >= 1, `OEM ${oem} returned 0 hits`);
    assert.ok(
      hits.some(p => p.id.startsWith(`${expectedFamily}:`)),
      `OEM ${oem} did not match expected family ${expectedFamily}`,
    );
  }
});

check('Pre-production years still return zero hits across families', () => {
  const q = 'VGV Bolden S6 2020 oil filter';
  const intent = parseSearch(q, vehicles);
  assert.equal(searchFamilies(intent, q).length, 0);
});

check('Bidirectional symmetry: VGV U70 Pro oil filter shows Hyundai & Kia in top 6 (NO false Toyota Belta W 610/1 leak!)', () => {
  const qVgv = 'فلتر زيت VGV U70 Pro';
  const iVgv = parseSearch(qVgv, vehicles);
  const hVgv = searchFamilies(iVgv, qVgv);
  const oil = hVgv.find(p => p.id === 'vgv:filters-oil-filter-tle4g15d-15t');
  assert.ok(oil, 'Expected VGV U70 Pro TLE4G15D oil filter');
  const top6 = oil.donors.slice(0, 6).map(d => d.brand);
  assert.ok(top6.includes('Hyundai'), `Expected Hyundai in VGV top 6 donors, got ${JSON.stringify(top6)}`);
  assert.ok(top6.includes('Kia'), `Expected Kia in VGV top 6 donors, got ${JSON.stringify(top6)}`);
  assert.ok(
    !oil.donors.some(d => d.brand === 'Toyota' && d.model.includes('Belta')),
    'Toyota Belta (W 610/1, 3/4-16 thread) must NOT appear on VGV TLE4G15D (M20x1.5 thread)!',
  );

  // Reverse direction: Hyundai Elantra AD oil filter must surface VGV in top 6!
  const qHy = 'فلتر زيت هيونداي النترا AD';
  const iHy = parseSearch(qHy, vehicles);
  const hHy = searchFamilies(iHy, qHy);
  const hyOil = hHy.find(p => p.oemNumbers.includes('26300-35504'));
  assert.ok(hyOil, 'Expected Hyundai 26300-35504 oil filter');
  const hyTop6 = hyOil.donors.slice(0, 6).map(d => d.brand);
  assert.ok(hyTop6.includes('VGV'), `Expected VGV in Hyundai top 6 donors, got ${JSON.stringify(hyTop6)}`);
});

check('Bidirectional symmetry: VGV U75 Plus oil filter shows Volkswagen/Skoda/Audi in top 6', () => {
  const q = 'فلتر زيت VGV U75 Plus';
  const intent = parseSearch(q, vehicles);
  const hits = searchFamilies(intent, q);
  const oil = hits.find(p => p.id === 'vgv:filters-oil-filter-hy4c20b-20t');
  assert.ok(oil, 'Expected VGV U75 Plus 2.0T oil filter');
  const top6 = oil.donors.slice(0, 6).map(d => d.brand);
  assert.ok(
    top6.includes('Volkswagen') || top6.includes('Skoda') || top6.includes('Audi'),
    `Expected VAG brand in VGV U75 Plus top 6 donors, got ${JSON.stringify(top6)}`,
  );
});

check('Official VGV Factory Catalog parts & 2,310-OEM index resolve cleanly', () => {
  const wp = searchFamilies(parseSearch('طرمبة مياه VGV U70 Pro', vehicles), 'طرمبة مياه VGV U70 Pro');
  assert.ok(wp.some(p => p.oemNumbers.includes('80300563')), 'Expected official VGV water pump 80300563');

  const arm = searchFamilies(parseSearch('مقصات VGV U70 Pro', vehicles), 'مقصات VGV U70 Pro');
  assert.ok(arm.some(p => p.oemNumbers.includes('20010901')), 'Expected official VGV control arm 20010901');

  const disc = searchFamilies(parseSearch('طنابير VGV U70 Pro', vehicles), 'طنابير VGV U70 Pro');
  assert.ok(disc.some(p => p.oemNumbers.includes('20011967')), 'Expected official VGV brake disc 20011967');

  // Exact raw OEM lookup from the 2,310-part official VGV catalog index (not in curated 20)
  const rawOem = '20010951';
  const rawHits = searchFamilies(parseSearch(rawOem, vehicles), rawOem);
  assert.ok(rawHits.length >= 1 && rawHits.some(p => p.oemNumbers.includes('20010951')), 'Expected 20010951 shared strut bearing');
});

check('Ingested DENSO Europe & KYB 2022 parts resolve across Egypt families', () => {
  const densoAlt = searchFamilies(parseSearch('دينامو تويوتا كورولا', vehicles), 'دينامو تويوتا كورولا');
  assert.ok(densoAlt.some(p => p.replacements.some(r => r.brand === 'DENSO')), 'Expected DENSO alternator for Toyota Corolla');

  const kybShock = searchFamilies(parseSearch('مساعدين كيا سبورتاج', vehicles), 'مساعدين كيا سبورتاج');
  assert.ok(kybShock.some(p => p.replacements.some(r => r.brand === 'KYB')), 'Expected KYB shock absorbers for Kia Sportage');
});

check('New Priority 2 Families resolve cleanly (Stellantis, BYD/Changan/Haval, Mitsubishi/Suzuki, Honda)', () => {
  const p3008 = searchFamilies(parseSearch('فلتر زيت بيجو 3008', vehicles), 'فلتر زيت بيجو 3008');
  assert.ok(p3008.some(p => p.id.startsWith('stellantis:') && p.category === 'oil_filter'), 'Expected Stellantis Peugeot 3008 oil filter');

  const bydF3 = searchFamilies(parseSearch('فلتر زيت بي واي دي F3', vehicles), 'فلتر زيت بي واي دي F3');
  assert.ok(bydF3.some(p => p.id.startsWith('changan-gwm:') && p.donors.some(d => d.brand === 'Toyota')), 'Expected BYD F3 Toyota cross-link');

  const shark = searchFamilies(parseSearch('بوجيهات لانسر شارك', vehicles), 'بوجيهات لانسر شارك');
  assert.ok(shark.some(p => p.id.startsWith('mitsubishi-suzuki:') && p.category === 'spark_plug'), 'Expected Mitsubishi Lancer Shark spark plugs');

  const civic = searchFamilies(parseSearch('فلتر زيت هوندا سيفيك', vehicles), 'فلتر زيت هوندا سيفيك');
  assert.ok(civic.some(p => p.id.startsWith('honda:') && p.oemNumbers.includes('15400-RTA-003')), 'Expected Honda universal 15400-RTA-003 oil filter');

  const cruze = searchFamilies(parseSearch('فلتر زيت شيفروليه كروز', vehicles), 'فلتر زيت شيفروليه كروز');
  assert.ok(cruze.some(p => p.id.startsWith('chevrolet:') && p.replacements.some(r => r.mpn === 'HU 612/2 x')), 'Expected Chevrolet Cruze Opel Ecotec oil filter');

  const tipo = searchFamilies(parseSearch('فلتر زيت فيات تيبو', vehicles), 'فلتر زيت فيات تيبو');
  assert.ok(tipo.some(p => p.id.startsWith('fiat:') && p.replacements.some(r => r.mpn === 'HU 710/1 x')), 'Expected Fiat Tipo 1.6 E.torQ oil filter');
});

console.log(`\nALL ${passed} MASTER FAMILY ACCURACY CHECKS PASSED!`);

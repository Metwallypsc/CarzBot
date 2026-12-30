/**
 * Transparent Egyptian aftermarket indicative price reference bands (EGP, Dec 2026).
 * Displayed ONLY when no live merchant quote exists in `carzbot_supplier_offers` yet,
 * and ALWAYS labeled clearly as an indicative market reference ("سعر استرشادي في السوق المصري")
 * rather than a live merchant listing.
 */
export type EgyptPriceBand = {
  minEgp: number;
  maxEgp: number;
  unitAr: string;
  unitEn: string;
  asOfAr: string;
  asOfEn: string;
};

const BANDS: Readonly<Record<string, Omit<EgyptPriceBand, 'asOfAr' | 'asOfEn'>>> = {
  oil_filter: { minEgp: 220, maxEgp: 650, unitAr: 'للقطعة', unitEn: 'per unit' },
  air_filter: { minEgp: 250, maxEgp: 780, unitAr: 'للقطعة', unitEn: 'per unit' },
  cabin_filter: { minEgp: 240, maxEgp: 850, unitAr: 'للقطعة', unitEn: 'per unit' },
  fuel_filter: { minEgp: 350, maxEgp: 1400, unitAr: 'للقطعة', unitEn: 'per unit' },
  spark_plug: { minEgp: 650, maxEgp: 2400, unitAr: 'لطقم 4 بوجيهات', unitEn: 'per set of 4' },
  ignition_coil: { minEgp: 950, maxEgp: 2800, unitAr: 'للموبينة', unitEn: 'per coil' },
  brake_pad: { minEgp: 950, maxEgp: 3400, unitAr: 'لطقم تيل', unitEn: 'per axle set' },
  brake_disc: { minEgp: 2400, maxEgp: 6800, unitAr: 'لجوز الطنابير', unitEn: 'per pair' },
  shock_absorber: { minEgp: 2800, maxEgp: 8200, unitAr: 'لجوز المساعدين', unitEn: 'per pair' },
  coil_spring: { minEgp: 2200, maxEgp: 5600, unitAr: 'لجوز السوست', unitEn: 'per pair' },
  water_pump: { minEgp: 1200, maxEgp: 3900, unitAr: 'للطرمبة', unitEn: 'per pump' },
  timing_belt: { minEgp: 1400, maxEgp: 4800, unitAr: 'لطقم الكاتينة', unitEn: 'per kit' },
  timing_chain: { minEgp: 2800, maxEgp: 7500, unitAr: 'لطقم الكاتينة', unitEn: 'per kit' },
  drive_belt: { minEgp: 380, maxEgp: 1250, unitAr: 'للسير', unitEn: 'per belt' },
  belt: { minEgp: 380, maxEgp: 1250, unitAr: 'للسير', unitEn: 'per belt' },
  clutch_kit: { minEgp: 3400, maxEgp: 8800, unitAr: 'لطقم الدبرياج', unitEn: 'per kit' },
  wheel_bearing: { minEgp: 950, maxEgp: 2900, unitAr: 'للبِلية / الصرة', unitEn: 'per bearing/hub' },
  control_arm: { minEgp: 1150, maxEgp: 3400, unitAr: 'للمقص', unitEn: 'per arm' },
  cv_joint: { minEgp: 950, maxEgp: 2800, unitAr: 'للكوبلن', unitEn: 'per joint' },
  stabilizer_link: { minEgp: 350, maxEgp: 1100, unitAr: 'لمسمار الميزان', unitEn: 'per link' },
  tie_rod: { minEgp: 450, maxEgp: 1350, unitAr: 'لتيش / بارة', unitEn: 'per end' },
  thermostat: { minEgp: 550, maxEgp: 1900, unitAr: 'للثرموستات', unitEn: 'per thermostat' },
  radiator: { minEgp: 2600, maxEgp: 6800, unitAr: 'للردياتير', unitEn: 'per radiator' },
  oxygen_sensor: { minEgp: 1400, maxEgp: 4200, unitAr: 'للحساس', unitEn: 'per sensor' },
  wiper: { minEgp: 350, maxEgp: 1150, unitAr: 'لجوز المساحات', unitEn: 'per pair' },
  battery: { minEgp: 3200, maxEgp: 6200, unitAr: 'للبطارية', unitEn: 'per battery' },
  transmission_fluid: { minEgp: 650, maxEgp: 2200, unitAr: 'للجالون / الفلتر', unitEn: 'per fluid/filter' },
};

export function getEgyptReferencePriceBand(category: string): EgyptPriceBand | null {
  const b = BANDS[category];
  if (!b) return null;
  return {
    ...b,
    asOfAr: 'ديسمبر 2026',
    asOfEn: 'Dec 2026',
  };
}

import partPhotosData from './part-photos.json';
import type { PhotoCredit } from './families/types';

const PART_PHOTOS = partPhotosData as Record<string, PhotoCredit>;

const CATEGORY_PHOTO_ALIAS: Record<string, string> = {
  drive_belt_tensioner: 'drive_belt',
  belt: 'drive_belt',
  starter: 'starter_motor',
  drain_plug_seal: 'oil_filter',
  drain_plug: 'oil_filter',
  copper_gasket: 'oil_filter',
  filter_element: 'oil_filter',
  transmission_filter: 'oil_filter',
  hv_battery_filter: 'cabin_filter',
  clutch_disc: 'clutch_kit',
  tie_rod: 'stabilizer_link',
  brake_caliper: 'brake_pad',
  abs_sensor: 'brake_disc',
  catalyst_bracket: 'catalytic_converter',
  gpr_assembly: 'catalytic_converter',
  key_battery: 'battery',
  fog_bulb: 'headlamp_bulb',
  indicator_bulb: 'headlamp_bulb',
  rear_indicator_bulb: 'headlamp_bulb',
  reverse_bulb: 'headlamp_bulb',
  rear_fog_bulb: 'headlamp_bulb',
  plate_bulb: 'headlamp_bulb',
  upper_stop_bulb: 'headlamp_bulb',
  boot_bulb: 'headlamp_bulb',
  headlamp: 'headlamp_bulb',
  tail_lamp: 'headlamp_bulb',
  daytime_running_light: 'headlamp_bulb',
  brake_fluid: 'transmission_fluid',
  coolant_fluid: 'transmission_fluid',
  service_fluids: 'transmission_fluid',
  engine_sensor: 'oxygen_sensor',
  coolant_sensor: 'thermostat',
  fuel_injector: 'fuel_filter',
  fuel_pump: 'fuel_filter',
  radiator: 'condenser',
  intercooler: 'condenser',
  cooling_fan: 'water_pump',
  ac_compressor: 'alternator',
  turbocharger: 'timing_chain',
  head_gasket: 'timing_chain',
  piston_ring: 'timing_chain',
  engine_valves: 'timing_chain',
  engine_mount: 'control_arm',
  cv_joint: 'wheel_bearing',
  steering_rack: 'stabilizer_link',
  crank_cam_sensor: 'oxygen_sensor',
  driveshaft: 'wheel_bearing',
  body_panel: 'wiper',
  bumper: 'wiper',
  door_assembly: 'wiper',
  fender: 'wiper',
};

export function getPartCategoryPhoto(category: string, hintText?: string): PhotoCredit | null {
  if (!category) return null;
  // Distinguish paper cartridge oil filter inserts (HU *, OX *, cartridge, حشو ورق) from spin-on metal canisters
  if (category === 'oil_filter' || category === 'oil_filter_cartridge' || category === 'filter_element') {
    const hint = (hintText || '').toLowerCase();
    const isCartridge =
      category === 'oil_filter_cartridge' || category === 'filter_element' ||
      /\b(?:hu\s*\d+[a-z]*|ox\s*\d+[a-z]*|ch\s*\d{4,}[a-z]*|cartridge|insert|element|ecofilter|paper\s*filter)\b/i.test(hint) ||
      /(?:حشو|ورق|كارتريدج|كرتريدج)/.test(hint);
    if (isCartridge) {
      return PART_PHOTOS.oil_filter_cartridge ?? null;
    }
  }
  if (PART_PHOTOS[category]) return PART_PHOTOS[category];
  const mapped = CATEGORY_PHOTO_ALIAS[category];
  return mapped ? PART_PHOTOS[mapped] ?? null : null;
}

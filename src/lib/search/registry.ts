import 'server-only';
import { getV2Sql } from '@/lib/v2-db';
import { canonicalBrand, knownBrands, modelForMake, nameSelector, norm, queryText, type VehicleName } from './intent';
import type { VehicleInfo } from './vehicle-types';

type Model = VehicleName & { photo?: VehicleInfo['photo']; providers: string[]; years: VehicleInfo['years'] };
// Matching may use a base model. Directory identity must preserve trim and generation.
export function identityKey(v: VehicleName) {
  const generation = v.model.match(/\(([^)]+)\)\s*$/u)?.[1];
  return norm(canonicalBrand(v.brand)) + '|' + modelForMake(v.brand, v.model) +
    (generation ? '|' + norm(generation) : '');
}

const vgvLabels = [
  'U70', 'U70 Pro', 'U70 Plus', 'U70P Plus', 'U70 Pro Plus', 'U75', 'U75 Plus', 'TX7', 'VX7',
  'Bolden S6', 'Bolden S7', 'Bolden S9', 'Bolden Commercial', 'Bolden Passenger', 'Bolden Off-Road', 'F16',
];

function directory(models: Model[]) {
  const seen = new Set(models.map(identityKey));
  for (const model of vgvLabels) {
    const label = { brand: 'VGV', model };
    if (!seen.has(identityKey(label))) models.push({ ...label, providers: [], years: [] });
  }
  const lookup = new Map(models.map(m => [identityKey(m), m]));
  const select = nameSelector(models);
  return {
    models,
    find: (vehicle: VehicleName) => lookup.get(identityKey(vehicle)),
    candidates(q: string) {
      const text = ' ' + queryText(q) + ' ';
      const makes = new Set(Array.from(knownBrands).filter(([alias]) => text.includes(' ' + alias + ' ')).map(([, name]) => name));
      return select(q).filter(v => text.includes(' ' + norm(v.brand) + ' ') ||
        makes.has(v.brand) ||
        (/\p{L}/u.test(v.model) && norm(v.model).length >= 4 && !/^(air|oil|parts|filter|filters|cabin|fuel|engine|model|plus|pro|sport|cross|one|city|car|left|right|mini|front|rear)$/i.test(v.model)));
    },
  };
}

type Directory = ReturnType<typeof directory>;
let current: Directory | undefined;
let until = 0;
let pending: Promise<Directory> | undefined;

async function load() {
  const v2 = getV2Sql();
  if (!v2) return directory([]);
  const rows = (await v2`
    SELECT ev.brand_en AS brand, ev.model_en AS model, ev.photo_url, ev.years_label
    FROM carzbot_v2.egypt_vehicles ev
    JOIN carzbot_v2.families f ON f.slug = ev.family_slug
    WHERE ev.active = TRUE AND f.active = TRUE AND ev.sold_in_egypt
    ORDER BY ev.egypt_popularity DESC, ev.brand_en, ev.model_en
  `) as unknown as Array<{ brand: string; model: string; photo_url: string | null; years_label: string | null }>;

  return directory(
    rows.map(r => ({
      brand: String(r.brand),
      model: String(r.model),
      photo: r.photo_url
        ? { src: r.photo_url, source: r.photo_url, author: '', license: '', licenseUrl: '' }
        : undefined,
      providers: ['carzbot_v2'],
      years: [],
    })),
  );
}

export async function registry() {
  if (current && Date.now() < until) return current;
  return pending ??= load().then(value => {
    until = Date.now() + 300_000;
    return current = value;
  }).catch(() => {
    console.warn('Vehicle directory unavailable');
    until = Date.now() + 15_000;
    return current ??= directory([]);
  }).finally(() => { pending = undefined; });
}

export function enrichVehicle(info: VehicleInfo, model?: Model) {
  if (!model) return info;
  const years = new Map([...info.years, ...model.years].map(y => [y.origin + y.year, y]));
  return { ...info, photo: info.photo ?? model.photo, model: identityKey(model) === 'volkswagen|golf vii' ? 'Golf VII' : model.model, providers: model.providers, years: [...years.values()].sort((a, b) => b.year - a.year) };
}

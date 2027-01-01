import { normalizeArabic } from './search/normalize';
import { damerauDistance } from './search/fuzzy';

export type Car = {
  id: string;
  brand: string;
  model: string;
  arabic: string;
  family: string;
  first: number;
  last: number;
  years: string;
  engines: string[];
  power: string;
  generation: string;
};

export const brandArabic: Record<string, string> = {
  'Alfa Romeo': 'ألفا روميو',
  Audi: 'أودي',
  BAIC: 'بايك',
  BYD: 'بي واي دي',
  Changan: 'شانجان',
  Chery: 'شيري',
  Chevrolet: 'شيفروليه',
  Citroën: 'ستروين',
  Fiat: 'فيات',
  Geely: 'جيلي',
  Haval: 'هافال',
  Honda: 'هوندا',
  Hyundai: 'هيونداي',
  Jetour: 'جيتور',
  Kia: 'كيا',
  Lexus: 'لكزس',
  MG: 'إم جي',
  Mitsubishi: 'ميتسوبيشي',
  Nissan: 'نيسان',
  OMODA: 'أومودا',
  Opel: 'أوبل',
  Peugeot: 'بيجو',
  Renault: 'رينو',
  SEAT: 'سيات',
  Skoda: 'سكودا',
  Suzuki: 'سوزوكي',
  Toyota: 'تويوتا',
  VGV: 'في جي في',
  Volkswagen: 'فولكس فاجن',
};

export function engineLabels(codes: string[] | null) {
  const clean = (codes ?? []).flatMap((entry) => {
    // Historical rows can contain Python dictionary representations instead of codes.
    const value = entry?.trim();
    if (!value) return [];
    if (!value.startsWith('{')) return [value];
    const code = value.match(/['"]code['"]\s*:\s*['"]([^'"]{1,120})['"]/u)?.[1]?.trim();
    return code ? [code] : [];
  });
  return [...new Set(clean)];
}

const normalize = (s: string) => normalizeArabic(s.normalize('NFKD').replace(/[\u0300-\u036f]/g, ''));
export function browseCars(cars: Car[], term: string, brand: string, year: string, order: string) {
  const terms = normalize(term).split(/\s+/).filter(Boolean);
  return cars
    .filter((c) => {
      if (brand && c.brand !== brand) return false;
      if (year && !(c.first <= +year && c.last >= +year)) return false;
      const text = normalize(
        [c.brand, brandArabic[c.brand], c.model, c.arabic, c.generation, ...c.engines].join(' '),
      );
      return terms.every(
        (t) =>
          text.includes(t) ||
          (t.length >= 5 &&
            !/\d/.test(t) &&
            text.split(/\s+/).some((w) => !/\d/.test(w) && damerauDistance(t, w, 1) <= 1)),
      );
    })
    .sort(
      (a, b) =>
        (order === 'latest' ? b.last - a.last || b.first - a.first : 0) ||
        a.brand.localeCompare(b.brand) ||
        a.model.localeCompare(b.model, 'en', { numeric: true }),
    );
}

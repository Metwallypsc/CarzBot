/**
 * Proper Modern Standard / Egyptian Arabic noun pluralization helper.
 * Rules:
 * - 1: singular (or 1 + singular)
 * - 2: dual (or 2 + dual)
 * - 3–10 (and numbers ending in 03–10 except 103..): plural (`عائلات`, `قطع`, `موديلات`)
 * - 0 or 11–99 (e.g. 13, 14, 25, 100): singular accusative (`14 عائلة`, `13 عائلة`, `25 قطعة`, `22 موديل`)
 */
export type ArabicNounForms = {
  one: string;
  two: string;
  few: string;
  many: string;
};

export function arCount(n: number, forms: ArabicNounForms): string {
  const abs = Math.abs(Math.trunc(n));
  if (abs === 1) return `1 ${forms.one}`;
  if (abs === 2) return `2 ${forms.two}`;
  const mod100 = abs % 100;
  if (mod100 >= 3 && mod100 <= 10) return `${n} ${forms.few}`;
  return `${n} ${forms.many}`;
}

export function arFamilies(n: number): string {
  return arCount(n, { one: 'عائلة', two: 'عائلتان', few: 'عائلات', many: 'عائلة' });
}

export function arParts(n: number): string {
  return arCount(n, { one: 'قطعة', two: 'قطعتان', few: 'قطع', many: 'قطعة' });
}

export function arModels(n: number): string {
  return arCount(n, { one: 'موديل', two: 'موديلان', few: 'موديلات', many: 'موديل' });
}

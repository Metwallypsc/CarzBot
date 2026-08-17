/**
 * Normalizes Arabic text for search matching. Applied consistently to both
 * stored text (at write time) and incoming search queries, so variant
 * spellings of the same word compare equal. This is the plumbing that makes
 * fuzzy/synonym matching actually work — see the synonyms table for the
 * separate problem of genuinely different words for the same part
 * (طرمبة/طلمبة/بمب), which this function does not solve.
 */

const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭࣔ-ࣣ࣡-ࣿ]/g;
const TATWEEL = /ـ/g;

const ARABIC_INDIC_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
};

export function normalizeArabic(input: string): string {
  let text = input.trim().toLowerCase();

  text = text.replace(DIACRITICS, "");
  text = text.replace(TATWEEL, "");

  // Unify alef forms and other letters that are near-universally
  // interchanged in casual Arabic typing.
  text = text.replace(/[أإآٱ]/g, "ا");
  text = text.replace(/ى/g, "ي");
  text = text.replace(/ة/g, "ه");
  text = text.replace(/ؤ/g, "و");
  text = text.replace(/ئ/g, "ي");

  text = text.replace(/[٠-٩۰-۹]/g, (d) => ARABIC_INDIC_DIGITS[d] ?? d);

  text = text.replace(/\s+/g, " ").trim();

  return text;
}

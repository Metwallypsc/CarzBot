// Fast, deterministic, zero-dependency typo tolerance & plain-language symptom matcher.
// Safety invariant: NEVER fuzzily alter digits, model numbers (U70/U75/MG5/E5/ID4),
// OEM part numbers, engine codes, or protected trim/disambiguation tokens.
import { normalizeArabic } from './normalize';

const normBasic = (s: string) =>
  normalizeArabic(s.normalize('NFKC'))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');

// Tokens that must NEVER be fuzzily rewritten (trim modifiers, disambiguation words, safety boundaries).
const PROTECTED_TOKENS = new Set([
  'pro', 'plus', 'max', 'mini', 'sport', 'cross', 'gt', 'gtx', 'rs', 'se', 'le', 'xle',
  'hd', 'md', 'ad', 'cy', 'iv', 'iii', 'vii', 'viii',
  'front', 'rear', 'back', 'left', 'right', 'inner', 'outer', 'upper', 'lower',
  'oil', 'air', 'fuel', 'cabin', 'gas', 'ev', 'phev', 'hev', 'hybrid', 'turbo', 'diesel', 'electric',
  'dodge', 'lancer', 'shark', 'spark', 'golf', 'part', 'parts', 'car', 'cars', 'model', 'year', 'code', 'oem',
  'unknown', 'impossible', 'weird', 'fake', 'none', 'test', 'other',
  'امامي', 'خلفي', 'يمين', 'شمال', 'داخلي', 'خارجي', 'غريب', 'مجهول', 'برو', 'بلس', 'ماكس', 'شارك',
  // Common Egyptian Arabic symptom verbs/adjectives that must NEVER be fuzzily rewritten into a car brand (e.g. "دايس" -> "دايو" Daewoo!)
  'دايس', 'بدوس', 'ادوس', 'وانا', 'لما', 'بتحدف', 'بيحدف', 'ماشي', 'طالع', 'نازل', 'واقف', 'شغال', 'فصل', 'سخن', 'بارد', 'صوت', 'عربيتي',
]);

// High-frequency Egyptian Arabic & English phonetic/spelling typos (exact token map, O(1)).
const EXACT_TYPO_MAP: Readonly<Record<string, string>> = {
  // Arabic part typos
  'فلتل': 'فلتر',
  'فلنر': 'فلتر',
  'فتر': 'فلتر',
  'فلترر': 'فلتر',
  'فلترزيت': 'فلتر زيت',
  'فلترهوا': 'فلتر هوا',
  'فلترهواء': 'فلتر هواء',
  'فلترتكييف': 'فلتر تكييف',
  'فلترتكيف': 'فلتر تكييف',
  'فلتربنزين': 'فلتر بنزين',
  'بوجبهات': 'بوجيهات',
  'بوجيهاتت': 'بوجيهات',
  'بواجي': 'بوجيهات',
  'تيلل': 'تيل',
  'فراميل': 'فرامل',
  'فراملل': 'فرامل',
  'طنابيرر': 'طنابير',
  'مساعيدين': 'مساعدين',
  'مساعدينن': 'مساعدين',
  'تربوو': 'تربو',
  'تيربوو': 'تيربو',
  'موبينات': 'موبينة',
  'موبينه': 'موبينة',
  'بطاريه': 'بطارية',
  'بطارييه': 'بطارية',
  'ادابتر': 'ادابتور',
  'ادابتورر': 'ادابتور',
  'ادبتر': 'ادابتور',
  'كبل': 'كابل',
  'كيبل': 'كابل',
  'كابلات': 'كابل',
  'شاحنن': 'شاحن',
  'كهربا': 'كهرباء',
  'كهربائيه': 'كهرباء',
  'كهربائى': 'كهرباء',
  'هايبريد': 'هايبرد',
  'هجين': 'هايبرد',
  // Arabic brand typos
  'هينداي': 'هيونداي',
  'هونداي': 'هيونداي',
  'هيوندى': 'هيونداي',
  'هيونداى': 'هيونداي',
  'هيوندايي': 'هيونداي',
  'تويوته': 'تويوتا',
  'تويوتاا': 'تويوتا',
  'مرسيديس': 'مرسيدس',
  'مرسيدسس': 'مرسيدس',
  'متسوبيشي': 'ميتسوبيشي',
  'ميتسوبيشى': 'ميتسوبيشي',
  'فولكسس': 'فولكس',
  'شيرى': 'شيري',
  'شيريي': 'شيري',
  'جيتورر': 'جيتور',
  'سوزوكى': 'سوزوكي',
  'نيسانن': 'نيسان',
  'بيجوو': 'بيجو',
  'سكوداا': 'سكودا',
  'الانتره': 'النترا',
  'الينترا': 'النترا',
  'النتراا': 'النترا',
  'كوروللا': 'كورولا',
  'كورلا': 'كورولا',
  'كرولا': 'كورولا',
  'توسانن': 'توسان',
  'سبورتاجج': 'سبورتاج',
  'سيراتوو': 'سيراتو',
  'داشينجج': 'داشينج',
  'دولفينن': 'دولفين',
  // English common typos
  'fliter': 'filter',
  'filtter': 'filter',
  'filtre': 'filter',
  'filer': 'filter',
  'breake': 'brake',
  'brke': 'brake',
  'pds': 'pads',
  'hyndai': 'hyundai',
  'hundai': 'hyundai',
  'huyndai': 'hyundai',
  'toyta': 'toyota',
  'toytoa': 'toyota',
  'corola': 'corolla',
  'corrolla': 'corolla',
  'elntra': 'elantra',
  'elentra': 'elantra',
  'tucsan': 'tucson',
  'tuscon': 'tucson',
  'sportag': 'sportage',
  'ceratto': 'cerato',
  'dashingg': 'dashing',
  'dashign': 'dashing',
  'mitsubshi': 'mitsubishi',
  'volkswagon': 'volkswagen',
  'mercedez': 'mercedes',
  'adaptor': 'adapter',
  'adpater': 'adapter',
  'chargerr': 'charger',
  'chager': 'charger',
  'cabel': 'cable',
  'dolfin': 'dolphin',
  // Egyptian Franco-Arabic everyday words (lets normal users type naturally in Latin letters)
  'felter': 'فلتر',
  'flter': 'فلتر',
  'falater': 'فلتر',
  'zait': 'زيت',
  'zeet': 'زيت',
  'zet': 'زيت',
  'hawa': 'هواء',
  'hawa2': 'هواء',
  'hawaa': 'هواء',
  'takyeef': 'تكييف',
  'takyef': 'تكييف',
  'takeef': 'تكييف',
  'banzeen': 'بنزين',
  'benzin': 'بنزين',
  'benzeen': 'بنزين',
  'faramel': 'تيل فرامل',
  'teel': 'تيل',
  'til': 'تيل',
  'bojyhat': 'بوجيهات',
  'bogehat': 'بوجيهات',
  'bogeehat': 'بوجيهات',
  'boge': 'بوجيهات',
  'mosa3deen': 'مساعدين',
  'mosa3din': 'مساعدين',
  'mosaadeen': 'مساعدين',
  'mosaadin': 'مساعدين',
  'batarya': 'بطارية',
  'bateria': 'بطارية',
  'masahat': 'مساحات',
  'masa7at': 'مساحات',
  'tanabeer': 'طنابير',
  'tanabir': 'طنابير',
  'ma2asat': 'مقصات',
  'kobaln': 'كبالن',
  'kobl': 'كبالن',
  'mobina': 'موبينة',
  'dinamo': 'دينامو',
  'marsh': 'مارش',
  'tirmostat': 'ثرموستات',
  'raditor': 'ردياتير',
  'kabl': 'كابل شحن',
  'sha7n': 'شحن',
  'shahen': 'شاحن',
  'kahraba': 'كهرباء',
  'kahrba': 'كهرباء',
  'fanoos': 'فانوس',
  'fanos': 'فانوس',
  'ekesdam': 'اكصدام',
};

export type PlainSymptomMatch = {
  category: string;
  labelAr: string;
  labelEn: string;
  isEvGuide?: boolean;
};

const SYMPTOM_RULES: readonly { patterns: RegExp[]; match: PlainSymptomMatch }[] = [
  {
    patterns: [
      /(?:صوت\s*)?(?:صفار[ةه]|تصفير|بتصفر|بيصفر).*(?:فرامل|عجل)?/iu,
      /(?:فرامل).*(?:ضعيف|بتصفر|صفار|تخبيط|رجه)/iu,
      /\b(?:squeak(?:ing|y)?|grinding)\s*(?:brakes?|pads?)\b/i,
    ],
    match: { category: 'brake_pad', labelAr: 'تيل فرامل', labelEn: 'Brake Pads' },
  },
  {
    patterns: [
      /(?:تكييف|التكييف|مكيف).*(?:ضعيف|مش\s*بيسقع|مبيسقعش|ريح[ةه]|وحش[ةه]|كتم|مكتوم)/iu,
      /(?:ريح[ةه]\s*(?:وحش[ةه]|كمكم[ةه]|تراب)).*(?:تكييف|العربي[ةه]|الصالون)?/iu,
      /\b(?:weak\s*a\/?c|bad\s*smell\s*(?:from\s*)?a\/?c|ac\s*smell)\b/i,
    ],
    match: { category: 'cabin_filter', labelAr: 'فلتر تكييف', labelEn: 'Cabin Air Filter' },
  },
  {
    patterns: [
      /(?:مش\s*بتدور|مبتدورش|مابتدورش|البطاري[ةه]\s*(?:نامت|نايم[ةه]|خلصت|فضيت|ضعيف[ةه]))/iu,
      /\b(?:dead\s*battery|won'?t\s*start|car\s*not\s*starting)\b/i,
    ],
    match: { category: 'battery', labelAr: 'بطارية', labelEn: '12V Battery' },
  },
  {
    patterns: [
      /(?:خبط|تخبيط|طقطق[ةه]|دبدب[ةه]).*(?:مطبات|المطبات|عفش[ةه]|العفش[ةه])?/iu,
      /\b(?:suspension\s*noise|bumping\s*noise|rough\s*ride|clunking)\b/i,
    ],
    match: { category: 'shock_absorber', labelAr: 'مساعدين وعفشة', labelEn: 'Shock Absorbers' },
  },
  {
    patterns: [
      /(?:تنتيش|تقطيع|رعش[ةه]\s*(?:في\s*)?(?:الموتور|المحرك)|سحب\s*ضعيف)/iu,
      /\b(?:misfire|engine\s*shaking|hesitation|rough\s*idle)\b/i,
    ],
    match: { category: 'spark_plug', labelAr: 'بوجيهات وإشعال', labelEn: 'Spark Plugs' },
  },
  {
    patterns: [
      /(?:العربي[ةه]\s*بتسخن|الموتور\s*بيسخن|سخون[ةه]\s*(?:زايد[ةه]|عالي[ةه])?|حرار[ةه]\s*عالي[ةه])/iu,
      /\b(?:overheating|engine\s*hot|high\s*temp)\b/i,
    ],
    match: { category: 'thermostat', labelAr: 'ثرموستات وتبريد', labelEn: 'Thermostat & Cooling' },
  },
  {
    patterns: [
      /(?:شحن\s*(?:في\s*)?(?:البيت|المنزل|الجراج)|شاحن\s*(?:منزلي|البيت|محمول)|فيش[ةه]\s*البيت)/iu,
      /\b(?:charge\s*at\s*home|home\s*(?:ev\s*)?charger|portable\s*(?:ev\s*)?charger|wallbox)\b/i,
    ],
    match: { category: 'ev_home_charger', labelAr: 'شاحن منزلي للسيارات الكهربائية', labelEn: 'Portable Home EV Charger', isEvGuide: true },
  },
  {
    patterns: [
      /(?:شحن\s*سريع|محط[ةه]\s*شحن\s*سريع|ادابتور\s*(?:شحن\s*)?(?:سريع|dc)|تحويل[ةه]\s*(?:شحن\s*)?(?:سريع|dc))/iu,
      /\b(?:ccs2?\s*(?:to|->)\s*gb\/?t|fast\s*charg(?:e|ing)\s*adapter|dc\s*adapter|chademo\s*adapter|nacs\s*adapter)\b/i,
    ],
    match: { category: 'ev_dc_adapter', labelAr: 'أدابتور شحن سريع DC', labelEn: 'DC Fast-Charging Adapter', isEvGuide: true },
  },
  {
    patterns: [
      /(?:كابل\s*شحن|وصل[ةه]\s*شحن|سلك\s*شحن|ادابتور\s*شحن|تحويل[ةه]\s*شحن|شحن\s*(?:عربي[ةه]\s*)?كهربا)/iu,
      /\b(?:type\s*2\s*(?:to|->)\s*(?:gb\/?t|type\s*[12])|ev\s*(?:charging\s*)?cable|ac\s*adapter|charging\s*adapter)\b/i,
    ],
    match: { category: 'ev_ac_cable', labelAr: 'كابل / تحويلة شحن AC', labelEn: 'AC Charging Cable & Adapter', isEvGuide: true },
  },
  {
    patterns: [
      /(?:فلتر\s*(?:تبريد\s*)?بطاري[ةه]\s*(?:الهايبرد|الهجين)?|فلتر\s*تهوي[ةه]\s*البطاري[ةه])/iu,
      /\b(?:hv\s*battery\s*filter|hybrid\s*battery\s*(?:cooling\s*)?filter)\b/i,
    ],
    match: { category: 'hv_battery_filter', labelAr: 'فلتر تبريد بطارية الهايبرد', labelEn: 'HV Battery Cooling Filter', isEvGuide: true },
  },
  {
    patterns: [
      /(?:صوت\s*)?(?:ون[ةه]|زنة|وش)\s*(?:في\s*)?(?:العجل|الكاوتش|العجلة)/iu,
      /\b(?:wheel\s*(?:humming|roaring|noise))\b/i,
    ],
    match: { category: 'wheel_bearing', labelAr: 'رمان بلي عجل', labelEn: 'Wheel Bearing' },
  },
  {
    patterns: [
      /(?:المساحات|مساحات).*(?:بتخطط|مبتمسحش|مش\s*بتمسح|ناشف[ةه]|بتزيق)/iu,
      /\b(?:streaking\s*wipers?|bad\s*wipers?)\b/i,
    ],
    match: { category: 'wiper', labelAr: 'مساحات زجاج', labelEn: 'Wiper Blades' },
  },
  {
    patterns: [
      /(?:رعش[ةه]|رج[ةه]|اهتزاز).*(?:مع\s*الفرامل|وقت\s*الفرامل|لما\s*ادوس\s*فرامل)/iu,
      /\b(?:brake\s*(?:vibration|shaking|warped))\b/i,
    ],
    match: { category: 'brake_disc', labelAr: 'طنابير فرامل', labelEn: 'Brake Discs' },
  },
  {
    patterns: [
      /(?:النور\s*(?:ضعيف|اتحرق|مقطوع)|لمب[ةه]\s*(?:محروق[ةه]|اتحرقت))/iu,
      /\b(?:burnt?\s*headlight|headlight\s*(?:out|dim))\b/i,
    ],
    match: { category: 'headlamp_bulb', labelAr: 'لمبة الفانوس الأمامي', labelEn: 'Headlight Bulb' },
  },
];

// Detect a strict 17-character ISO 3779 VIN pasted directly into the main search bar (never false-triggers on OEM numbers).
export function extractIsoVin(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s-]+/g, '').toUpperCase();
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(cleaned)) return null;
  if (!/[A-Z]/.test(cleaned) || !/\d/.test(cleaned)) return null;
  // Position 10 (index 9) must be a valid ISO 3779 model-year character (excludes I, O, Q, U, Z, 0)
  if (!/^[A-HJ-NPR-TV-Y1-9]$/.test(cleaned[9])) return null;
  return cleaned;
}

export function detectPlainSymptom(raw: string): PlainSymptomMatch | null {
  const cleaned = normalizeArabic(raw);
  if (!cleaned || cleaned.length < 3) return null;
  for (const rule of SYMPTOM_RULES) {
    if (rule.patterns.some(rx => rx.test(cleaned))) return rule.match;
  }
  return null;
}

// Optimal String Alignment (Damerau-Levenshtein) bounded by maxDist for speed.
export function damerauDistance(a: string, b: string, maxDist = 2): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: la + 1 }, () => new Array<number>(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[la][lb];
}

// Collapse accidental repeated characters (e.g. "Corollla" -> "corolla", "Dashingg" -> "dashing", "فلترر" -> "فلتر", "تويوتاا" -> "تويوتا").
export function collapseRepeats(token: string, lexicon: ReadonlySet<string>): string | null {
  if (token.length < 4 || /\d/.test(token)) return null;
  // 1a. Collapse 3+ consecutive identical letters -> double letter first (preserves true doubles like "corollla" -> "corolla", "nissaan" -> "nissan")
  const squashedTo2 = token.replace(/(.)\1{2,}/gu, '$1$1');
  if (squashedTo2 !== token && lexicon.has(squashedTo2)) return squashedTo2;
  // 1b. Collapse 3+ consecutive identical letters -> single letter
  const squashed3 = token.replace(/(.)\1{2,}/gu, '$1');
  if (squashed3 !== token && lexicon.has(squashed3)) return squashed3;
  // 2. Strip accidental trailing duplicate letter (e.g. dashingg, proo, فلترر, تويوتاا)
  if (token.length >= 4 && token[token.length - 1] === token[token.length - 2]) {
    const trimmed = token.slice(0, -1);
    if (lexicon.has(trimmed)) return trimmed;
  }
  // 3. Collapse all doubled letters (e.g. كوروللا -> كورولا)
  const squashed2 = token.replace(/(.)\1+/gu, '$1');
  if (squashed2 !== token && lexicon.has(squashed2)) return squashed2;
  return null;
}

export function fuzzyCorrectQuery(
  raw: string,
  lexicon: ReadonlySet<string>,
): { corrected: string; changed: boolean } {
  const normalized = normBasic(raw);
  if (!normalized) return { corrected: raw, changed: false };

  const tokens = normalized.split(' ');
  const out: string[] = [];
  let changed = false;

  // Build candidate bucket list only if needed (lazy)
  let lexList: string[] | null = null;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];

    // 1. Exact O(1) curated typo map (handles joined Arabic words like فلترزيت, common Egyptian spellings)
    const mapped = EXACT_TYPO_MAP[tok];
    if (mapped) {
      out.push(mapped);
      if (mapped !== tok) changed = true;
      continue;
    }

    // Special contextual fix: "فلتر زين" -> "فلتر زيت"
    if (tok === 'زين' && i > 0 && (out[out.length - 1] === 'فلتر' || tokens[i - 1] === 'فلتر')) {
      out.push('زيت');
      changed = true;
      continue;
    }

    // Never alter short tokens, tokens with digits (U70/MG5/2024/OEM), protected trim modifiers, or already-known tokens
    if (tok.length < 4 || /\d/.test(tok) || PROTECTED_TOKENS.has(tok) || lexicon.has(tok)) {
      out.push(tok);
      continue;
    }

    // 2. Repeated-letter collapse (e.g., Dashingg -> dashing, فلترر -> فلتر, تويوتاا -> تويوتا)
    const collapsed = collapseRepeats(tok, lexicon);
    if (collapsed) {
      out.push(collapsed);
      changed = true;
      continue;
    }

    // 3. Strip Arabic definite prefix "ال" if base word is a known token or typo of one (e.g. "الفلترر")
    if (tok.startsWith('ال') && tok.length >= 6) {
      const bare = tok.slice(2);
      if (lexicon.has(bare)) {
        out.push(bare);
        changed = true;
        continue;
      }
      const bareCollapsed = collapseRepeats(bare, lexicon);
      if (bareCollapsed) {
        out.push(bareCollapsed);
        changed = true;
        continue;
      }
    }

    // 4. Bounded Damerau-Levenshtein against known alphabetic lexicon
    // Never fuzzily rewrite 4-char tokens into short car brands (prevents "دايس" -> "دايو" false positives)
    if (!lexList) {
      lexList = [...lexicon].filter(w => w.length >= 4 && !/\d/.test(w) && !PROTECTED_TOKENS.has(w));
    }
    const maxDist = tok.length >= 7 ? 2 : 1;
    let bestWord: string | null = null;
    let bestDist = maxDist + 1;
    let tied = false;

    for (const candidate of lexList) {
      if (tok.length <= 4 && candidate.length <= 4) continue;
      if (Math.abs(candidate.length - tok.length) > maxDist) continue;
      // Require same starting char OR 0-1 transposition for 4-6 char tokens to avoid false matches
      if (tok.length <= 6 && candidate[0] !== tok[0] && !(candidate[0] === tok[1] && candidate[1] === tok[0])) {
        continue;
      }
      const dist = damerauDistance(tok, candidate, maxDist);
      if (dist <= maxDist && dist / Math.max(tok.length, candidate.length) <= 0.28) {
        if (dist < bestDist) {
          bestDist = dist;
          bestWord = candidate;
          tied = false;
        } else if (dist === bestDist && bestWord !== candidate) {
          tied = true;
        }
      }
    }

    if (bestWord && !tied) {
      out.push(bestWord);
      changed = true;
    } else {
      out.push(tok);
    }
  }

  return { corrected: out.join(' '), changed };
}

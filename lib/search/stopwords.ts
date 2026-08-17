// Discourse/filler words for chat_knowledge search, chosen from actual word
// -document-frequency across the 13,544-message corpus (see the frequency
// dump this list was built from), not guessed — every word here appears in
// well over 1% of all messages, meaning it matches too broadly to
// discriminate one topic from another. Two entries ("attached", "file")
// are WhatsApp export artifacts for media messages, not Arabic filler.
//
// Deliberately keeps domain nouns even when moderately frequent — زيت،
// فلتر، الفرامل، البنزين، التيل، الفتيس، الغيار، التوكيل، الضمان، صيانة —
// those are exactly the words a query needs to match on to find the right
// answer, not noise to strip.
export const ARABIC_STOPWORDS = new Set([
  // WhatsApp export artifacts
  "attached", "file",
  // Pronouns, prepositions, conjunctions, particles
  "في", "فى", "من", "على", "علي", "و", "ف", "ب", "ل", "عن", "مع", "الى", "إلى",
  "انا", "أنا", "انت", "أنت", "احنا", "أحنا", "هو", "هي", "هى", "هم", "انتوا",
  "ده", "دي", "دى", "دا", "دول", "كده", "كدا", "اللى", "اللي", "الي", "إلي",
  "ان", "إن", "أن", "ما", "لا", "او", "أو", "ولا", "لو", "كل", "اي", "اى", "أي",
  // Extremely common discourse/filler
  "مش", "بس", "الله", "يا", "حد", "ممكن", "عليكم", "شاء", "تمام", "حاجه",
  "حاجة", "بتاع", "بعد", "فيه", "فيها", "جدا", "غير", "علشان", "عشان",
  "ربنا", "كان", "كانت", "كنت", "يكون", "لما", "حضرتك", "والله", "لله",
  "لازم", "معايا", "كويس", "نفس", "لكن", "عند", "عنده", "عندي", "عندى",
  "هل", "يعني", "يعنى", "عليه", "عليها", "قبل", "هى", "كام", "اول", "وانا",
  "عارف", "لسه", "واحد", "الحمد", "كتير", "مفيش", "طيب", "فعلا", "زي", "زى",
  "شكرا", "فقط", "ليه", "كمان", "خير", "تاني", "تانى", "معاك", "فين",
  "تقريبا", "طبعا", "لان", "لأن", "اه", "وبركاته", "اكيد", "خالص", "عملت",
  "تسلم", "اكتر", "أكتر", "بره", "احسن", "أحسن", "برضو", "برضه", "ايوه",
  "أيوه", "امتى", "إمتى", "ازاي", "إزاي", "مين", "اهو", "أهو", "السلام",
  "الجروب", "www.facebook.com",
  // "car"/"the car" family — this whole corpus is car owners talking about
  // cars, so these carry almost no discriminating signal here.
  "العربية", "عربية", "العربيه", "عربيه", "عربيتي", "عربيتى",
  "السيارة", "سيارة", "السياره", "سياره", "سيارتي", "سيارتى",
]);

export function stripStopwords(text: string): string {
  return text
    .split(/\s+/)
    .filter((word) => word.length > 0 && !ARABIC_STOPWORDS.has(word))
    .join(" ")
    .trim();
}

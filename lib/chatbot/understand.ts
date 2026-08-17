// Strips conversational filler from a free-form question down to the part
// of the sentence worth searching on. Deliberately simple (fixed phrase
// list, no NLP/model) — this project's chatbot must answer only from data
// already in the database, never from generated/guessed text.
const FILLER_PREFIXES = [
  "عايز اعرف",
  "عايزة اعرف",
  "ممكن اعرف",
  "عايز",
  "عايزة",
  "محتاج",
  "محتاجة",
  "ابحث عن",
  "ابحث لي عن",
  "دور لي على",
  "فين ألاقي",
  "فين هلاقي",
  "فين اقدر ألاقي",
  "عندكم",
  "ياريت تقولي",
  "لو سمحت",
  "من فضلك",
];

export function cleanQuery(rawMessage: string): string {
  let text = rawMessage.trim();

  let changed = true;
  while (changed) {
    changed = false;
    for (const prefix of FILLER_PREFIXES) {
      if (text.startsWith(prefix)) {
        text = text.slice(prefix.length).trim();
        changed = true;
      }
    }
  }

  return text.replace(/^[؟?.,،\s]+/, "").trim();
}

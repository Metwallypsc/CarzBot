import { getEnglish } from "@/lib/locale";
import { ContributeForm } from "./contribute-form";

export const metadata = {
  title: "شارك بديل مجرّب — CarzBot",
  description: "شارك خبرتك أو بديل قطعة غيار مجرّب مع ملاك السيارات والفنيين في مصر.",
};

export default async function ContributePage() {
  const en = await getEnglish();
  return (
    <section className="mx-auto w-full max-w-3xl space-y-6 px-5 py-10">
      <header className="space-y-2 text-center">
        <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-900">
          {en ? "Egypt Community & Mechanics Network" : "شبكة ملاك وفنيين مصر · CarzBot 2.0"}
        </span>
        <h1 className="text-3xl font-black text-slate-950">
          {en ? "Share a Tested Replacement Part" : "عندك بديل مجرّب؟ شاركه مع ملاك مصر"}
        </h1>
        <p className="mx-auto max-w-xl text-sm text-slate-600">
          {en
            ? "Help drivers and mechanics across Egypt find accurate cross-brand replacements. Every submission is structured by AI and verified by our technical team before going live."
            : "ساعد ملاك السيارات والفنيين في مصر يلاقوا البدائل الصح بسرعة. كل معلومة بيتم تنظيمها بالذكاء الاصطناعي ومراجعتها فنياً قبل ما تظهر في البحث."}
        </p>
      </header>
      <ContributeForm />
    </section>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { emailTransportConfigured } from "@/lib/email";
import { getEnglish } from "@/lib/locale";

export async function EmailAvailability({ children, reset = false }: {
  children: ReactNode;
  reset?: boolean;
}) {
  if (emailTransportConfigured()) return children;
  const en = await getEnglish();
  return (
    <section className="mx-auto my-12 max-w-md space-y-4 rounded-2xl border bg-white p-6">
      <h1 className="text-xl font-bold">
        {reset
          ? en ? "Password reset is unavailable" : "استرجاع كلمة المرور غير متاح حاليًا"
          : en ? "Email registration is unavailable" : "إنشاء حساب بالبريد غير متاح حاليًا"}
      </h1>
      <p className="text-sm leading-6 text-slate-600">
        {en ? "We can’t send email links right now. If you already have an account, you can still sign in."
          : "مش بنقدر نبعت روابط بالبريد حاليًا. لو عندك حساب، لسه تقدر تسجّل دخولك."}
      </p>
      <div className="flex flex-wrap items-center gap-4 text-sm font-bold text-teal-900">
        <Link href="/login" className="rounded-xl bg-teal-900 px-4 py-3 text-white">{en ? "Sign in" : "تسجيل الدخول"}</Link>
        <Link href="/">{en ? "Back to search" : "العودة للبحث"}</Link>
      </div>
    </section>
  );
}

import {googleConfigured} from '@/lib/auth-config';
import {getEnglish,getText} from "@/lib/locale";
import {emailTransportConfigured} from "@/lib/email";
import Link from "next/link";
import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";

export default async function Login({searchParams}: {searchParams: Promise<{error?: string; q?: string; callbackUrl?: string}>}) {
  const t=await getText();
  const en=await getEnglish();

  const {error,q,callbackUrl} = await searchParams;
  const encoded = typeof q==='string' && q.trim() ? encodeURIComponent(q.slice(0,500)) : '';
  const destination=callbackUrl==='/account'||callbackUrl==='/history'?callbackUrl:'/search';
  const redirectTo = encoded ? '/search?q='+encoded : destination;
  const googleEnabled = googleConfigured();
  return (
    <section className="mx-auto w-full max-w-md px-5 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,.08)] sm:p-8">
        <div className="mb-6">
          <p className="text-sm font-bold text-slate-400">{t("حساب CarzBot")}</p>
          <h1 className="mt-2 text-3xl font-black text-slate-950">{t("تسجيل الدخول")}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">{t("سجّل دخولك للمواصلة والحفاظ على سجل البحث والقطع المحفوظة.")}</p>
        </div>
        {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-700">{error === "AccessDenied"
          ? (en ? "Could not sign in with Google. If this email already uses a password account, sign in with your email and password or reset your password." : "تعذر تسجيل الدخول عبر Google. إذا كان هذا البريد مسجّلًا بكلمة مرور بالفعل، سجّل الدخول بالبريد وكلمة المرور أو استخدم استرجاع كلمة المرور.")
          : error === "Configuration" || error.startsWith("OAuth")
            ? (en ? "Google sign-in could not be completed right now. Please try again or use your email and password." : "تعذر إكمال تسجيل الدخول عبر Google حاليًا. حاول مرة أخرى أو استخدم البريد وكلمة المرور.")
            : t("تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور وحاول مرة أخرى.")}</p>}
        {googleEnabled ? (
          <form action={async () => { "use server"; await signIn("google", {redirectTo}); }}>
            <button className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white font-bold text-slate-800 transition hover:bg-slate-50">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-xs font-black text-blue-600">G</span>
              {t("المتابعة باستخدام Google")}
            </button>
          </form>
        ) : (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
            <p className="font-bold">{t("تسجيل Google غير متاح مؤقتًا")}</p>
            <p className="mt-1">{t("تقدر تسجّل الدخول بالبريد وكلمة المرور.")}</p>
          </div>
        )}
        {googleEnabled && <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" /><span>{t("أو")}</span><span className="h-px flex-1 bg-slate-200" /></div>}
        <form className="space-y-4" action={async (data: FormData) => { "use server";
          try { await signIn("credentials", { email: data.get("email"), password: data.get("password"), redirectTo }); }
          catch (e) { if (e instanceof AuthError) redirect("/login?error=credentials"+(encoded?'&q='+encoded:'&callbackUrl='+encodeURIComponent(destination))); throw e; }
        }}>
          <label className="block text-sm font-bold text-slate-700">
            {t("البريد الإلكتروني")}
            <input className="mt-2 h-12 w-full rounded-xl border border-slate-200 px-4 font-normal outline-none focus:border-slate-400" type="email" name="email" required autoComplete="email" maxLength={255}/>
          </label>
          <label className="block text-sm font-bold text-slate-700">
            {t("كلمة المرور")}
            <input className="mt-2 h-12 w-full rounded-xl border border-slate-200 px-4 font-normal outline-none focus:border-slate-400" type="password" name="password" required autoComplete="current-password" maxLength={1024}/>
          </label>
          <button className="h-12 w-full rounded-xl bg-slate-950 font-bold text-white transition hover:bg-slate-800">{t("تسجيل الدخول")}</button>
        </form>
        {emailTransportConfigured() ? <div className="mt-5 flex items-center justify-between text-sm">
          <Link href="/reset" className="text-slate-500 hover:text-slate-950">{t("نسيت كلمة المرور؟")}</Link>
          <Link href="/register" className="font-bold text-slate-950 underline underline-offset-4">{t("إنشاء حساب")}</Link>
        </div> : <p role="status" className="mt-5 text-sm leading-6 text-slate-600">
          {en ? "Email registration and password reset are currently unavailable." : "إنشاء حساب بالبريد واسترجاع كلمة المرور غير متاحين حاليًا."}
        </p>}
      </div>
    </section>
  );
}

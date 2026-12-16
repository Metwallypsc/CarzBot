"use client";
import { useEnglish, useText } from "@/components/language";
import { useEffect, useState } from "react";
import Link from "next/link";

export default function Confirm() {
  const t = useText();
  const isEnglish = useEnglish();

  const [token, setToken] = useState("");
  const [checkedHash, setCheckedHash] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    if (fragment) {
      // Read the fragment after hydration and remove it before navigating away.
      queueMicrotask(() => {
        setToken(fragment);
        setCheckedHash(true);
      });
      window.history.replaceState(null, "", window.location.pathname);
    } else {
      queueMicrotask(() => setCheckedHash(true));
    }
  }, []);

  return (
    <section className="mx-auto w-full max-w-md px-5 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,.08)] sm:p-8">
        <p className="text-sm font-bold text-slate-400">{t("حساب CarzBot")}</p>
        <h1 className="mt-2 text-2xl font-black text-slate-950">{t("اختيار كلمة مرور جديدة")}</h1>

        {checkedHash && !token && !done && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm leading-6 text-amber-950">
            {isEnglish
              ? "Open the password reset link directly from your email inbox to set a new password."
              : "افتح رابط استرجاع كلمة المرور من بريدك الإلكتروني مباشرة لاختيار كلمة مرور جديدة."}
          </div>
        )}

        {done ? (
          <div className="mt-5">
            <Link
              href="/login"
              className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-slate-950 font-bold text-white transition hover:bg-slate-800"
            >
              {t("تسجيل الدخول")}
            </Link>
          </div>
        ) : (
          <form
            className="mt-5 space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy) return;
              const data = new FormData(event.currentTarget);
              setBusy(true);
              try {
                const response = await fetch("/api/account/reset/confirm", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ token, password: data.get("password") }),
                });
                const result = await response.json();
                setDone(response.ok);
                setMessage(response.ok ? t("تم تغيير كلمة المرور.") : result.error);
              } catch {
                setMessage(t("تعذر الاتصال."));
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="block text-sm font-bold text-slate-700">
              {t("كلمة المرور (12 حرفًا على الأقل)")}
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={72}
                required
                className="mt-2 h-12 w-full rounded-xl border border-slate-200 px-4 font-normal outline-none focus:border-slate-400"
              />
            </label>
            <button
              disabled={busy || !token}
              className="h-12 w-full rounded-xl bg-slate-950 font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              {t("حفظ كلمة المرور")}
            </button>
          </form>
        )}

        <p
          role="status"
          className={
            message
              ? `mt-4 rounded-xl border p-3 text-sm leading-6 ${
                  done
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-red-200 bg-red-50 text-red-700"
                }`
              : "sr-only"
          }
        >
          {t(message || "")}
        </p>
      </div>
    </section>
  );
}

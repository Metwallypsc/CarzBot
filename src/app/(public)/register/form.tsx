"use client";
import { useText } from "@/components/language";
import { useState } from "react";
import Link from "next/link";

export default function Register() {
  const t = useText();
  const [message, setMessage] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <section className="mx-auto w-full max-w-md px-5 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,.08)] sm:p-8">
        <div className="mb-6">
          <p className="text-sm font-bold text-slate-400">{t("حساب CarzBot")}</p>
          <h1 className="mt-2 text-3xl font-black text-slate-950">{t("إنشاء حساب")}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {t("هنبعتلك رابط تأكيد البريد. بعد التأكيد اختار كلمة المرور.")}
          </p>
        </div>

        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const d = new FormData(e.currentTarget);
            setBusy(true);
            setMessage("");
            try {
              const r = await fetch("/api/account/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: d.get("name"), email: d.get("email") }),
              });
              const j = await r.json();
              setOk(r.ok);
              setMessage(j.message || j.error || "");
            } catch {
              setOk(false);
              setMessage(t("تعذر الاتصال."));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block text-sm font-bold text-slate-700">
            {t("الاسم")}
            <input
              name="name"
              maxLength={100}
              required
              autoComplete="name"
              className="mt-2 h-12 w-full rounded-xl border border-slate-200 px-4 font-normal outline-none focus:border-slate-400"
            />
          </label>
          <label className="block text-sm font-bold text-slate-700">
            {t("البريد الإلكتروني")}
            <input
              name="email"
              type="email"
              required
              maxLength={255}
              autoComplete="email"
              className="mt-2 h-12 w-full rounded-xl border border-slate-200 px-4 font-normal outline-none focus:border-slate-400"
            />
          </label>
          <button
            disabled={busy}
            className="h-12 w-full rounded-xl bg-slate-950 font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {t("إرسال رابط التأكيد")}
          </button>
        </form>

        <p
          role="status"
          className={
            message
              ? `mt-4 rounded-xl border p-3 text-sm leading-6 ${
                  ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-red-200 bg-red-50 text-red-700"
                }`
              : "sr-only"
          }
        >
          {t(message || "")}
        </p>

        <div className="mt-5 text-sm">
          <Link href="/login" className="font-bold text-slate-950 underline underline-offset-4">
            {t("عندي حساب")}
          </Link>
        </div>
      </div>
    </section>
  );
}

"use client";
import {useText} from "@/components/language";
import { useEffect, useState } from "react";
import Link from "next/link";

export default function Confirm() {
  const t=useText();

  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    if (fragment) {
      // Read the fragment after hydration and remove it before navigating away.
      queueMicrotask(() => setToken(fragment));
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  return (
    <section className="mx-auto w-full max-w-md space-y-5 p-8">
      <h1 className="text-2xl font-bold">{t("تأكيد حسابك")}</h1>
      {done ? (
        <Link href="/login" className="underline">{t("تسجيل الدخول")}</Link>
      ) : (
        <form
          className="space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            const data = new FormData(event.currentTarget);
            setBusy(true);
            try {
              const response = await fetch("/api/account/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token, password: data.get("password") }),
              });
              const result = await response.json();
              setDone(response.ok);
              setMessage(response.ok ? t("تم إنشاء الحساب.") : result.error);
            } catch {
              setMessage(t("تعذر الاتصال."));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block">
            {t("كلمة المرور (12 حرفًا على الأقل)")}
            <input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required className="block w-full border rounded p-3" />
          </label>
          <button disabled={busy || !token} className="w-full rounded bg-foreground text-background p-3">
            {t("تأكيد وإنشاء الحساب")}
          </button>
        </form>
      )}
      <p role="status">{t(message||'')}</p>
    </section>
  );
}

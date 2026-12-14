"use client";
import {useText} from "@/components/language";
import {useState} from "react";
import Link from "next/link";
export default function Reset(){
  const t=useText();
  const [busy,setBusy]=useState(false),[message,setMessage]=useState("");return <section className="mx-auto w-full max-w-md space-y-4 p-8"><h1 className="text-2xl font-bold">{t("استرجاع كلمة المرور")}</h1><p className="text-sm">{t("متاح للحسابات المسجلة بالبريد والمؤكدة. حساب Google يستخدم تسجيل Google.")}</p><form className="space-y-3" onSubmit={async e=>{e.preventDefault();if(busy)return;const data=new FormData(e.currentTarget);setBusy(true);try{const res=await fetch("/api/account/reset/request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:data.get("email")})});const j=await res.json();setMessage(j.message||j.error);}catch{setMessage(t("تعذر الاتصال"));}finally{setBusy(false);}}}><label className="block">{t("البريد الإلكتروني")}<input name="email" type="email" maxLength={255} required autoComplete="email" className="mt-1 block w-full rounded-lg border p-3"/></label><button className="w-full rounded-lg bg-foreground p-3 text-background" disabled={busy}>{t("إرسال الرابط")}</button></form><p role="status">{t(message||'')}</p><Link href="/login" className="underline">{t("العودة للدخول")}</Link></section>}

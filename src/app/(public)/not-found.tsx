import {getText} from "@/lib/locale";
import Link from "next/link";
export default async function Missing(){
  const t=await getText();
  return <section className="mx-auto w-full max-w-lg space-y-4 p-8"><h1 className="text-2xl font-bold">{t("الصفحة غير موجودة")}</h1><p>{t("قد تكون القطعة غير منشورة أو تمت إزالتها من الإصدار الحالي.")}</p><Link className="underline" href="/">{t("العودة للبحث")}</Link></section>}

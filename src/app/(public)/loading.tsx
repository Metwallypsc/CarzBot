import {getText} from "@/lib/locale";
export default async function Loading(){
  const t=await getText();
  return <p role="status" className="mx-auto p-8 text-muted-foreground">{t("جاري تحميل البيانات…")}</p>}

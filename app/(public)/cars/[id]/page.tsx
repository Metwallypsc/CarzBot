import {getText} from "@/lib/locale";
import {notFound} from "next/navigation";
import {db} from "@/db";
import {carModels,carMakes} from "@/db/schema";
import {eq} from "drizzle-orm";
import {saveVehicle} from "@/lib/actions/bookmarks";
import {PartsSearch} from "@/components/parts-search";
export default async function CarPage({params}:{params:Promise<{id:string}>}){
  const t=await getText();

 const id=Number((await params).id);if(!Number.isSafeInteger(id)||id<=0||id>2147483647)notFound();
 const [r]=await db.select({id:carModels.id,model:carModels.nameAr,make:carMakes.nameAr,engine:carModels.engine}).from(carModels).innerJoin(carMakes,eq(carModels.makeId,carMakes.id)).where(eq(carModels.id,id)).limit(1);if(!r)notFound();
 return <><header className="mx-auto w-full max-w-4xl px-5 pt-10"><h1 className="text-3xl font-bold">{r.make} {r.model}</h1>{r.engine&&<p className="mt-2 text-muted-foreground">{t("المحرك المسجل:")} {r.engine}</p>}<p className="mt-2 text-sm">{t("حدّد القطعة المطلوبة. قد تختلف التطبيقات حسب سنة الصنع والمحرك.")}</p><form action={saveVehicle} className="mt-4"><input type="hidden" name="modelId" value={r.id}/><button className="rounded-lg border px-4 py-2">{t("حفظ العربية في حسابي")}</button></form></header><PartsSearch models={[{id:r.id,label:`${r.make} ${r.model}`}]} initialModelId={r.id}/></>;
}

"use server";
import {canonicalBrand,modelForMake,norm} from "@/lib/search/intent";
import {getFamilyPartById} from "@/lib/search/families";
import {vehicleLabel} from '@/lib/search/vehicle-types';
import {auth} from "@/auth";
import {sqlClient} from "@/db";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
async function accountId(){const session=await auth();if(!session?.user.id)redirect("/login");return Number(session.user.id);}
export async function saveVehicle(form:FormData){const uid=await accountId();const id=Number(form.get("modelId"));if(!Number.isSafeInteger(id)||id<=0||id>2147483647)return;await sqlClient`INSERT INTO saved_vehicles(user_id,model_id) SELECT ${uid},id FROM car_models WHERE id=${id} ON CONFLICT DO NOTHING`;revalidatePath("/account");redirect("/account");}
export async function removeVehicle(form:FormData){const uid=await accountId();const id=Number(form.get("modelId"));if(!Number.isSafeInteger(id)||id<=0||id>2147483647)return;await sqlClient`DELETE FROM saved_vehicles WHERE user_id=${uid} AND model_id=${id}`;revalidatePath("/account");}
export async function savePart(form:FormData){
 const uid=await accountId();
 const id=String(form.get("productId")??"");
 if(!/^[a-zA-Z0-9:_-]{1,180}$/.test(id))return;
 if(getFamilyPartById(id)){
  await sqlClient`INSERT INTO saved_catalog_parts(user_id,product_id) VALUES (${uid},${id}) ON CONFLICT DO NOTHING`;
 }else{
  await sqlClient`INSERT INTO saved_catalog_parts(user_id,product_id) SELECT DISTINCT ${uid},c.product_id FROM carzbot_catalog.claims c JOIN carzbot_catalog.active_release a USING(sha) WHERE a.slot=1 AND c.product_id=${id} ON CONFLICT DO NOTHING`;
 }
 revalidatePath("/account");redirect("/account");
}
export async function removePart(form:FormData){const uid=await accountId();const id=String(form.get("productId")??"");if(!/^[a-zA-Z0-9:_-]{1,180}$/.test(id))return;await sqlClient`DELETE FROM saved_catalog_parts WHERE user_id=${uid} AND product_id=${id}`;revalidatePath("/account");}

export async function changeSavedModel(form:FormData){
 const brand=String(form.get('brand')??''),model=String(form.get('model')??'');
 const year=Number(form.get('year'));
 if(!brand||!model||brand.length>150||model.length>150||!Number.isInteger(year)||year<1900||year>2099)return;
 const session=await auth();
 if(!session?.user.id)redirect('/login?q='+encodeURIComponent(vehicleLabel(brand,model)+' '+year));
 const uid=Number(session.user.id);
 const makeKey=norm(canonicalBrand(brand)),modelKey=modelForMake(brand,model);
 if(form.get('remove')==='1'){
   await sqlClient`DELETE FROM saved_model_years WHERE user_id=${uid} AND make_key=${makeKey}
     AND model_key=${modelKey} AND model_year=${year}`;
 }else{
   await sqlClient`INSERT INTO saved_model_years(user_id,make_key,model_key,model_year)
     SELECT ${uid},make_key,model_key,${year} FROM carzbot_catalog.vehicle_observations
     WHERE make_key=${makeKey} AND model_key=${modelKey} AND provider<>'vehiclesdb' LIMIT 1 ON CONFLICT DO NOTHING`;
 }
 revalidatePath('/account');
 redirect('/account');
}

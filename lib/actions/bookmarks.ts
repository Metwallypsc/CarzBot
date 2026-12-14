"use server";
import {auth} from "@/auth";
import {sqlClient} from "@/db";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
async function accountId(){const session=await auth();if(!session?.user.id)redirect("/login");return Number(session.user.id);}
export async function saveVehicle(form:FormData){const uid=await accountId();const id=Number(form.get("modelId"));if(!Number.isSafeInteger(id)||id<=0||id>2147483647)return;await sqlClient`INSERT INTO saved_vehicles(user_id,model_id) SELECT ${uid},id FROM car_models WHERE id=${id} ON CONFLICT DO NOTHING`;revalidatePath("/account");redirect("/account");}
export async function removeVehicle(form:FormData){const uid=await accountId();const id=Number(form.get("modelId"));if(!Number.isSafeInteger(id)||id<=0||id>2147483647)return;await sqlClient`DELETE FROM saved_vehicles WHERE user_id=${uid} AND model_id=${id}`;revalidatePath("/account");}
export async function savePart(form:FormData){const uid=await accountId();const id=String(form.get("productId")??"");if(!/^[a-zA-Z0-9:_-]{1,180}$/.test(id))return;await sqlClient`INSERT INTO saved_catalog_parts(user_id,product_id) SELECT DISTINCT ${uid},c.product_id FROM carzbot_catalog.claims c JOIN carzbot_catalog.active_release a USING(sha) WHERE a.slot=1 AND c.product_id=${id} ON CONFLICT DO NOTHING`;revalidatePath("/account");redirect("/account");}
export async function removePart(form:FormData){const uid=await accountId();const id=String(form.get("productId")??"");if(!/^[a-zA-Z0-9:_-]{1,180}$/.test(id))return;await sqlClient`DELETE FROM saved_catalog_parts WHERE user_id=${uid} AND product_id=${id}`;revalidatePath("/account");}

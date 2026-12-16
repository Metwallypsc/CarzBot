import {boundedJson} from "@/lib/bounded-json";
import {isSameOrigin} from "@/lib/guest-session";
import {NextResponse} from "next/server";
import {createHash} from "node:crypto";
import bcrypt from "bcryptjs";
import {z} from "zod";
import {sqlClient} from "@/db";
import {reserveRate} from "@/lib/rate-limit";
const noStore={headers:{"Cache-Control":"no-store"}};
export async function POST(req:Request){
 if(!isSameOrigin(req)||!req.headers.get("content-type")?.startsWith("application/json"))return NextResponse.json({error:"طلب غير صالح"},{status:403,...noStore});
 const v=z.object({token:z.string().regex(/^[0-9a-f]{64}$/),password:z.string().min(12).max(72)}).safeParse(await boundedJson(req));if(!v.success||Buffer.byteLength(v.data.password,"utf8")>72)return NextResponse.json({error:"رابط أو كلمة مرور غير صالحة"},{status:400,...noStore});
 try{if(!(await reserveRate("reset:confirm:global",60)))return NextResponse.json({error:"حاول مرة أخرى لاحقًا"},{status:429,...noStore});const hash=createHash("sha256").update(v.data.token).digest("hex");
 if(!(await sqlClient`SELECT token_hash FROM password_reset_tokens WHERE token_hash=${hash} AND expires_at>now()`).length)return NextResponse.json({error:"الرابط غير صالح أو منتهي"},{status:400,...noStore});
 const passwordHash=await bcrypt.hash(v.data.password,12);
 const changed=await sqlClient`WITH consumed AS (DELETE FROM password_reset_tokens WHERE token_hash=${hash} AND expires_at>now() RETURNING user_id), changed AS (UPDATE users u SET password_hash=${passwordHash} FROM consumed c,account_security s WHERE u.id=c.user_id AND s.user_id=u.id AND s.email_verified=true AND u.role='viewer' RETURNING u.id) UPDATE account_security s SET session_epoch=s.session_epoch+1 FROM changed c WHERE s.user_id=c.id RETURNING s.user_id`;
 if(!changed.length)return NextResponse.json({error:"الرابط غير صالح أو منتهي"},{status:400,...noStore});return NextResponse.json({ok:true},noStore);
 }catch{return NextResponse.json({error:"تعذر استرجاع كلمة المرور مؤقتًا"},{status:503,...noStore});}
}

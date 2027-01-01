import {boundedJson} from "@/lib/bounded-json";
import {isSameOrigin} from "@/lib/guest-session";
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { reportLater } from "@/lib/record-event";
import { z } from "zod";
import { sqlClient } from "@/db";
import { reserveRate } from "@/lib/rate-limit";
const noStore={headers:{"Cache-Control":"no-store"}};
export async function POST(req:Request){
 if(!isSameOrigin(req)||!req.headers.get("content-type")?.startsWith("application/json"))return NextResponse.json({error:"طلب غير صالح"},{status:403,...noStore});
 const v=z.object({token:z.string().regex(/^[0-9a-f]{64}$/),password:z.string().min(12).max(72)}).safeParse(await boundedJson(req));
 if(!v.success||Buffer.byteLength(v.data.password,"utf8")>72)return NextResponse.json({error:"رابط أو كلمة مرور غير صالحة."},{status:400,...noStore});
 const hash=createHash("sha256").update(v.data.token).digest("hex");
 try{
  if(!(await reserveRate("signup:verify:global",60)))return NextResponse.json({error:"حاول مرة أخرى لاحقًا"},{status:429,...noStore});
  if(!(await sqlClient`SELECT token_hash FROM signup_tokens WHERE token_hash=${hash} AND expires_at>now()`).length)return NextResponse.json({error:"الرابط غير صالح أو منتهي."},{status:400,...noStore});
  const passwordHash=await bcrypt.hash(v.data.password,12);
  // Token consumption and account creation are one atomic SQL statement. No privilege supplied by client.
  const rows=await sqlClient`WITH consumed AS (DELETE FROM signup_tokens WHERE token_hash=${hash} AND expires_at>now() RETURNING email,name), created AS (INSERT INTO users(email,name,password_hash,role) SELECT email,name,${passwordHash},'viewer' FROM consumed ON CONFLICT(email) DO NOTHING RETURNING id) INSERT INTO account_security(user_id,email_verified) SELECT id,true FROM created RETURNING user_id`;
  if(!rows.length)return NextResponse.json({error:"الرابط انتهى أو الحساب موجود بالفعل."},{status:400,...noStore});
  reportLater({ kind: 'registration', page: 'register', label: 'credentials' }, String(rows[0].user_id));
  return NextResponse.json({ok:true},noStore);
 }catch{return NextResponse.json({error:"تعذر تأكيد الحساب مؤقتًا."},{status:503,...noStore});}
}

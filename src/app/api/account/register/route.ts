import {boundedJson} from "@/lib/bounded-json";
import {isSameOrigin} from "@/lib/guest-session";
import {authOrigin} from "@/lib/auth-config";
import {privateScope} from "@/lib/rate-limit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { randomBytes, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { sqlClient } from "@/db";
import { emailTransportConfigured, sendAccountEmail } from "@/lib/email";
const schema=z.object({email:z.string().trim().email().max(255),name:z.string().trim().min(1).max(100)});
const noStore={headers:{"Cache-Control":"no-store"}};
const accepted=()=>NextResponse.json({message:"لو البريد صالح ومتاح، هتوصلك رسالة لتأكيد الحساب."},{status:202,...noStore});
export async function POST(req:Request){
 if(!isSameOrigin(req) || !req.headers.get("content-type")?.startsWith("application/json"))return NextResponse.json({error:"طلب غير صالح"},{status:403,...noStore});
 const base=authOrigin();
 if(!emailTransportConfigured()||!base)return NextResponse.json({error:"التسجيل بالبريد غير مفعّل حاليًا."},{status:503,...noStore});
 const parsed=schema.safeParse(await boundedJson(req));
 if(!parsed.success)return NextResponse.json({error:"راجع البيانات."},{status:400,...noStore});
 const {name}=parsed.data;const email=parsed.data.email.toLowerCase();
 try{
  // Global and per-address budgets cap outgoing email and hashing; no spoofable IP headers.
  for(const scope of ["global",privateScope("email",email)]){
   const limit=scope==="global"?30:3;
   const rows=await sqlClient`INSERT INTO signup_limits(scope) VALUES (${scope}) ON CONFLICT(scope) DO UPDATE SET attempts=CASE WHEN signup_limits.window_start < now()-interval '1 hour' THEN 1 ELSE signup_limits.attempts+1 END,window_start=CASE WHEN signup_limits.window_start < now()-interval '1 hour' THEN now() ELSE signup_limits.window_start END WHERE signup_limits.window_start < now()-interval '1 hour' OR signup_limits.attempts < ${limit} RETURNING attempts`;
   if(!rows.length)return accepted();
  }
  if((await sqlClient`SELECT id FROM users WHERE email=${email}`).length)return accepted();
  const token=randomBytes(32).toString("hex");const hash=createHash("sha256").update(token).digest("hex");
  const passwordHash=await bcrypt.hash(randomBytes(32).toString("hex"),12);
  // Replace only expired pending credentials; a stranger cannot overwrite a live pending signup.
  const inserted=await sqlClient`INSERT INTO signup_tokens(token_hash,email,name,password_hash,expires_at) VALUES (${hash},${email},${name},${passwordHash},now()+interval '20 minutes') ON CONFLICT(email) DO UPDATE SET token_hash=excluded.token_hash,name=excluded.name,password_hash=excluded.password_hash,expires_at=excluded.expires_at WHERE signup_tokens.expires_at<now() RETURNING token_hash`;
  if(!inserted.length)return accepted();
  const url=new URL("/register/confirm",base);url.hash=token; // fragment not sent to web server or referrer
  const sent=await sendAccountEmail({to:email,subject:"Confirm your CarzBot account",text:`Only confirm if you requested this account. ${url.toString()}`});
  if(!sent){
   await sqlClient`DELETE FROM signup_tokens WHERE token_hash=${hash}`;
   console.warn("Registration delivery failed");
   return NextResponse.json({error:"تعذر إرسال رسالة التأكيد حاليًا. استخدم تسجيل الدخول بحساب Google أو حاول لاحقًا."},{status:503,...noStore});
  }
  return accepted();
 }catch{return NextResponse.json({error:"تعذر التسجيل مؤقتًا."},{status:503,...noStore});}
}

import {boundedJson} from "@/lib/bounded-json";
import {isSameOrigin} from "@/lib/guest-session";
import {authOrigin} from "@/lib/auth-config";
import {NextResponse} from "next/server";
import {randomBytes,createHash} from "node:crypto";
import {z} from "zod";
import {sqlClient} from "@/db";
import {privateScope,reserveRate} from "@/lib/rate-limit";
import {emailTransportConfigured,sendAccountEmail} from "@/lib/email";
const noStore={headers:{"Cache-Control":"no-store"}};
const accepted=()=>NextResponse.json({message:"لو الحساب مؤهل للاسترجاع، هتوصلك رسالة بالبريد."},{status:202,...noStore});
export async function POST(req:Request){
 if(!isSameOrigin(req)||!req.headers.get("content-type")?.startsWith("application/json"))return NextResponse.json({error:"طلب غير صالح"},{status:403,...noStore});
 const base=authOrigin();
 if(!emailTransportConfigured()||!base)return NextResponse.json({error:"استرجاع كلمة المرور غير مفعّل في البيئة الحالية."},{status:503,...noStore});
 const v=z.object({email:z.string().trim().email().max(255)}).safeParse(await boundedJson(req));if(!v.success)return NextResponse.json({error:"راجع البريد."},{status:400,...noStore});const email=v.data.email.toLowerCase();
 try{
 if(!(await reserveRate("reset:global",30))||!(await reserveRate(privateScope("reset:email",email),3)))return accepted();
 // Only accounts created by our email-proof flow. Never grant an unverified legacy/admin account password reset.
 const [user]=await sqlClient`SELECT u.id FROM users u JOIN account_security s ON s.user_id=u.id WHERE u.email=${email} AND s.email_verified=true AND u.role='viewer'`;
 if(!user)return accepted();const token=randomBytes(32).toString("hex"),hash=createHash("sha256").update(token).digest("hex");
 const rows=await sqlClient`INSERT INTO password_reset_tokens(token_hash,user_id,expires_at) VALUES (${hash},${Number(user.id)},now()+interval '20 minutes') ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at WHERE password_reset_tokens.expires_at<now() RETURNING token_hash`;
 if(!rows.length)return accepted();const url=new URL("/reset/confirm",base);url.hash=token;
 const sent=await sendAccountEmail({to:email,subject:"Reset your CarzBot password",text:`If you requested a password reset, use this link: ${url.toString()}`});
 if(!sent){
  await sqlClient`DELETE FROM password_reset_tokens WHERE token_hash=${hash}`;
  console.warn("Recovery delivery failed");
  return NextResponse.json({error:"تعذر إرسال رسالة الاسترجاع حاليًا. استخدم تسجيل الدخول بحساب Google أو حاول لاحقًا."},{status:503,...noStore});
 }
 return accepted();
 }catch{return NextResponse.json({error:"تعذر استرجاع كلمة المرور مؤقتًا."},{status:503,...noStore});}
}

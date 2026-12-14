import {boundedJson} from '@/lib/bounded-json';
import {z} from 'zod';
import {auth} from '@/auth';
import {isSameOrigin} from '@/lib/guest-session';
import {sqlClient} from '@/db';
import {listOfferProducts} from '@/lib/search/offers';
const schema=z.union([
 z.object({withdraw:z.string().uuid()}).strict(),
 z.object({supplierId:z.number().int().positive().max(2147483647),resultId:z.string().min(1).max(256),
   price:z.string().regex(/^\d{1,9}(?:\.\d{1,2})?$/).refine(v=>Number(v)>0),
   district:z.string().trim().min(2).max(100),phone:z.string().regex(/^\+?\d{8,15}$/).or(z.literal('')),
   stock:z.enum(['available','order','sold_out']),sponsored:z.boolean(),days:z.number().int().min(1).max(30),active:z.boolean()
 }).strict()
]);
export async function POST(request:Request){
 if(!isSameOrigin(request)||!request.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:403});
 const session=await auth();
 if(!session?.user||!['staff','admin'].includes(session.user.role))return new Response(null,{status:403});
 const body=schema.safeParse(await boundedJson(request));
 if(!body.success)return new Response(null,{status:400});
 const d=body.data;
 try{
   if('withdraw' in d){
     await sqlClient`UPDATE carzbot_supplier_offers SET active=false,updated_at=now() WHERE id=${d.withdraw}::uuid`;
   }else{
     if(!(await listOfferProducts()).some(p=>p.id===d.resultId))return new Response(null,{status:422});
     await sqlClient`INSERT INTO carzbot_supplier_offers(supplier_id,result_id,price_egp,district,public_phone,stock,sponsored,active,expires_at)
        VALUES(${d.supplierId},${d.resultId},${d.price},${d.district},${d.phone||null},${d.stock},${d.sponsored},${d.active},now()+${d.days}::int*interval '1 day')
        ON CONFLICT(supplier_id,result_id,district) DO UPDATE SET price_egp=excluded.price_egp,stock=excluded.stock,public_phone=excluded.public_phone,sponsored=excluded.sponsored,active=excluded.active,expires_at=excluded.expires_at,updated_at=now()`;
   }
   return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
 }catch(e){return new Response(null,{status:(e as {code?:string}).code==='23503'?422:503});}
}

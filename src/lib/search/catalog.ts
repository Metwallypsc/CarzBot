import "server-only";
import {referenceLinks} from "./release-search";
import { sqlClient } from "@/db";
export type CatalogProduct = { id:string; manufacturer:string; mpn:string; category:string; claimCount:number };
export const categories:Record<string,string> = {air_filter:"فلتر هواء",oil_filter:"فلتر زيت",cabin_filter:"فلتر تكييف",wiper:"مساحات"};
export function safeSource(value:unknown) {try{const url=new URL(String(value));return url.protocol==="https:"&&!url.username&&!url.password?url.href:null;}catch{return null;}}
export async function catalogPage(page:number){
 const rows=await sqlClient`SELECT product_id,manufacturer,mpn,category,count(*)::int AS claims FROM carzbot_catalog.claims JOIN carzbot_catalog.active_release USING(sha) WHERE slot=1 GROUP BY product_id,manufacturer,mpn,category ORDER BY manufacturer,mpn,product_id LIMIT 25 OFFSET ${(page-1)*24}`;
 return {more:rows.length>24,products:rows.slice(0,24).map(r=>({id:String(r.product_id),manufacturer:String(r.manufacturer),mpn:String(r.mpn),category:String(r.category),claimCount:Number(r.claims)}))};
}
export async function catalogDetail(id:string){
 if(!/^[a-zA-Z0-9:_-]{1,180}$/.test(id))return [];
 const rows=await sqlClient`SELECT c.product_id,c.manufacturer,c.mpn,c.category,c.kind,c.claim,c.source,c.egypt_variant FROM carzbot_catalog.claims c JOIN carzbot_catalog.active_release a USING(sha) WHERE a.slot=1 AND c.product_id=${id} ORDER BY c.kind,c.id LIMIT 501`;
 return rows.map(r=>({id:String(r.product_id),manufacturer:String(r.manufacturer),mpn:String(r.mpn),category:String(r.category),kind:String(r.kind),claim:r.claim as Record<string,unknown>,source:safeSource(r.source),egyptVariant:String(r.egypt_variant)}));
}

export async function sharedReferences(id:string){
 const refs=await referenceLinks(sqlClient,[id]);
 return refs.slice(0,100).map(({link})=>({id:link.id,manufacturer:link.maker,mpn:link.mpn,issuer:link.issuer,oeNumber:link.oe}));
}

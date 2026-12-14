import { NextResponse } from "next/server";
import { sqlClient } from "@/db";
export const dynamic="force-dynamic";
export async function GET(){
 const started=Date.now();
 try{
  const [status]=await sqlClient`SELECT EXISTS(SELECT 1 FROM carzbot_catalog.active_release WHERE slot=1) AS configured,
    EXISTS(SELECT 1 FROM carzbot_catalog.claims c JOIN carzbot_catalog.active_release a USING(sha)
      WHERE a.slot=1 AND c.kind='fitment' AND trim(c.claim->>'brand')<>'' AND trim(c.claim->>'model')<>'') AS catalog_ready,
    (SELECT count(*) FROM search_events WHERE false),
    (SELECT count(*) FROM search_result_feedback WHERE false),
    (SELECT count(*) FROM carzbot_supplier_offers WHERE false)`;
  if(!status?.configured)throw Error('Catalog unavailable');
  return NextResponse.json({status:"ok",publishedCatalog:status.catalog_ready?"ready":"empty"},{headers:{"Cache-Control":"no-store","Server-Timing":"db;dur="+(Date.now()-started)}});
 }catch{
  return NextResponse.json({status:"unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}

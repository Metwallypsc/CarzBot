import { NextResponse } from "next/server";
import { sqlClient } from "@/db";
import { getV2Sql } from "@/lib/v2-db";
import { typesenseHealth } from "@/lib/search/typesense-v2";

export const dynamic="force-dynamic";

async function oracleBridgeHealth(): Promise<boolean> {
  const baseUrl = process.env.CARZBOT_BRIDGE_URL?.trim().replace(/\/+$/, "");
  if (!baseUrl) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(`${baseUrl}/health`, { signal: controller.signal, cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(){
 const started=Date.now();
 try{
  const [status]=await sqlClient`SELECT EXISTS(SELECT 1 FROM carzbot_catalog.active_release WHERE slot=1) AS configured,
    EXISTS(SELECT 1 FROM carzbot_catalog.claims c JOIN carzbot_catalog.active_release a USING(sha)
      WHERE a.slot=1 AND c.kind='fitment' AND trim(c.claim->>'brand')<>'' AND trim(c.claim->>'model')<>'') AS catalog_ready,
    (to_regclass('carzbot_catalog.vehicle_models') IS NOT NULL AND
     to_regclass('carzbot_catalog.vehicle_observations') IS NOT NULL AND
     to_regclass('carzbot_catalog.vehicle_sources') IS NOT NULL AND
     to_regclass('carzbot_catalog.model_photos') IS NOT NULL AND
     to_regclass('saved_model_years') IS NOT NULL AND
     EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('carzbot_catalog.vehicle_observations')
       AND attname='powertrains' AND NOT attisdropped)) AS directory_installed,
    (SELECT count(*) FROM search_events WHERE false),
    (SELECT count(*) FROM search_result_feedback WHERE false),
    (SELECT count(*) FROM carzbot_supplier_offers WHERE false)`;
  if(!status?.configured)throw Error('Catalog unavailable');
  let modelDirectory="migration_required";
  if(status.directory_installed){
    const [directory]=await sqlClient`SELECT EXISTS(SELECT 1 FROM carzbot_catalog.vehicle_observations
      JOIN carzbot_catalog.vehicle_models USING(make_key,model_key)
      JOIN carzbot_catalog.vehicle_sources USING(provider)) AS populated,
      (SELECT count(*) FROM saved_model_years WHERE false),
      (SELECT count(*) FROM carzbot_catalog.model_photos WHERE false)`;
    modelDirectory=directory.populated?"ready":"empty";
  }

  const [ts, bridgeOk, v2Counts] = await Promise.all([
    typesenseHealth(),
    oracleBridgeHealth(),
    (async () => {
      const v2 = getV2Sql();
      if (!v2) return null;
      try {
        const rows = await v2`SELECT
          (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles v
             JOIN carzbot_v2.families f ON f.slug = v.family_slug
             WHERE v.active = TRUE AND f.active = TRUE) AS vehicles,
          (SELECT count(*)::int FROM carzbot_v2.part_groups pg
             JOIN carzbot_v2.families f ON f.slug = pg.family_slug
             WHERE pg.active = TRUE AND f.active = TRUE) AS part_groups,
          (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
             JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
             JOIN carzbot_v2.families f ON f.slug = pg.family_slug
             WHERE pg.active = TRUE AND f.active = TRUE AND vf.is_egypt_market = TRUE) AS fitments,
          (SELECT count(*)::int FROM carzbot_v2.llm_extractions WHERE status='pending') AS pending_extractions`;
        return rows[0] ?? null;
      } catch {
        return null;
      }
    })(),
  ]);

  return NextResponse.json(
    {
      status: "ok",
      modelDirectory,
      publishedCatalog: status.catalog_ready ? "ready" : "empty",
      engineV2: {
        typesense: ts.ok ? "ready" : "unconfigured",
        typesenseDocs: ts.numDocuments ?? 0,
        oracleRedisBridge: bridgeOk ? "ready" : "unconfigured",
        v2Catalog: v2Counts ? "ready" : "unconfigured",
        v2Stats: v2Counts,
      },
    },
    { headers: { "Cache-Control": "no-store", "Server-Timing": "db;dur=" + (Date.now() - started) } },
  );
 }catch{
  return NextResponse.json({status:"unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}

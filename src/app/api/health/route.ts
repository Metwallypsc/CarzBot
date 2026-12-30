import { NextResponse } from "next/server";
import { sqlClient } from "@/db";
import { getV2Sql } from "@/lib/v2-db";
import { typesenseHealth } from "@/lib/search/typesense-v2";

export const dynamic = "force-dynamic";

async function oracleBridgeHealth(): Promise<boolean> {
  const baseUrl = process.env.CARZBOT_BRIDGE_URL?.trim().replace(/\/+$/, "");
  if (!baseUrl) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(`${baseUrl}/internal/health`, { signal: controller.signal, cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  const started = Date.now();
  try {
    const v2 = getV2Sql();
    const [, ts, bridgeOk, v2Counts] = await Promise.all([
      sqlClient`SELECT
        (SELECT count(*) FROM search_events WHERE false),
        (SELECT count(*) FROM search_result_feedback WHERE false),
        (SELECT count(*) FROM carzbot_supplier_offers WHERE false)`,
      typesenseHealth(),
      oracleBridgeHealth(),
      (async () => {
        if (!v2) return null;
        try {
          const rows = await v2`SELECT
            (SELECT count(*)::int FROM carzbot_v2.families WHERE active = TRUE) AS families,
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

    const ready = Boolean(v2Counts && Number(v2Counts.part_groups) > 0 && Number(v2Counts.vehicles) > 0);
    if (!ready) {
      return NextResponse.json({ status: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }

    return NextResponse.json(
      {
        status: "ok",
        modelDirectory: "ready",
        publishedCatalog: "ready",
        engineV2: {
          typesense: ts.ok ? "ready" : "unconfigured",
          typesenseDocs: ts.numDocuments ?? 0,
          oracleRedisBridge: bridgeOk ? "ready" : "unconfigured",
          v2Catalog: "ready",
          v2Stats: v2Counts,
        },
      },
      { headers: { "Cache-Control": "no-store", "Server-Timing": "db;dur=" + (Date.now() - started) } },
    );
  } catch {
    return NextResponse.json({ status: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

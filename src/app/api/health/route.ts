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
    const res = await fetch(`${baseUrl}/health`, { signal: controller.signal, cache: "no-store" });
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
    const [app, ts, bridgeOk, v2Counts] = await Promise.all([
      sqlClient`SELECT
        (SELECT count(*) FROM users WHERE false),
        (SELECT count(*) FROM search_events WHERE false),
        to_regclass('public.product_events') IS NOT NULL AND
        to_regclass('public.activity_counts') IS NOT NULL AS analytics_ready,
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
        ...(process.env.CARZBOT_STAGING === "1" ? { environment: "staging" } : {}),
        analytics: app[0]?.analytics_ready ? "ready" : "unconfigured",
        release: process.env.VERCEL_GIT_COMMIT_SHA?.match(/^[0-9a-f]{40}$/i)?.[0]?.slice(0, 12) ?? null,
        modelDirectory: "ready",
        publishedCatalog: "ready",
        engineV2: {
          typesense: ts.ok ? "ready" : process.env.TYPESENSE_URL?.trim() ? "unavailable" : "unconfigured",
          typesenseDocs: ts.numDocuments ?? null,
          indexCountMatches: ts.ok ? ts.numDocuments === Number(v2Counts?.part_groups) : null,
          oracleRedisBridge: bridgeOk ? "ready" : process.env.CARZBOT_BRIDGE_URL?.trim() ? "unavailable" : "unconfigured",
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

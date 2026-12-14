import { sqlClient } from "@/db";
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const [row] = await sqlClient`SELECT to_regclass('carzbot_catalog.active_release') IS NOT NULL
      AND to_regclass('search_events') IS NOT NULL
      AND to_regclass('search_result_feedback') IS NOT NULL
      AND to_regclass('auth_rate_limits') IS NOT NULL
      AND to_regclass('carzbot_supplier_offers') IS NOT NULL AS ready`;
    return Response.json({status:"ok", searchSchema: row.ready ? "ready" : "pending"}, {headers});
  } catch {
    return Response.json({status:"unavailable"}, {status:503, headers});
  }
}

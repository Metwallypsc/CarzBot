import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import { boundedJson } from '@/lib/bounded-json';
import { isSameOrigin } from '@/lib/guest-session';
import { getV2Sql } from '@/lib/v2-db';
import { bridgeTriggerAgent, bridgeUploadToInbox } from '@/lib/oracle-bridge';
import { typesenseHealth } from '@/lib/search/typesense-v2';

export const dynamic = 'force-dynamic';

const postSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('trigger_agent'),
    agent: z.enum([
      'nightly-egypt-sync',
      'daily-flywheel-and-backup',
      'inbox-ai-extractor',
      'weekly-public-harvester',
      'egypt-web-harvester',
      'ai-enrichment-agent',
    ]),
  }),
  z.object({
    action: z.literal('upload_inbox'),
    filename: z.string().trim().min(3).max(90),
    content: z.string().trim().min(12).max(80_000),
    triggerNow: z.boolean().default(true),
  }),
]);

async function requireStaff() {
  const session = await auth();
  if (!session?.user || !['admin', 'staff'].includes(session.user.role)) return null;
  return session;
}

export async function GET() {
  const session = await requireStaff();
  if (!session) return new NextResponse(null, { status: 403 });

  const sql = getV2Sql();
  if (!sql) {
    return NextResponse.json({ error: 'V2 database not configured' }, { status: 503 });
  }

  try {
    const [countsRows, sources, runs, ts] = await Promise.all([
      sql`
        SELECT
          (SELECT count(*)::int FROM carzbot_v2.families WHERE active = TRUE) AS families,
          (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles) AS vehicles,
          (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles WHERE sold_in_egypt = TRUE) AS egypt_sold_vehicles,
          (SELECT count(*)::int FROM carzbot_v2.vehicle_aliases WHERE active = TRUE) AS aliases,
          (SELECT count(*)::int FROM carzbot_v2.part_groups) AS part_groups,
          (SELECT count(*)::int FROM carzbot_v2.part_numbers) AS part_numbers,
          (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments) AS fitments,
          (SELECT count(*)::int FROM carzbot_v2.curated_overrides WHERE active = TRUE) AS overrides,
          (SELECT count(*)::int FROM carzbot_v2.llm_extractions WHERE status = 'pending') AS pending_extractions,
          (SELECT count(*)::int FROM carzbot_v2.diagnostic_rules WHERE active = TRUE) AS diagnostic_rules,
          (SELECT count(*)::int FROM carzbot_v2.demand_backlog WHERE status = 'open') AS open_demand,
          (SELECT count(*)::int FROM carzbot_v2.data_sources WHERE enabled = TRUE) AS data_sources,
          (SELECT count(*)::int FROM carzbot_v2.ingestion_runs) AS total_runs
      `,
      sql`
        SELECT slug, name, agent_name, source_type, target_uri, schedule_cron,
               trust_tier, enabled, last_run_at, last_status, last_records_count, notes
        FROM carzbot_v2.data_sources
        ORDER BY source_type ASC, slug ASC
      `,
      sql`
        SELECT id, agent_name, source_slug, flow_run_id, trigger_kind, status,
               started_at, finished_at, duration_ms, records_read, records_written,
               records_quarantined, error_message
        FROM carzbot_v2.ingestion_runs
        ORDER BY started_at DESC
        LIMIT 25
      `,
      typesenseHealth().catch(() => ({ ok: false })),
    ]);

    return NextResponse.json(
      {
        counts: countsRows[0] ?? {},
        sources,
        runs,
        typesense: ts,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    console.error('Admin agents GET failed', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'تعذر تحميل بيانات الوكلاء وقاعدة البيانات الديناميكية' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json')) {
    return new NextResponse(null, { status: 403 });
  }
  const session = await requireStaff();
  if (!session) return new NextResponse(null, { status: 403 });

  const parsed = postSchema.safeParse(await boundedJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });
  }

  const d = parsed.data;
  if (d.action === 'trigger_agent') {
    const res = await bridgeTriggerAgent(d.agent);
    if (!res?.ok) {
      return NextResponse.json({ error: 'تعذر تشغيل الوكيل على خادم Oracle' }, { status: 502 });
    }
    return NextResponse.json({
      ok: true,
      status: res.status,
      agent: d.agent,
      flowRunId: res.flowRunId ?? null,
    });
  }

  if (d.action === 'upload_inbox') {
    const res = await bridgeUploadToInbox({
      filename: d.filename,
      content: d.content,
      triggerNow: d.triggerNow,
    });
    if (!res?.ok) {
      return NextResponse.json({ error: 'تعذر رفع الملف إلى S3 Bronze Inbox على خادم Oracle' }, { status: 502 });
    }
    return NextResponse.json({
      ok: true,
      s3Key: res.s3Key,
      flowRunId: res.flowRunId ?? null,
    });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}

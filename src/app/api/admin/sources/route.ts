import { auth } from '@/auth';
import { csv } from '@/lib/report-range';
import { filters, sourceRows } from '@/lib/source-review';

export async function GET(request: Request) {
  const session = await auth();
  if (!session || !['admin', 'staff'].includes(session.user.role) || process.env.CARZBOT_STAGING !== '1')
    return new Response(null, { status: 403 });
  try {
    const rows = await sourceRows(filters(Object.fromEntries(new URL(request.url).searchParams)), true);
    const fields = [
      'source',
      'kind',
      'brand',
      'code',
      'context',
      'mentions',
      'disposition',
      'checked_at',
      'source_at',
    ];
    return new Response(csv([fields, ...rows.map((r) => fields.map((k) => String(r[k] ?? '')))]), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'attachment; filename="carzbot-research-only.csv"',
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}

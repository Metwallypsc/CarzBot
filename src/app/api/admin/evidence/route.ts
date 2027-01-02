import { evidenceColumns } from '@/lib/evidence-export';
import { auth } from '@/auth';
import { csv } from '@/lib/report-range';
import { evidenceList, queryOptions } from '@/lib/evidence';

export async function GET(req: Request) {
  const session = await auth();
  if (!session || !['admin', 'staff'].includes(session.user.role)) return new Response(null, { status: 403 });
  const filters = queryOptions(Object.fromEntries(new URL(req.url).searchParams));
  try {
    const rows = await evidenceList(filters, true);
    const keys = [...evidenceColumns];
    return new Response(csv([keys, ...rows.map((r) => keys.map((k) => String(r[k] ?? '')))]), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="carzbot-evidence.csv"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}

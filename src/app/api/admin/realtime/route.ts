import { auth } from '@/auth';
import { recentSearches } from '@/lib/traffic-report';

export async function GET() {
  const headers = { 'Cache-Control': 'private, no-store' };
  const session = await auth();
  if (!session || !['admin', 'staff'].includes(session.user.role))
    return new Response(null, { status: 403, headers });
  try {
    return Response.json(await recentSearches(), { headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}

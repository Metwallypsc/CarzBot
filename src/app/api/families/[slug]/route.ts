import { NextResponse } from 'next/server';
import { listAllFamiliesLive, loadFamilyBySlug } from '@/lib/search/families/live-catalog';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  if (slug === 'list') {
    const families = await listAllFamiliesLive();
    return NextResponse.json(
      { families },
      { headers: { 'Cache-Control': 'public, max-age=300' } }
    );
  }
  const loaded = await loadFamilyBySlug(slug);
  if (!loaded) {
    return NextResponse.json({ error: 'Family not found' }, { status: 404 });
  }
  return NextResponse.json(
    { ...loaded.family, ownerReports: loaded.ownerReports, connectedFamilies: loaded.connectedFamilies },
    { headers: { 'Cache-Control': 'public, max-age=300' } }
  );
}

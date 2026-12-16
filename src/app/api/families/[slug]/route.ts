import { NextResponse } from 'next/server';
import { getFamily, listFamilies } from '@/lib/search/families';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  if (slug === 'list') {
    return NextResponse.json(
      { families: listFamilies() },
      { headers: { 'Cache-Control': 'public, max-age=300' } }
    );
  }
  const family = getFamily(slug);
  if (!family) {
    return NextResponse.json({ error: 'Family not found' }, { status: 404 });
  }
  return NextResponse.json(family, {
    headers: { 'Cache-Control': 'public, max-age=300' },
  });
}

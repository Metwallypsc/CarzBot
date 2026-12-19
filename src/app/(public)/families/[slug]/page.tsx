import { notFound } from 'next/navigation';
import { loadFamilyBySlug } from '@/lib/search/families/live-catalog';
import { FamilyExplorer } from '@/components/family-explorer';

export const dynamic = 'force-dynamic';

export default async function FamilyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ model?: string; system?: string; q?: string; tab?: string; brand?: string }>;
}) {
  const { slug } = await params;
  const loaded = await loadFamilyBySlug(slug);
  if (!loaded) notFound();
  const sp = await searchParams;

  return (
    <FamilyExplorer
      data={loaded.family}
      ownerReports={loaded.ownerReports}
      familyBrands={loaded.brands}
      connectedFamilies={loaded.connectedFamilies}
      initialTab={sp.tab === 'owners' && loaded.ownerReports.length > 0 ? 'owners' : 'verified'}
      initialModel={typeof sp.model === 'string' && sp.model ? sp.model : 'all'}
      initialSystem={typeof sp.system === 'string' && sp.system ? sp.system : 'all'}
      initialQuery={typeof sp.q === 'string' ? sp.q : ''}
    />
  );
}

import { notFound } from 'next/navigation';
import { getFamily, getFamilyOwnerReports } from '@/lib/search/families';
import { FamilyExplorer } from '@/components/family-explorer';

export default async function FamilyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ model?: string; system?: string; q?: string; tab?: string }>;
}) {
  const { slug } = await params;
  const family = getFamily(slug);
  if (!family) notFound();
  const ownerReports = getFamilyOwnerReports(slug);
  const sp = await searchParams;

  return (
    <FamilyExplorer
      data={family}
      ownerReports={ownerReports}
      initialTab={sp.tab === 'owners' ? 'owners' : 'verified'}
      initialModel={typeof sp.model === 'string' && sp.model ? sp.model : 'all'}
      initialSystem={typeof sp.system === 'string' && sp.system ? sp.system : 'all'}
      initialQuery={typeof sp.q === 'string' ? sp.q : ''}
    />
  );
}

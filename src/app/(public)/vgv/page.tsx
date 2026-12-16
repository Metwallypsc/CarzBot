import { redirect } from 'next/navigation';

export default async function VgvLegacyRedirect({
  searchParams,
}: {
  searchParams: Promise<{ model?: string; system?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  if (typeof sp.model === 'string' && sp.model) qs.set('model', sp.model);
  if (typeof sp.system === 'string' && sp.system) qs.set('system', sp.system);
  if (typeof sp.q === 'string' && sp.q) qs.set('q', sp.q);
  const tail = qs.toString() ? `?${qs.toString()}` : '';
  redirect(`/families/vgv${tail}`);
}

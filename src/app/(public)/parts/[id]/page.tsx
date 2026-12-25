import { getText, getEnglish } from '@/lib/locale';
import Link from 'next/link';
import { FamilyPartCard } from '@/components/family-part-card';
import { getV2PartById } from '@/lib/search/typesense-v2';
import { savePart } from '@/lib/actions/bookmarks';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function PartPage({ params }: { params: Promise<{ id: string }> }) {
  const [t, en] = await Promise.all([getText(), getEnglish()]);

  let id: string;
  try {
    id = decodeURIComponent((await params).id);
  } catch {
    notFound();
  }

  // Strictly serve active, non-suppressed parts from Neon `carzbot_v2` (quarantined & hidden-family parts 404).
  const v2Found = await getV2PartById(id);
  if (!v2Found) notFound();

  return (
    <section className="mx-auto w-full max-w-4xl space-y-5 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/families/${v2Found.familySlug}`} className="text-sm font-bold text-teal-900 underline">
          {en ? '← Back to Car Family' : 'العودة لعائلة السيارات →'}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <form action={savePart}>
            <input type="hidden" name="productId" value={v2Found.part.id} />
            <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
              {t('حفظ القطعة في حسابي')}
            </button>
          </form>
          <Link href="/search" className="text-sm font-bold text-slate-600 underline">
            {t('بحث جديد')}
          </Link>
        </div>
      </div>
      <FamilyPartCard part={v2Found.part} detail />
    </section>
  );
}

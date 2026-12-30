"use client";
import { useEnglish } from './language';
import { ZoomPhoto } from './zoom-photo';
import { FilterIllustration } from './filter-guide';
import { getPartCategoryPhoto } from '@/lib/search/part-photos';
import { cdnImageUrl } from '@/lib/media-cdn';
import { Wrench } from 'lucide-react';

export function PartVisual({
  category,
  label,
  hintText,
  size = 'md',
}: {
  category: string;
  label: string;
  hintText?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const en = useEnglish();
  const photo = getPartCategoryPhoto(category, hintText || label);
  const box =
    size === 'lg'
      ? 'h-32 w-40 sm:h-36 sm:w-48'
      : size === 'sm'
        ? 'h-16 w-20'
        : 'h-24 w-28 sm:h-28 sm:w-36';

  if (photo) {
    const isStudio = photo.kind === 'studio_illustration';
    const credit = isStudio
      ? en
        ? 'CarzBot Studio · Representative part illustration'
        : 'CarzBot Studio · صورة توضيحية لنوع القطعة'
      : `${photo.author} · ${photo.license} · Wikimedia Commons`;
    return (
      <figure className="shrink-0">
        <div className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 ${box}`}>
          <ZoomPhoto
            src={cdnImageUrl(photo.src)}
            alt={label}
            credit={credit}
            width={size === 'lg' ? 192 : size === 'sm' ? 80 : 144}
            height={size === 'lg' ? 144 : size === 'sm' ? 64 : 112}
            className="h-full w-full object-cover"
          />
          <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/65 px-1.5 py-0.5 text-center text-[10px] font-medium text-white">
            {isStudio
              ? en ? 'Part illustration' : 'صورة توضيحية'
              : en ? 'Part type photo' : 'صورة نوع القطعة'}
          </span>
        </div>
        {size === 'lg' && !isStudio && (
          <figcaption className="mt-1 max-w-48 text-[10px] leading-4 text-slate-500" dir="ltr">
            <a href={photo.source} target="_blank" rel="noreferrer" className="underline">
              {photo.author}
            </a>{' '}
            ·{' '}
            <a href={photo.licenseUrl} target="_blank" rel="noreferrer" className="underline">
              {photo.license}
            </a>
          </figcaption>
        )}
      </figure>
    );
  }

  if (category.endsWith('_filter')) {
    return (
      <div className={`shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-2 ${box}`}>
        <FilterIllustration category={category} />
      </div>
    );
  }

  return (
    <div className={`grid shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-teal-800 ${box}`}>
      <Wrench size={size === 'sm' ? 20 : 28} aria-hidden />
    </div>
  );
}

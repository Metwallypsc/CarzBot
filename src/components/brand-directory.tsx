'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Search, ArrowUpRight } from 'lucide-react';
import { brandArabic, browseCars, type Car } from '@/lib/catalog';
import { measure } from './measurement';

function Mark({ brand }: { brand: string }) {
  const slug = brand
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll(' ', '-');
  return brand in brandArabic && brand !== 'VGV' ? (
    <Image
      src={'/brands/' + slug + '.png'}
      unoptimized
      width={64}
      height={40}
      alt=""
      className="h-10 w-16 object-contain"
    />
  ) : (
    <b className="flex h-10 items-center text-xl font-black italic tracking-tight text-slate-800">{brand}</b>
  );
}

export function BrandDirectory({ cars, en }: { cars: Car[]; en: boolean }) {
  const [brand, setBrand] = useState('');
  const [term, setTerm] = useState('');
  const [year, setYear] = useState('');
  const [order, setOrder] = useState('name');
  const [page, setPage] = useState(0);
  const results = browseCars(cars, term, brand, year, order);
  const makes = [...new Set(cars.map((c) => c.brand))].sort();
  const available = cars.filter((c) => !brand || c.brand === brand);
  const years = [
    ...new Set(
      available.flatMap((c) =>
        Array.from({ length: Math.min(120, c.last - c.first + 1) }, (_, i) => c.first + i),
      ),
    ),
  ].sort((a, b) => b - a);
  const home = !brand && !term && !year;
  const size = 12;
  function choose(make: string) {
    setBrand(make);
    setTerm('');
    setYear('');
    setPage(0);
    if (make) measure('brand', undefined, make);
  }
  const field = 'rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900';
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-8">
      <header className="space-y-3">
        <p className="text-sm font-bold text-teal-700">
          {en ? 'Egypt vehicle directory' : 'دليل سيارات السوق المصري'}
        </p>
        <h1 className="text-3xl font-black text-teal-950">
          {brand || (en ? 'Find your car' : 'اختار عربيتك')}
        </h1>
        <p className="text-sm text-slate-600">
          {en
            ? 'Choose a brand or search by model. Confirm engine and year before selecting parts.'
            : 'اختار الماركة أو ابحث بالموديل. اتأكد من المحرك والسنة قبل اختيار القطعة.'}
        </p>
      </header>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
        <label className="col-span-2 flex min-w-0 items-center gap-2 rounded-xl border bg-white px-3 sm:col-span-1">
          <Search size={18} className="shrink-0 text-teal-800" />
          <input
            type="search"
            aria-label={en ? 'Brand or model' : 'الماركة أو الموديل'}
            list="car-suggestions"
            className="w-full min-w-0 py-3 text-sm"
            maxLength={65}
            placeholder={en ? 'Try Corolla or تويوتا' : 'مثلاً تويوتا أو Corolla'}
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <datalist id="car-suggestions">
          {term && results.slice(0, 8).map((c) => <option key={c.id} value={c.brand + ' ' + c.model} />)}
        </datalist>
        <select
          aria-label={en ? 'Brand' : 'الماركة'}
          className={field}
          value={brand}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">{en ? 'All brands' : 'كل الماركات'}</option>
          {makes.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select
          aria-label={en ? 'Year' : 'السنة'}
          className={field}
          value={year}
          onChange={(e) => {
            setYear(e.target.value);
            setPage(0);
            measure('feature', 'filter');
          }}
        >
          <option value="">{en ? 'All years' : 'كل السنوات'}</option>
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
        {!home && (
          <select
            className={field}
            aria-label={en ? 'Order' : 'الترتيب'}
            value={order}
            onChange={(e) => {
              setOrder(e.target.value);
              setPage(0);
            }}
          >
            <option value="name">{en ? 'Name' : 'الاسم'}</option>
            <option value="latest">{en ? 'Newest' : 'الأحدث'}</option>
          </select>
        )}
      </div>
      {home ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {makes.map((make) => (
            <button
              key={make}
              onClick={() => choose(make)}
              className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 transition hover:border-teal-600 hover:shadow-sm"
            >
              <Mark brand={make} />
              <span className="text-sm font-black text-slate-900">{make}</span>
              <span className="text-xs text-slate-500">
                {!en && brandArabic[make]} · {cars.filter((c) => c.brand === make).length}{' '}
                {en ? 'variants' : 'فئة'}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="flex justify-between text-sm">
            <p aria-live="polite">
              {results.length} {en ? 'matching variants' : 'فئة مطابقة'}
            </p>
            <button className="font-bold text-teal-800 underline" onClick={() => choose('')}>
              {en ? 'All brands' : 'رجوع لكل الماركات'}
            </button>
          </div>
          {!results.length && (
            <p className="rounded-2xl border p-6">
              {en ? 'No match. Try another year or model.' : 'مفيش تطابق. جرّب سنة أو موديل تاني.'}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.slice(page * size, (page + 1) * size).map((c) => {
              const q = [c.brand, c.model.replace(/\s*\(.+\)$/, '').trim(), year].filter(Boolean).join(' ');
              return (
                <article key={c.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Mark brand={c.brand} />
                    <bdi className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-900">
                      {c.years}
                    </bdi>
                  </div>
                  <h2 className="font-black text-teal-950">
                    <bdi>
                      {c.brand} {c.model}
                    </bdi>
                  </h2>
                  {!en && c.arabic && <p className="text-sm">{c.arabic}</p>}
                  <p className="text-xs text-slate-500">
                    <bdi>{[c.generation, c.power?.toUpperCase()].filter(Boolean).join(' · ')}</bdi>
                  </p>
                  <p dir="ltr" className="break-words text-sm leading-6 text-slate-600">
                    {c.engines.join(' · ')}
                  </p>
                  <Link
                    prefetch={false}
                    href={'/search?q=' + encodeURIComponent(q)}
                    onClick={() => measure('model', undefined, c.brand, c.model)}
                    className="mt-auto flex items-center justify-between rounded-xl bg-teal-900 px-4 py-3 text-sm font-bold text-white"
                  >
                    {en ? 'Search parts' : 'بحث عن قطع الغيار'}
                    <ArrowUpRight size={16} />
                  </Link>
                  <Link
                    prefetch={false}
                    href={'/families/' + encodeURIComponent(c.family)}
                    className="text-center text-xs font-semibold text-teal-800 underline"
                  >
                    {en ? 'Shared parts and technical details' : 'القطع المشتركة والتفاصيل الفنية'}
                  </Link>
                </article>
              );
            })}
          </div>
          {results.length > size && (
            <div className="flex justify-center gap-5">
              <button className="disabled:opacity-40" disabled={!page} onClick={() => setPage(page - 1)}>
                {en ? 'Previous' : 'السابق'}
              </button>
              <bdi>
                {page + 1} / {Math.ceil(results.length / size)}
              </bdi>
              <button
                className="disabled:opacity-40"
                disabled={(page + 1) * size >= results.length}
                onClick={() => setPage(page + 1)}
              >
                {en ? 'Next' : 'التالي'}
              </button>
            </div>
          )}
        </>
      )}
      <Link href="/families" className="inline-block text-sm font-bold text-teal-800 underline">
        {en ? 'Explore shared platforms' : 'استكشف المنصات المشتركة'}
      </Link>
    </div>
  );
}

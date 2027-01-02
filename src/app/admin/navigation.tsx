'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpenCheck,
  Boxes,
  CarFront,
  CircleGauge,
  Database,
  FileSearch,
  FileStack,
  LayoutDashboard,
  ListChecks,
  MessageSquareText,
  Search,
  ShoppingBag,
  Store,
  Tags,
  X,
} from 'lucide-react';

const sections = [
  { title: 'التقارير', ids: ['admin', 'search-analytics', 'feedback'] },
  { title: 'كتالوج السيارات', ids: ['parts', 'evidence', 'car-models', 'car-makes', 'catalogs'] },
  { title: 'التجارة', ids: ['offers', 'suppliers'] },
  { title: 'التشغيل', ids: ['data', 'sources', 'agents', 'review'] },
];
const icons: Record<string, typeof Search> = {
  admin: LayoutDashboard,
  'search-analytics': Activity,
  feedback: MessageSquareText,
  parts: Boxes,
  evidence: BookOpenCheck,
  'car-models': CarFront,
  'car-makes': Tags,
  catalogs: FileStack,
  offers: ShoppingBag,
  suppliers: Store,
  data: Database,
  sources: FileSearch,
  agents: CircleGauge,
  review: ListChecks,
};
export function AdminNavigation({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  const active = useRef<HTMLAnchorElement>(null);
  const [filter, setFilter] = useState('');
  useEffect(() => {
    if (window.innerWidth < 768) active.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [path]);
  const groups = [
    ...sections,
    {
      title: 'أدوات إضافية',
      ids: items.map((i) => i.href.split('/').pop()!).filter((k) => !sections.some((s) => s.ids.includes(k))),
    },
  ];
  const matching = items.filter((i) =>
    (i.label + ' ' + i.href).toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <>
      <div className="relative mx-1 hidden md:block">
        <Search className="absolute start-3 top-2.5 text-slate-500" size={15} />
        <input
          aria-label="بحث في أقسام الإدارة"
          className="w-full rounded-full bg-slate-100 py-2 ps-9 pe-7 text-xs"
          placeholder="البحث في الأقسام"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setFilter('');
          }}
        />
        {filter && (
          <button aria-label="مسح البحث" className="absolute end-2 top-2" onClick={() => setFilter('')}>
            <X size={16} />
          </button>
        )}
      </div>
      <nav aria-label="أقسام الإدارة" className="flex gap-1 overflow-x-auto md:block md:overflow-y-auto">
        {groups.map((group) => {
          const links = group.ids
            .map((id) => matching.find((i) => i.href.split('/').pop() === id))
            .filter((i) => !!i);
          if (!links.length) return null;
          return (
            <div key={group.title} className="flex shrink-0 gap-1 md:mb-3 md:block">
              <p className="mb-1 hidden px-3 text-[11px] font-bold text-slate-500 md:block">{group.title}</p>
              {links.map(({ href, label }) => {
                const current = path === href || (href !== '/admin' && path.startsWith(href + '/'));
                const Icon = icons[href.split('/').pop()!] ?? ListChecks;
                return (
                  <Link
                    key={href}
                    ref={current ? active : null}
                    aria-current={current ? 'page' : undefined}
                    href={href}
                    onClick={() => setFilter('')}
                    prefetch={false}
                    className={
                      'flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-semibold ' +
                      (current
                        ? 'bg-[#dbe9ff] font-bold text-[#12479c]'
                        : 'text-slate-700 hover:bg-slate-100')
                    }
                  >
                    <Icon size={17} strokeWidth={1.8} />
                    {label}
                  </Link>
                );
              })}
            </div>
          );
        })}
        {!matching.length && (
          <button onClick={() => setFilter('')} className="p-3 text-xs text-blue-700">
            عرض كل الأقسام
          </button>
        )}
      </nav>
    </>
  );
}

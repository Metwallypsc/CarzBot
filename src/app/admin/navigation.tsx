'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

export function AdminNavigation({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (window.innerWidth < 768) active.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [path]);
  return (
    <nav aria-label="أقسام الإدارة" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map((item) => {
        const current = path === item.href || (item.href !== '/admin' && path.startsWith(item.href + '/'));
        return (
          <Link
            key={item.href}
            ref={current ? active : null}
            aria-current={current ? 'page' : undefined}
            href={item.href}
            prefetch={false}
            className={
              'shrink-0 rounded-lg px-3 py-2 text-sm ' +
              (current ? 'bg-teal-900 font-bold text-white' : 'hover:bg-muted')
            }
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

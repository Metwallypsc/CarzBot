'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { channel, pageName, type Action } from '@/lib/analytics';

function cookie(key: string) {
  return document.cookie
    .split('; ')
    .find((v) => v.startsWith(key + '='))
    ?.split('=')[1];
}

function save(key: string, value: string, seconds: number) {
  document.cookie =
    key +
    '=' +
    value +
    '; Path=/; SameSite=Lax; Max-Age=' +
    seconds +
    (location.protocol === 'https:' ? '; Secure' : '');
}

function blocked() {
  return (
    navigator.doNotTrack === '1' ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl
  );
}

export function measure(
  kind: 'view' | 'click' | 'feature' | 'brand' | 'model' | 'failure',
  label?: Action,
  brand?: string,
  model?: string,
) {
  try {
    if (blocked() || cookie('cb_measure') !== '1' || !crypto.randomUUID) return;
    if (!cookie('cb_visitor')) save('cb_visitor', crypto.randomUUID(), 180 * 86400);
    const visit = cookie('cb_visit');
    save('cb_visit', visit || crypto.randomUUID(), 1800);
    save('cb_source', (visit && cookie('cb_source')) || channel(location.href, document.referrer), 1800);
    void fetch('/api/activity', {
      method: 'POST',
      keepalive: true,
      referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, page: pageName(location.pathname), label, brand, model }),
    }).catch(() => {});
  } catch {
    /* Analytics cannot interrupt navigation. */
  }
}

export function Measurement({ en }: { en: boolean }) {
  const path = usePathname();
  const last = useRef('');
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const active = !blocked() && cookie('cb_measure') === '1';
    // Read the browser preference after hydration.
    queueMicrotask(() => setEnabled(active));
    if (last.current !== path) measure('view');
    last.current = path;
    function click(e: MouseEvent) {
      const el = e.target instanceof Element && e.target.closest('button,a');
      if (!el || el.closest('[data-private]')) return;
      if (el.closest('.cb-search')) measure('feature','search');
      else if (el.matches('a[href^="https://wa.me/"]')) measure('feature','offer');
      else if (el.matches('a[href^="/vin"]')) measure('feature','vin');
      else if (el.matches('a[href="/contribute"]')) measure('feature','contribute');
      measure(
        'click',
        el.tagName === 'A' ? 'link' : el.getAttribute('type') === 'submit' ? 'submit' : 'button',
      );
    }
    if (enabled) document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, [path, enabled]);

  return (
    <label data-private className="inline-flex items-center gap-2 py-2">
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => {
          const on = e.target.checked && !blocked();
          setEnabled(Boolean(on));
          save('cb_measure', on ? '1' : '', on ? 180 * 86400 : 0);
          if (on) measure('view');
          else for (const key of ['cb_visitor', 'cb_visit', 'cb_source']) save(key, '', 0);
        }}
      />
      {en ? 'Allow optional usage analytics' : 'السماح بإحصاءات الاستخدام الاختيارية'}
    </label>
  );
}

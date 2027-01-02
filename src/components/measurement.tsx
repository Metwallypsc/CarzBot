'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { channel, pageName, type Action } from '@/lib/analytics';

function blocked() {
  return navigator.doNotTrack === '1' ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
}

// Keep only the entry channel for this document. Do not store or send a visitor ID.
let entry: ReturnType<typeof channel> | undefined;
export function measure(
  kind: 'view' | 'click' | 'feature' | 'brand' | 'model' | 'failure',
  label?: Action,
  brand?: string,
  model?: string,
) {
  try {
    if (blocked()) return;
    entry ??= channel(location.href, document.referrer);
    void fetch('/api/activity', {
      method: 'POST',
      credentials: 'omit',
      keepalive: true,
      referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, page: pageName(location.pathname), label, brand, model, source: entry }),
    }).catch(() => {});
  } catch {
    /* Activity reports cannot interrupt navigation. */
  }
}

export function Measurement() {
  const path = usePathname();
  const last = useRef('');
  useEffect(() => {
    try {
      for (const key of ['cb_measure','cb_visitor','cb_visit','cb_source']) {
        if (document.cookie.split('; ').some((c) => c.startsWith(key + '=')))
          document.cookie = key + '=; Max-Age=0; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
      }
    } catch { /* Browsers can disallow cookie access entirely. */ }
    if (blocked()) return;
    if (last.current !== path) measure('view');
    last.current = path;
    function click(e: MouseEvent) {
      const el = e.target instanceof Element && e.target.closest('button,a');
      if (!el || el.closest('[data-private]')) return;
      if (el.closest('.cb-search')) measure('feature','search');
      else if (el.matches('a[href^="https://wa.me/"]')) measure('feature','offer');
      else if (el.matches('a[href^="/vin"]')) measure('feature','vin');
      else if (el.matches('a[href="/contribute"]')) measure('feature','contribute');
      measure('click', el.tagName === 'A' ? 'link' : el.getAttribute('type') === 'submit' ? 'submit' : 'button');
    }
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, [path]);
  return null;
}

"use client";
import Link from 'next/link';

export function LogoHomeLink({ en }: { en: boolean }) {
  return (
    <Link
      href="/"
      onClick={e => {
        if (typeof window !== 'undefined') {
          const detail = { handled: false };
          window.dispatchEvent(new CustomEvent('carzbot:reset-home', { detail }));
          if (detail.handled) {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }
      }}
      aria-label={en ? 'CarzBot home' : 'CarzBot — الصفحة الرئيسية'}
      className="flex shrink-0 items-center gap-2"
      dir="ltr"
    >
      <svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="11" fill="#123e3a" />
        <circle cx="17" cy="17" r="8" fill="none" stroke="white" strokeWidth="3" />
        <path d="m23 23 8 8M14 17h6" stroke="white" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="text-lg font-black tracking-tight text-slate-950 sm:text-xl">
        CarzBot<span className="text-[#238577]">.</span>
      </span>
    </Link>
  );
}

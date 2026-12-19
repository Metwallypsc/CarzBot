import {SwitchLanguage} from './language';
import {getEnglish} from '@/lib/locale';
import {UserRound, LogIn} from 'lucide-react';
import { auth } from '@/auth';
import Link from 'next/link';

export async function SiteHeader(){
  const [session,en]=await Promise.all([auth(),getEnglish()]);
  return (
    <header className="border-b border-slate-100/90 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 w-full min-w-0 max-w-6xl items-center justify-between gap-2 px-4 sm:h-20 sm:px-8">
        <Link href="/" aria-label={en?'CarzBot home':'CarzBot — الصفحة الرئيسية'} className="flex shrink-0 items-center gap-2" dir="ltr">
          <svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#123e3a"/>
            <circle cx="17" cy="17" r="8" fill="none" stroke="white" strokeWidth="3"/>
            <path d="m23 23 8 8M14 17h6" stroke="white" strokeWidth="3" strokeLinecap="round"/>
          </svg>
          <span className="text-lg font-black tracking-tight text-slate-950 sm:text-xl">CarzBot<span className="text-[#238577]">.</span></span>
        </Link>
        <nav className="flex min-w-0 items-center gap-2 text-sm sm:gap-3" aria-label={en?'Primary navigation':'التنقل الرئيسي'}>
          <SwitchLanguage/>
          <Link href={session?.user?'/account':'/login'} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-teal-900/10 bg-teal-50/70 p-1 pe-2.5 font-bold text-teal-950 transition hover:border-teal-700/40 hover:bg-teal-100 sm:min-h-10 sm:gap-2 sm:pe-3.5">
            <span className="grid size-7 place-items-center rounded-full bg-[#103f39] text-white sm:size-8">
              {session?.user?<UserRound size={15} aria-hidden/>:<LogIn size={14} aria-hidden/>}
            </span>
            <span className="whitespace-nowrap text-xs sm:text-sm">{session?.user?(en?'Account':'حسابي'):(en?'Sign in':'دخول')}</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}

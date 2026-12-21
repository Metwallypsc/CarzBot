import {SwitchLanguage} from './language';
import {LogoHomeLink} from './logo-home-link';
import {getEnglish} from '@/lib/locale';
import {UserRound, LogIn} from 'lucide-react';
import { auth } from '@/auth';
import Link from 'next/link';

export async function SiteHeader(){
  const [session,en]=await Promise.all([auth(),getEnglish()]);
  return (
    <header className="border-b border-slate-100/90 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 w-full min-w-0 max-w-6xl items-center justify-between gap-2 px-4 sm:h-20 sm:px-8">
        <LogoHomeLink en={en} />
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

import {SwitchLanguage} from './language';
import {getEnglish} from '@/lib/locale';
import {UserRound, LogIn} from 'lucide-react';
import { auth } from '@/auth';
import Link from 'next/link';
export async function SiteHeader(){const [session,en]=await Promise.all([auth(),getEnglish()]);return <header className="border-b border-slate-100 bg-white/95"><div className="mx-auto flex h-20 w-full min-w-0 max-w-7xl items-center justify-between gap-1 px-3 sm:px-10"><Link href="/" aria-label={en?'CarzBot home':'CarzBot — الصفحة الرئيسية'} className="flex shrink-0 items-center gap-2" dir="ltr"><svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#123e3a"/><circle cx="17" cy="17" r="8" fill="none" stroke="white" strokeWidth="3"/><path d="m23 23 8 8M14 17h6" stroke="white" strokeWidth="3" strokeLinecap="round"/></svg><span className="text-lg sm:text-xl font-black tracking-tight text-slate-950">CarzBot<span className="text-[#238577]">.</span></span></Link><nav className="flex items-center gap-1 text-sm sm:gap-3">
  <SwitchLanguage/>
  <Link href={session?.user?'/account':'/login'} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-teal-900/10 bg-teal-50/70 p-1 pe-3 font-bold text-teal-950 transition hover:border-teal-700/40 hover:bg-teal-100">
   <span className="grid size-8 place-items-center rounded-full bg-[#103f39] text-white">
    {session?.user?<UserRound size={17} aria-hidden/>:<LogIn size={16} aria-hidden/>}
   </span>
   <span className="whitespace-nowrap text-xs sm:text-sm">{session?.user?(en?'My account':'حسابي'):(en?'Sign in':'تسجيل الدخول')}</span>
  </Link>
 </nav></div></header>}

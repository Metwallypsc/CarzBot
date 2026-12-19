import {SwitchLanguage} from './language';
import {getEnglish} from '@/lib/locale';
import {UserRound, LogIn, Layers, ScanBarcode, Zap} from 'lucide-react';
import { auth } from '@/auth';
import Link from 'next/link';
export async function SiteHeader(){const [session,en]=await Promise.all([auth(),getEnglish()]);return <header className="border-b border-slate-100 bg-white/95"><div className="mx-auto flex h-20 w-full min-w-0 max-w-7xl items-center justify-between gap-1 px-2.5 sm:px-10"><Link href="/" aria-label={en?'CarzBot home':'CarzBot — الصفحة الرئيسية'} className="flex shrink-0 items-center gap-1.5 sm:gap-2" dir="ltr"><svg width="30" height="30" viewBox="0 0 40 40" aria-hidden="true" className="sm:size-[34px]"><rect width="40" height="40" rx="11" fill="#123e3a"/><circle cx="17" cy="17" r="8" fill="none" stroke="white" strokeWidth="3"/><path d="m23 23 8 8M14 17h6" stroke="white" strokeWidth="3" strokeLinecap="round"/></svg><span className="text-base sm:text-xl font-black tracking-tight text-slate-950">CarzBot<span className="text-[#238577]">.</span></span></Link><nav className="flex min-w-0 items-center gap-1 text-sm sm:gap-2.5">
  <Link href="/families" className="cb-pill inline-flex min-h-9 items-center gap-1 rounded-full border border-teal-800/20 bg-teal-50 px-2.5 text-[11px] font-extrabold text-teal-950 transition hover:bg-teal-100 sm:min-h-10 sm:gap-1.5 sm:px-3.5 sm:text-sm">
   <Layers size={14} aria-hidden className="hidden shrink-0 text-teal-800 sm:inline"/>
   <span className="whitespace-nowrap">{en?'Families':'العائلات'}</span>
  </Link>
  <Link href="/ev" className="cb-pill inline-flex min-h-9 items-center gap-1 rounded-full border border-emerald-700/25 bg-emerald-50/90 px-2.5 text-[11px] font-extrabold text-emerald-950 transition hover:bg-emerald-100 sm:min-h-10 sm:gap-1.5 sm:px-3.5 sm:text-sm">
   <Zap size={14} aria-hidden className="hidden shrink-0 text-emerald-700 sm:inline"/>
   <span className="whitespace-nowrap">{en?'EV':'كهرباء'}</span>
  </Link>
  <Link href="/vin" className="cb-pill inline-flex min-h-9 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 text-[11px] font-extrabold text-slate-800 transition hover:border-teal-700/40 hover:bg-teal-50/70 sm:min-h-10 sm:gap-1.5 sm:px-3.5 sm:text-sm">
   <ScanBarcode size={14} aria-hidden className="hidden shrink-0 text-teal-800 sm:inline"/>
   <span className="whitespace-nowrap">{en?'VIN':'الشاسيه'}</span>
  </Link>
  <SwitchLanguage/>
  <Link href={session?.user?'/account':'/login'} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-teal-900/10 bg-teal-50/70 p-1 pe-2 font-bold text-teal-950 transition hover:border-teal-700/40 hover:bg-teal-100 sm:min-h-10 sm:gap-2 sm:pe-3">
   <span className="grid size-7 place-items-center rounded-full bg-[#103f39] text-white sm:size-8">
    {session?.user?<UserRound size={15} aria-hidden/>:<LogIn size={14} aria-hidden/>}
   </span>
   <span className="whitespace-nowrap text-[11px] sm:text-sm">{session?.user?(en?'Account':'حسابي'):(en?'Sign in':'دخول')}</span>
  </Link>
 </nav></div></header>}

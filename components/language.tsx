'use client';
import {createContext, useContext, useTransition} from 'react';
import {Globe2} from 'lucide-react';
import {useRouter} from 'next/navigation';
import {translator} from '@/lib/translate';
const English=createContext(false);
export function Language({en,children}:{en:boolean;children:React.ReactNode}){
 return <English.Provider value={en}>{children}</English.Provider>;
}
export const useEnglish=()=>useContext(English);
export function useText(){return translator(useEnglish());}
export function SwitchLanguage(){
 const en=useEnglish(),router=useRouter();
 const [pending,startTransition]=useTransition();
 return <button type="button" disabled={pending} lang={en?'ar':'en'} aria-label={en?'العربية':'English'} onClick={()=>{
   document.cookie='carzbot-language='+(en?'ar':'en')+'; Path=/; SameSite=Lax; Max-Age=31536000'+(location.protocol==='https:'?'; Secure':'');
   startTransition(()=>router.refresh());
 }} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50 sm:px-3 sm:text-sm">
 <Globe2 size={16} aria-hidden/>{en?'العربية':<><span className="hidden sm:inline">English</span><span className="sm:hidden">EN</span></>}
 </button>
}

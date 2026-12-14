"use client";
import Image from 'next/image';
import {useRef, useState} from 'react';
import {Maximize2, X} from 'lucide-react';
import {useEnglish} from './language';

export function ZoomPhoto({src,alt,width,height,className,credit}:{src:string;alt:string;width:number;height:number;className:string;credit:string}){
 const en=useEnglish();
 const viewer=useRef<HTMLDialogElement>(null);
 const [opened,setOpened]=useState(false);
 const [loaded,setLoaded]=useState('');
 const [failed,setFailed]=useState('');
 const [zoomFailed,setZoomFailed]=useState(false);
 const unavailable=en?'Photo unavailable':'الصورة مش متاحة';
 if(failed===src)return <span className="text-xs text-slate-500">{unavailable}</span>;
 return <>
  <button type="button" className="group relative cursor-zoom-in rounded-xl focus-visible:outline-teal-800 disabled:cursor-wait disabled:bg-slate-200 motion-safe:disabled:animate-pulse" aria-haspopup="dialog"
    disabled={loaded!==src} aria-busy={loaded!==src} style={{width, maxWidth:'100%'}}
    aria-label={(en?'Enlarge photo of ':'تكبير صورة ')+alt} onClick={()=>{setZoomFailed(false);setOpened(true);viewer.current?.showModal();}}>
   <Image key={src} src={src} alt={alt} width={width} height={height} loading={src.startsWith('/parts/')?'lazy':'eager'} className={className} onLoad={()=>setLoaded(src)} onError={()=>setFailed(src)}/>
   {loaded===src&&<span className="absolute end-1 bottom-1 rounded-full bg-slate-950/70 p-1.5 text-white group-hover:bg-teal-800"><Maximize2 size={13}/></span>}
  </button>
  <dialog ref={viewer} aria-label={alt} onClose={()=>setOpened(false)} onClick={e=>{if(e.target===e.currentTarget)viewer.current?.close();}}
    className="fixed inset-0 m-auto w-[92vw] max-w-3xl overflow-auto rounded-2xl bg-white p-4 text-slate-900 shadow-xl backdrop:bg-slate-950/75">
    <div className="mb-3 flex items-center justify-between gap-3">
      <strong className="text-sm">{alt}</strong>
      <button type="button" aria-label={en?'Close photo':'إغلاق الصورة'} className="rounded-full bg-slate-100 p-2.5" onClick={()=>viewer.current?.close()}><X size={20}/></button>
    </div>
    {opened&&(zoomFailed?<p role="status">{unavailable}</p>:<Image src={src} alt={alt} width={1000} height={720} sizes="(max-width: 830px) 92vw, 736px" loading="eager" onError={()=>setZoomFailed(true)} className="max-h-[68dvh] w-full rounded-lg bg-slate-50 object-contain"/>)}
    <p dir="ltr" className="mt-3 text-center text-xs text-slate-600">{credit}</p>
  </dialog>
 </>;
}

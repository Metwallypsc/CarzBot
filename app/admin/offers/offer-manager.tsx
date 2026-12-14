"use client";
import {useRouter} from 'next/navigation';
import {useState} from 'react';
type Item={id:string;supplier:string;product:string;district:string;price:string;active:boolean;sponsored:boolean;stock:string;expiry:string};
const control='mt-1 block w-full min-w-0 rounded-lg border bg-white px-3 py-2 text-slate-950';
export function OfferManager({suppliers,products,offers}:{suppliers:{id:number;name:string}[];products:{id:string;name:string}[];offers:Item[]}){
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const router=useRouter();
 async function save(body:object){
   setBusy(true);setMessage('');
   try{
    const response=await fetch('/api/admin/offers',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    if(!response.ok)throw Error();
    setMessage('تم حفظ التغييرات');router.refresh();
   }catch{setMessage('تعذّر الحفظ. راجع البيانات وصلاحية الدخول.');}
   finally{setBusy(false);}
 }
 return <>
  <form className="grid gap-4 rounded-2xl border p-5 text-sm sm:grid-cols-2" onSubmit={e=>{
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    void save({supplierId:Number(f.get('supplier')),resultId:f.get('product'),district:f.get('district'),price:f.get('price'),stock:f.get('stock'),phone:f.get('phone'),days:Number(f.get('days')),sponsored:f.has('sponsored'),active:f.has('active')});
  }}>
   <label className="min-w-0">المورد<select name="supplier" required className={control}><option value="">اختر المورد</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
   <label className="min-w-0">القطعة والرقم<select name="product" required className={control}><option value="">اختر القطعة</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   <label>منطقة البيع<input className={control} required minLength={2} maxLength={100} name="district"/></label>
   <label>السعر بالجنيه<input className={control} type="number" required name="price" min="0.01" max="999999999.99" step="0.01"/></label>
   <label>التوافر<select name="stock" className={control}><option value="available">متوفر</option><option value="order">بالطلب</option><option value="sold_out">نفد المخزون</option></select></label>
   <label>هاتف عام اختياري<input className={control} dir="ltr" name="phone" type="tel" pattern="[+]?[0-9]{8,15}"/></label>
   <label>مدة العرض بالأيام<input className={control} name="days" defaultValue="7" type="number" min="1" max="30" required/></label>
   <div className="space-y-3"><label className="block"><input name="sponsored" type="checkbox"/> إعلان ممول</label>
   <label className="block"><input name="active" type="checkbox"/> موافق على عرض الاسم والمنطقة والسعر والهاتف العام</label></div>
   <p className="text-xs text-slate-600 sm:col-span-2">الحفظ بنفس المورد والقطعة والمنطقة يحدّث العرض. العرض غير المفعّل يبقى مسودة.</p>
   <button disabled={busy||!suppliers.length||!products.length} className="rounded-xl bg-teal-900 px-4 py-3 text-white disabled:opacity-50">حفظ العرض</button>
   <p role="status">{message}</p>
  </form>
  {!offers.length&&<p>لم تضف عروضًا بعد.</p>}
  {offers.map(o=><div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4" key={o.id}>
   <div><b>{o.supplier} · {o.district} · {o.price} ج.م</b><p dir="auto">{o.product}</p>
   <p className="text-sm">{o.sponsored?'ممول · ':''}{!o.active?'غير مفعّل':o.stock==='sold_out'?'نفد المخزون':o.stock==='order'?'بالطلب':'متوفر'} · حتى {o.expiry}</p></div>
   {o.active&&<button type="button" className="rounded-lg border p-2" disabled={busy} onClick={()=>void save({withdraw:o.id})}>إيقاف العرض</button>}
  </div>)}
 </>;
}

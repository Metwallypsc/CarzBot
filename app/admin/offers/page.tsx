import Link from 'next/link';
import {sqlClient} from '@/db';
import {listOfferProducts} from '@/lib/search/offers';
import {auth} from '@/auth';
import {redirect} from 'next/navigation';
import {OfferManager} from './offer-manager';

export default async function OffersPage(){
 const session=await auth();
 if(!session?.user||!['admin','staff'].includes(session.user.role))redirect('/admin/login');
 const [products,suppliers,offers]=await Promise.all([listOfferProducts(),sqlClient`SELECT id,name FROM suppliers ORDER BY name`,
 sqlClient`SELECT o.*,s.name,expires_at>now() AS current_offer FROM carzbot_supplier_offers o JOIN suppliers s ON s.id=o.supplier_id ORDER BY updated_at DESC LIMIT 200`]);
 return <section className="mx-auto max-w-4xl space-y-5">
  <h1 className="text-2xl font-bold">عروض الموزّعين</h1>
  <p>الأسعار بالجنيه المصري. الإعلان لا يؤثر على التوافق أو ترتيب القطع. <Link className="underline" href="/admin/suppliers">إدارة بيانات الموردين</Link></p>
  <OfferManager suppliers={suppliers.map(s=>({id:Number(s.id),name:String(s.name)}))} products={products}
    offers={offers.map(o=>({id:String(o.id),supplier:String(o.name),product:products.find(p=>p.id===o.result_id)?.name??'قطعة غير متاحة',district:String(o.district),price:String(o.price_egp),active:Boolean(o.active&&o.current_offer),sponsored:Boolean(o.sponsored),stock:String(o.stock),expiry:new Date(String(o.expires_at)).toISOString().slice(0,10)}))}/>
 </section>;
}

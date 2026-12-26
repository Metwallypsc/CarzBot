import Link from 'next/link';
import { sqlClient } from '@/db';
import { listOfferProducts } from '@/lib/search/offers';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { OfferManager } from './offer-manager';

export default async function OffersPage() {
  const session = await auth();
  if (!session?.user || !['admin', 'staff'].includes(session.user.role)) redirect('/admin/login');
  const [products, suppliers, offers] = await Promise.all([
    listOfferProducts(500),
    sqlClient`SELECT id, name, area, whatsapp, phone FROM suppliers ORDER BY name`,
    sqlClient`
      SELECT o.*, s.name, o.expires_at > now() AS current_offer,
             pg.name_ar AS pg_name_ar, pg.name_en AS pg_name_en
      FROM carzbot_supplier_offers o
      JOIN suppliers s ON s.id = o.supplier_id
      LEFT JOIN carzbot_v2.part_groups pg ON pg.id = o.result_id
      ORDER BY o.updated_at DESC
      LIMIT 200
    `,
  ]);

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <h1 className="text-2xl font-bold">عروض الموزّعين والتجار في مصر</h1>
      <p className="text-sm text-slate-600">
        الأسعار بالجنيه المصري مع زر طلب مباشر عبر واتساب. الإعلان الممول لا يؤثر على التوافق أو التحقق الفني.{' '}
        <Link className="font-bold text-teal-800 underline" href="/admin/suppliers">
          إدارة بيانات التجار والموردين
        </Link>
      </p>
      <OfferManager
        suppliers={suppliers.map((s) => ({
          id: Number(s.id),
          name: String(s.name),
          area: s.area ? String(s.area) : '',
          whatsapp: s.whatsapp ? String(s.whatsapp) : s.phone ? String(s.phone) : '',
        }))}
        products={products.map((p) => ({ id: p.id, name: p.name }))}
        offers={offers.map((o) => ({
          id: String(o.id),
          supplier: String(o.name),
          product:
            products.find((p) => p.id === o.result_id)?.name ??
            (o.pg_name_ar || o.pg_name_en ? `${String(o.pg_name_ar || o.pg_name_en)} (${String(o.result_id)})` : String(o.result_id)),
          district: String(o.district),
          price: String(o.price_egp),
          active: Boolean(o.active && o.current_offer),
          sponsored: Boolean(o.sponsored),
          stock: String(o.stock),
          expiry: new Date(String(o.expires_at)).toISOString().slice(0, 10),
        }))}
      />
    </section>
  );
}

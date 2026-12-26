"use client";
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

type SupplierOpt = { id: number; name: string; area?: string; whatsapp?: string };
type Item = {
  id: string;
  supplier: string;
  product: string;
  district: string;
  price: string;
  active: boolean;
  sponsored: boolean;
  stock: string;
  expiry: string;
};

type ParsedCsvRow = {
  identifier: string;
  price: string;
  district?: string;
  phone?: string;
  stock: 'available' | 'order' | 'sold_out';
  days?: number;
};

const control = 'mt-1 block w-full min-w-0 rounded-lg border bg-white px-3 py-2 text-slate-950';

function parseMerchantCsv(raw: string): ParsedCsvRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  const rows: ParsedCsvRow[] = [];
  for (const line of lines) {
    const cols = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 2) continue;
    const id = cols[0];
    const price = cols[1];
    // Skip header line
    if (/^(?:mpn|code|part|identifier|id|الرقم)/i.test(id) && !/^\d+(?:\.\d+)?$/.test(price)) {
      continue;
    }
    if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(price) || Number(price) <= 0) continue;
    const district = cols[2] && cols[2].length >= 2 ? cols[2] : undefined;
    const phone = cols[3] && /^\+?\d{8,15}$/.test(cols[3].replace(/[\s-]/g, '')) ? cols[3].replace(/[\s-]/g, '') : undefined;
    const rawStock = (cols[4] || 'available').toLowerCase();
    const stock: 'available' | 'order' | 'sold_out' =
      rawStock === 'order' || rawStock === 'بالطلب'
        ? 'order'
        : rawStock === 'sold_out' || rawStock === 'نفد'
          ? 'sold_out'
          : 'available';
    const rawDays = cols[5] ? Number(cols[5]) : undefined;
    const days = rawDays && Number.isInteger(rawDays) && rawDays >= 1 && rawDays <= 30 ? rawDays : undefined;
    rows.push({ identifier: id, price, district, phone, stock, days });
  }
  return rows;
}

export function OfferManager({
  suppliers,
  products,
  offers,
}: {
  suppliers: SupplierOpt[];
  products: { id: string; name: string }[];
  offers: Item[];
}) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [bulkSupplierId, setBulkSupplierId] = useState(suppliers[0]?.id ? String(suppliers[0].id) : '');
  const [bulkDistrict, setBulkDistrict] = useState(suppliers[0]?.area || 'التوفيقية');
  const [bulkPhone, setBulkPhone] = useState(suppliers[0]?.whatsapp || '');
  const [bulkDays, setBulkDays] = useState('14');
  const [bulkReport, setBulkReport] = useState('');
  const router = useRouter();

  const parsedRows = useMemo(() => parseMerchantCsv(csvText), [csvText]);

  async function save(body: object) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/admin/offers', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw Error();
      setMessage('تم حفظ التغييرات');
      router.refresh();
    } catch {
      setMessage('تعذّر الحفظ. راجع البيانات وصلاحية الدخول.');
    } finally {
      setBusy(false);
    }
  }

  async function runBulkImport() {
    if (!bulkSupplierId || !bulkDistrict.trim() || !parsedRows.length) return;
    setBusy(true);
    setBulkReport('');
    try {
      const response = await fetch('/api/admin/offers', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          bulk: {
            supplierId: Number(bulkSupplierId),
            defaultDistrict: bulkDistrict.trim(),
            defaultPhone: bulkPhone.trim().replace(/[\s-]/g, ''),
            defaultDays: Number(bulkDays) || 14,
            active: true,
            rows: parsedRows.slice(0, 200),
          },
        }),
      });
      const data = (await response.json()) as { ok?: boolean; imported?: number; unmatched?: string[] };
      if (!response.ok || !data.ok) throw Error();
      const missed = data.unmatched?.length ? ` · لم يتم العثور على: ${data.unmatched.slice(0, 10).join(', ')}` : '';
      setBulkReport(`تم استيراد ${data.imported ?? 0} عرض بنجاح${missed}`);
      if ((data.imported ?? 0) > 0) {
        setCsvText('');
        router.refresh();
      }
    } catch {
      setBulkReport('تعذّر استيراد الشيت. تأكد من تنسيق الأعمدة ورقم الواتساب.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* SINGLE OFFER FORM */}
      <form
        className="grid gap-4 rounded-2xl border p-5 text-sm sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const customCode = String(f.get('customCode') ?? '').trim();
          const resultId = customCode || String(f.get('product') ?? '').trim();
          void save({
            supplierId: Number(f.get('supplier')),
            resultId,
            district: String(f.get('district') ?? ''),
            price: String(f.get('price') ?? ''),
            stock: String(f.get('stock') ?? 'available'),
            phone: String(f.get('phone') ?? '').trim(),
            days: Number(f.get('days')),
            sponsored: f.has('sponsored'),
            active: f.has('active'),
          });
        }}
      >
        <h2 className="text-base font-bold text-slate-900 sm:col-span-2">إضافة عرض فردي</h2>
        <label className="min-w-0">
          المورد
          <select name="supplier" required className={control}>
            <option value="">اختر المورد</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          القطعة من الكتالوج الموثق (carzbot_v2)
          <select name="product" className={control}>
            <option value="">اختر من القائمة (أو اكتب رقم القطعة بالأسفل)</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="sm:col-span-2">
          أو اكتب رقم القطعة مباشرة (MPN مثل SP1564 / W 719/30 / P 23 178)
          <input
            className={control}
            dir="ltr"
            name="customCode"
            placeholder="SP1564 or p4:nissan-sunny-n17-pads-front-trw"
          />
        </label>
        <label>
          منطقة البيع (مثال: التوفيقية / الحرفيين / مدينة نصر)
          <input className={control} required minLength={2} maxLength={100} name="district" placeholder="التوفيقية" />
        </label>
        <label>
          السعر بالجنيه
          <input className={control} type="number" required name="price" min="0.01" max="999999999.99" step="0.01" />
        </label>
        <label>
          التوافر
          <select name="stock" className={control}>
            <option value="available">متوفر</option>
            <option value="order">بالطلب</option>
            <option value="sold_out">نفد المخزون</option>
          </select>
        </label>
        <label>
          رقم واتساب / هاتف عام (مثال 01012345678)
          <input className={control} dir="ltr" name="phone" type="tel" pattern="[+]?[0-9]{8,15}" />
        </label>
        <label>
          مدة العرض بالأيام
          <input className={control} name="days" defaultValue="14" type="number" min="1" max="30" required />
        </label>
        <div className="space-y-3">
          <label className="block">
            <input name="sponsored" type="checkbox" /> إعلان ممول
          </label>
          <label className="block">
            <input name="active" type="checkbox" defaultChecked /> موافق على عرض الاسم والمنطقة والسعر والواتساب العام
          </label>
        </div>
        <p className="text-xs text-slate-600 sm:col-span-2">
          الحفظ بنفس المورد والقطعة والمنطقة يحدّث العرض تلقائيًا. العرض غير المفعّل يبقى مسودة.
        </p>
        <button
          disabled={busy || !suppliers.length}
          className="rounded-xl bg-teal-900 px-4 py-3 font-bold text-white disabled:opacity-50"
        >
          حفظ العرض
        </button>
        <p role="status" className="self-center text-sm font-bold text-teal-900">
          {message}
        </p>
      </form>

      {/* 30-SECOND MERCHANT CSV BULK IMPORTER */}
      <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 text-sm">
        <div>
          <h2 className="text-base font-bold text-emerald-950">استيراد سريع من شيت التاجر (CSV — 30 ثانية)</h2>
          <p className="mt-1 text-xs text-emerald-900/80">
            ارفع ملف CSV أو الصق أسعار التاجر مباشرة بالتنسيق:{' '}
            <code dir="ltr" className="rounded bg-white px-1.5 py-0.5 font-mono">
              mpn_or_id,price_egp,district,phone,stock,days
            </code>{' '}
            (النظام يطابق تلقائيًا أرقام Hi-Q / Brembo / MANN / NGK / OEM).
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <label>
            التاجر
            <select
              value={bulkSupplierId}
              onChange={(e) => {
                setBulkSupplierId(e.target.value);
                const s = suppliers.find((x) => String(x.id) === e.target.value);
                if (s?.area) setBulkDistrict(s.area);
                if (s?.whatsapp) setBulkPhone(s.whatsapp);
              }}
              className={control}
            >
              <option value="">اختر التاجر</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            المنطقة الافتراضية
            <input value={bulkDistrict} onChange={(e) => setBulkDistrict(e.target.value)} className={control} />
          </label>
          <label>
            واتساب افتراضي
            <input dir="ltr" value={bulkPhone} onChange={(e) => setBulkPhone(e.target.value)} className={control} placeholder="01012345678" />
          </label>
          <label>
            صلاحية السعر (أيام)
            <input type="number" min={1} max={30} value={bulkDays} onChange={(e) => setBulkDays(e.target.value)} className={control} />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="cursor-pointer rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-950 hover:bg-emerald-50">
            رفع ملف CSV
            <input
              type="file"
              accept=".csv,.txt,text/csv"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then((txt) => setCsvText(txt));
              }}
            />
          </label>
          <span className="text-xs font-bold text-emerald-900">
            صفوف صالحة جاهزة للاستيراد: {parsedRows.length}
          </span>
        </div>
        <textarea
          dir="ltr"
          rows={5}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder={'SP1564,950,التوفيقية,01012345678,available,14\nW 719/30,420,التوفيقية,01012345678,available,14'}
          className="w-full rounded-xl border bg-white p-3 font-mono text-xs text-slate-950"
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || !bulkSupplierId || !parsedRows.length}
            onClick={() => void runBulkImport()}
            className="rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            استيراد {parsedRows.length} عرض الآن
          </button>
          {bulkReport && (
            <p role="status" className="text-xs font-bold text-emerald-950">
              {bulkReport}
            </p>
          )}
        </div>
      </div>

      {/* EXISTING OFFERS LIST */}
      <div className="space-y-3">
        {!offers.length && <p className="text-sm text-slate-500">لم تضف عروضًا بعد.</p>}
        {offers.map((o) => (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4" key={o.id}>
            <div>
              <b>
                {o.supplier} · {o.district} · {o.price} ج.م
              </b>
              <p dir="auto" className="text-sm text-slate-700">
                {o.product}
              </p>
              <p className="text-xs text-slate-500">
                {o.sponsored ? 'ممول · ' : ''}
                {!o.active
                  ? 'غير مفعّل'
                  : o.stock === 'sold_out'
                    ? 'نفد المخزون'
                    : o.stock === 'order'
                      ? 'بالطلب'
                      : 'متوفر'}{' '}
                · حتى {o.expiry}
              </p>
            </div>
            {o.active && (
              <button
                type="button"
                className="rounded-lg border px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                disabled={busy}
                onClick={() => void save({ withdraw: o.id })}
              >
                إيقاف العرض
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

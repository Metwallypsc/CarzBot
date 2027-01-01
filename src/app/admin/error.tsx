'use client';

export default function AdminError({ reset }: { reset: () => void }) {
  return <section className="space-y-4 rounded-2xl border p-6" role="alert" dir="rtl">
    <h2 className="font-bold">تعذّر تحميل هذه الصفحة</h2>
    <p>تحقّق من اتصال قاعدة البيانات وصلاحيات الحساب.</p>
    <button onClick={reset} className="rounded-lg bg-teal-900 px-4 py-2 text-white">إعادة المحاولة</button>
  </section>;
}

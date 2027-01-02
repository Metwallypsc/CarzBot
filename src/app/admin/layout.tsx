import { redirect } from 'next/navigation';
import { AdminNavigation } from './navigation';
import { auth } from '@/auth';
import { availableModules } from '@/lib/admin-modules';
import { signOutAction } from '@/lib/actions/sign-out';

import { ChartNoAxesColumnIncreasing } from 'lucide-react';
import { Staging } from './environment';

const NAV_ITEMS = [
  { href: '/admin', label: 'نظرة عامة' },
  { href: '/admin/data', label: 'إدارة البيانات' },
  { href: '/admin/sources', label: 'مصادر البحث' },
  { href: '/admin/evidence', label: 'التحقق من القطع' },
  { href: '/admin/agents', label: 'حالة المهام' },
  { href: '/admin/review', label: 'قائمة المراجعة' },
  { href: '/admin/parts', label: 'قطع الغيار' },
  { href: '/admin/alternatives', label: 'بدائل قطع الغيار' },
  { href: '/admin/categories', label: 'الفئات' },
  { href: '/admin/car-makes', label: 'الماركات السابقة' },
  { href: '/admin/car-models', label: 'موديلات السيارات' },
  { href: '/admin/offers', label: 'عروض الموزّعين' },
  { href: '/admin/suppliers', label: 'الموردين' },
  { href: '/admin/providers', label: 'مراكز الصيانة' },
  { href: '/admin/synonyms', label: 'المرادفات' },
  { href: '/admin/knowledge-requests', label: 'طلبات إضافة المعرفة' },
  { href: '/admin/search-analytics', label: 'تحليل البحث' },
  { href: '/admin/catalogs', label: 'إصدارات الكتالوجات' },
  { href: '/admin/feedback', label: 'تقييمات النتائج' },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  const staging = process.env.CARZBOT_STAGING === '1';
  const notice = staging && (
    <p className="bg-amber-100 p-2 text-center text-xs text-amber-950">
      STAGING · بيئة معزولة · تشمل بيانات اختبار · المهام متوقفة
    </p>
  );
  if (!session) {
    return (
      <>
        {notice}
        {children}
      </>
    );
  }

  if (!['admin', 'staff'].includes(session.user.role)) redirect('/');

  const available = await availableModules();

  return (
    <div
      lang="ar"
      dir="rtl"
      className="flex min-h-screen flex-1 flex-col bg-[#f6f8fc] text-slate-900 md:flex-row"
    >
      <Staging value={staging}>
        <aside className="flex w-full min-w-0 shrink-0 flex-col gap-3 border-e border-slate-200 bg-white p-3 md:sticky md:top-0 md:h-dvh md:w-60">
          <div className="flex items-center gap-2 px-1">
            <span className="rounded-xl bg-blue-600 p-2 text-white">
              <ChartNoAxesColumnIncreasing size={21} />
            </span>
            <div>
              <strong className="block text-lg leading-6 tracking-tight">CarzBot</strong>
              <span className="block text-[11px] text-slate-500">التحليلات</span>
            </div>
            <div className="ms-auto">
              <form action={signOutAction}>
                <button className="whitespace-nowrap rounded-full border px-2 py-1.5 text-xs">
                  تسجيل الخروج
                </button>
              </form>
            </div>
          </div>
          {staging && (
            <p className="rounded-lg bg-amber-50 px-2 py-1 text-center text-[11px] font-semibold text-amber-900">
              STAGING · اختبار بلا مهام حية
            </p>
          )}
          <AdminNavigation
            items={NAV_ITEMS.filter(
              (item) => available(item.href) && (staging || item.href !== '/admin/sources'),
            )}
          />
          <div className="mt-auto hidden items-center justify-between gap-2 border-t pt-3 md:flex">
            <span className="text-xs text-muted-foreground">
              {session.user.role === 'admin' ? 'مدير' : 'فريق المراجعة'}
            </span>
            <span className="text-xs text-slate-500">CarzBot</span>
          </div>
        </aside>
        <main className="min-w-0 flex-1 overflow-x-auto p-3 md:p-6 xl:px-8">{children}</main>
      </Staging>
    </div>
  );
}

import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { availableModules } from "@/lib/admin-modules";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/actions/sign-out";

import { Staging } from "./environment";

const NAV_ITEMS = [
  { href: "/admin", label: "الأداء والجمهور" },
  { href: "/admin/data", label: "إدارة البيانات" },
  { href: "/admin/evidence", label: "مراجعة الأدلة" },
  { href: "/admin/agents", label: "وكلاء Oracle والقاعدة الديناميكية" },
  { href: "/admin/review", label: "مراجعة الذكاء الاصطناعي والترتيب" },
  { href: "/admin/parts", label: "قطع الغيار" },
  { href: "/admin/alternatives", label: "بدائل قطع الغيار" },
  { href: "/admin/categories", label: "الفئات" },
  { href: "/admin/car-makes", label: "الماركات القديمة" },
  { href: "/admin/car-models", label: "موديلات السيارات" },
  { href: "/admin/offers", label: "عروض الموزّعين" },
  { href: "/admin/suppliers", label: "الموردين" },
  { href: "/admin/providers", label: "مراكز الصيانة" },
  { href: "/admin/synonyms", label: "المرادفات" },
  { href: "/admin/knowledge-requests", label: "طلبات إضافة المعرفة" },
  { href: "/admin/search-analytics", label: "تحليل البحث" },
  { href: "/admin/catalogs", label: "إصدارات الكتالوجات" },
  { href: "/admin/feedback", label: "تقييمات النتائج" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  const staging = process.env.CARZBOT_STAGING === "1";
  const notice = staging && <p className="bg-amber-100 p-2 text-center text-xs text-amber-950">STAGING · بيئة تجريبية معزولة · مهام الخادم متوقفة</p>;
  if (!session) {
    return <>{notice}{children}</>;
  }

  if (!["admin", "staff"].includes(session.user.role)) redirect("/");

  const available = await availableModules();

  return (
    <div lang="ar" dir="rtl" className="flex min-h-full flex-1 flex-col md:flex-row">
      <Staging value={staging}>
      <aside className="flex w-full min-w-0 shrink-0 flex-col gap-3 border-e bg-muted/30 p-3 md:w-56">
        <div className="flex flex-col">
          <span className="text-lg font-bold">CarzBot</span>
          <span className="text-xs text-muted-foreground">لوحة التحكم</span>
        </div>
        {notice}
        <nav aria-label="أقسام الإدارة" className="flex gap-1 overflow-x-auto md:flex-col">
          {NAV_ITEMS.filter(item => available(item.href)).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className="shrink-0 rounded-md px-3 py-2 text-sm hover:bg-muted"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex items-center justify-between gap-2 md:flex-col border-t pt-4">
          <span className="text-xs text-muted-foreground">{session.user.role === 'admin' ? 'مدير' : 'فريق المراجعة'}</span>
          <form action={signOutAction}>
            <Button type="submit" variant="outline" size="sm" className="w-full">
              تسجيل الخروج
            </Button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-x-auto p-4 md:p-6">{children}</main>
      </Staging>
    </div>
  );
}

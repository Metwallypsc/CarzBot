import Link from "next/link";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/actions/sign-out";

const NAV_ITEMS = [
  { href: "/admin", label: "الرئيسية" },
  { href: "/admin/parts", label: "قطع الغيار" },
  { href: "/admin/alternatives", label: "بدائل قطع الغيار" },
  { href: "/admin/categories", label: "الفئات" },
  { href: "/admin/car-makes", label: "ماركات السيارات" },
  { href: "/admin/car-models", label: "موديلات السيارات" },
  { href: "/admin/suppliers", label: "الموردين" },
  { href: "/admin/providers", label: "مراكز الصيانة" },
  { href: "/admin/synonyms", label: "المرادفات" },
  { href: "/admin/knowledge-requests", label: "طلبات إضافة المعرفة" },
  { href: "/admin/import/excel", label: "استيراد Excel" },
  { href: "/admin/import/chat-extraction", label: "مراجعة استخراج الشات" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (!session) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-full flex-1">
      <aside className="flex w-64 flex-col gap-4 border-e bg-muted/30 p-4">
        <div className="flex flex-col">
          <span className="text-lg font-bold">VGV</span>
          <span className="text-xs text-muted-foreground">لوحة التحكم</span>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-2 text-sm hover:bg-muted"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 border-t pt-4">
          <span className="text-xs text-muted-foreground">{session.user?.email}</span>
          <form action={signOutAction}>
            <Button type="submit" variant="outline" size="sm" className="w-full">
              تسجيل الخروج
            </Button>
          </form>
        </div>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}

import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-center justify-center gap-4 p-6 text-center" dir="rtl">
      <p className="text-sm text-muted-foreground">404</p>
      <h1 className="text-2xl font-bold">الصفحة غير موجودة</h1>
      <p className="text-muted-foreground">تعذر العثور على الصفحة المطلوبة.</p>
      <Link href="/" className="rounded-lg border px-4 py-2">العودة إلى البحث</Link>
    </main>
  );
}

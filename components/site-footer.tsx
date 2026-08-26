export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-1 px-6 py-6 text-center text-sm text-muted-foreground">
        <p>VGV — قاعدة بيانات قطع غيار غير رسمية، بيساهم فيها مجتمع ملاك VGV في مصر</p>
        <p>© {new Date().getFullYear()} جميع البيانات من مصادر مجتمعية، للاستخدام الإرشادي فقط</p>
      </div>
    </footer>
  );
}

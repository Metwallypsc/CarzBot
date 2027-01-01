export default function Loading() {
  return (
    <div role="status" className="animate-pulse space-y-4">
      <p>جارٍ تحميل البيانات…</p>
      <div className="h-40 rounded-3xl bg-teal-100" />
      <div className="grid grid-cols-2 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}

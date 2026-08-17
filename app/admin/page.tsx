import { auth } from "@/auth";

export default async function AdminDashboard() {
  const session = await auth();

  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-bold">أهلاً، {session?.user?.name ?? session?.user?.email}</h1>
      <p className="text-muted-foreground">
        لوحة التحكم جاهزة. شاشات إدارة قطع الغيار والموردين ومراكز الصيانة قادمة في المرحلة التالية.
      </p>
    </div>
  );
}

import { Insights } from './insights';
import { requireStaff } from '@/lib/auth-guard';

export const dynamic = 'force-dynamic';

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  return (
    <div className="mx-auto max-w-[1480px]">
      <Insights params={await searchParams} />
    </div>
  );
}

import 'server-only';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { isSameOrigin } from '@/lib/guest-session';
import { bridgeTriggerTypesenseSync } from '@/lib/oracle-bridge';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return new NextResponse(null, { status: 403 });
  }
  const session = await auth();
  if (!session?.user || !['admin', 'staff'].includes(session.user.role)) {
    return new NextResponse(null, { status: 403 });
  }

  if (process.env.CARZBOT_STAGING === '1') return new NextResponse(null, {status:403});
  const triggered = await bridgeTriggerTypesenseSync();
  if (!triggered?.ok) {
    return NextResponse.json(
      { error: 'تعذر تشغيل مزامنة محرك البحث على خادم Oracle — تأكد من حالة الخدمة.' },
      { status: 502 },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      status: triggered.status ?? 'scheduled',
      flowRunId: triggered.flowRunId ?? null,
      flowRunName: triggered.flowRunName ?? null,
      message:
        triggered.status === 'already_running'
          ? 'تم تشغيل المزامنة بالفعل خلال آخر 30 ثانية — ستتحدث النتائج خلال ثوانٍ.'
          : 'تم إرسال أمر مزامنة محرك البحث Typesense بنجاح — ستظهر كل التعديلات في البحث خلال ~15 ثانية!',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

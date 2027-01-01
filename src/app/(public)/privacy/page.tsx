import Link from 'next/link';
import { getEnglish } from '@/lib/locale';

export default async function Privacy() {
  const en = await getEnglish();

  if (en) {
    return (
      <article className="mx-auto w-full max-w-3xl space-y-6 px-5 py-10 text-slate-800">
        <header className="space-y-2 border-b border-slate-200 pb-4">
          <h1 className="text-3xl font-bold text-slate-950">Privacy &amp; Data Policy</h1>
          <p className="text-sm text-slate-500">
            Updated January 2027 · CarzBot Egypt Spare Parts Reference
          </p>
        </header>

        <p>
          CarzBot is a spare-parts cross-reference search engine tailored for vehicles sold in Egypt. We collect only
          the data required to operate accounts, enforce fair usage and improve catalog coverage.
        </p>
        <p>
          Optional analytics are off by default. Use the footer checkbox to allow or stop them. We use random browser and visit cookies, a pseudonymous account code, page categories, actions, catalog choices, referral channel, browser and device family, country and Egyptian region where available. A visit expires after 30 minutes of inactivity. We exclude raw URLs, IPs and form contents from these reports. Events expire after 180 days and are removed in batches on subsequent measured visits. Do Not Track and Global Privacy Control override consent. Essential search history and quota records remain separate.
        </p>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-950">1. What We Collect</h2>
          <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed">
            <li>
              <strong>Account data:</strong> Your name, email address, Google account identifier (when signing in with
              Google), and securely salted password hashes for email-based accounts.
            </li>
            <li>
              <strong>Essential cookies:</strong> Strictly necessary cookies for authentication sessions, language
              preference (Arabic/English), and anonymous guest search quota enforcement. We do not use third-party ad
              trackers.
            </li>
            <li>
              <strong>Search &amp; feedback telemetry:</strong> Search queries, resolved vehicle/part filters, saved
              garage vehicles/parts, and optional match/mismatch votes used solely to identify missing or inaccurate
              catalog entries.
            </li>
            <li>
              <strong>Community submissions:</strong> Mechanic or owner tips submitted via{' '}
              <Link href="/contribute" className="text-teal-700 underline underline-offset-2">
                Contribute
              </Link>{' '}
              are automatically scrubbed of phone numbers and email addresses before review.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-950">2. Data Retention</h2>
          <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed">
            <li>Anonymous guest rate-limit sessions expire automatically after 30 days.</li>
            <li>Aggregated search telemetry and mismatch flags are retained for up to 12 months for catalog quality.</li>
            <li>
              Account profiles, saved cars, and saved parts remain active while your account is open and are removed
              upon account deletion.
            </li>
            <li>
              Please do not enter personal phone numbers, national IDs, or private contact details into the search box.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-950">3. Your Controls &amp; Account Deletion</h2>
          <p className="text-sm leading-relaxed">
            Signed-in users can clear their search history and feedback votes at any time from{' '}
            <Link href="/account" className="text-teal-700 underline underline-offset-2">
              My Account
            </Link>
            . To request full deletion of your account and all associated personal data, email{' '}
            <a href="mailto:privacy@carzbot.app" className="font-semibold text-teal-700 underline underline-offset-2">
              privacy@carzbot.app
            </a>{' '}
            from your registered address. Verified deletion requests are completed within 14 business days.
          </p>
        </section>

        <section className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
          <h2 className="font-bold">4. Technical Verification Notice</h2>
          <p>
            CarzBot aggregates primary manufacturer and aftermarket cross-reference data. Always confirm the exact OEM
            code, engine code, thread/physical dimensions, and vehicle trim with a qualified mechanic before installing
            safety-critical brake, steering, or suspension parts.
          </p>
        </section>
      </article>
    );
  }

  return (
    <article className="mx-auto w-full max-w-3xl space-y-6 px-5 py-10 text-slate-800">
      <header className="space-y-2 border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-bold text-slate-950">سياسة الخصوصية والبيانات</h1>
        <p className="text-sm text-slate-500">
          تحديث يناير 2027 · CarzBot محرك بحث قطع غيار السيارات في مصر
        </p>
      </header>

      <p>
        CarzBot محرك بحث متخصص في مراجع وبدائل قطع غيار السيارات في السوق المصري. نجمع فقط الحد الأدنى من البيانات
        اللازمة لتشغيل الحسابات، وحماية الخدمة من الاستخدام الآلي، وتحسين دقة وتغطية الكتالوجات الموثّقة.
      </p>
      <p>
        إحصاءات الاستخدام اختيارية ومتوقفة افتراضيًا. يمكنك تفعيلها أو إيقافها أسفل الصفحة. نستخدم معرّفات عشوائية للمتصفح والزيارة ورمزًا مستعارًا للحساب، ونسجل فئات الصفحات والتفاعلات واختيارات الكتالوج ومصدر الزيارة ونوع الجهاز والمتصفح والدولة والمحافظة عند توفرها. تنتهي الزيارة بعد ٣٠ دقيقة من الخمول. لا تتضمن الإحصاءات عنوان الشبكة أو الروابط الكاملة أو نصوص النماذج. تنتهي صلاحية الأحداث بعد ١٨٠ يومًا ونحذفها على دفعات مع الزيارات اللاحقة. نحترم إشارات منع التتبع والتحكم العالمي بالخصوصية. سجل البحث وحصص الاستخدام منفصلان.
      </p>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-950">1. البيانات التي يتم تسجيلها</h2>
        <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed">
          <li>
            <strong>بيانات الحساب:</strong> الاسم والبريد الإلكتروني، ومعرّف حساب Google عند تسجيل الدخول عبر Google،
            وكلمات المرور مشفّرة بصيغة hash آمنة لحسابات البريد الإلكتروني.
          </li>
          <li>
            <strong>ملفات تعريف الارتباط الأساسية (Cookies):</strong> تُستخدم فقط لحفظ جلسة الدخول واختيار اللغة
            (عربي/إنجليزي) وتطبيق حد البحث اليومي للزوار. لا نستخدم أدوات تتبّع إعلانية لطرف ثالث.
          </li>
          <li>
            <strong>سجل البحث والتقييمات:</strong> نص البحث، والعربية والموديل والقطعة المختارة، والعربيات والقطع
            المحفوظة في حسابك، وتقييمات التطابق أو عدم التطابق الاختيارية لتحسين دقة البيانات.
          </li>
          <li>
            <strong>مساهمات الملّاك والفنيين:</strong> أي ملاحظات مُرسلة عبر صفحة{' '}
            <Link href="/contribute" className="text-teal-700 underline underline-offset-2">
              شاركنا خبرتك
            </Link>{' '}
            يتم تنقيحها تلقائيًا لإزالة أرقام الهواتف والبريد الإلكتروني قبل المراجعة.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-950">2. سياسة الاحتفاظ بالبيانات</h2>
        <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed">
          <li>تنتهي جلسات حد البحث للزوار تلقائيًا بعد 30 يومًا.</li>
          <li>تُحفظ إحصاءات البحث وبلاغات عدم التطابق بحد أقصى 12 شهرًا لتحسين تغطية القطع ومنع إساءة الاستخدام.</li>
          <li>تبقى بيانات الحساب والعربيات والقطع المحفوظة طالما الحساب نشط، وتُحذف فور تنفيذ طلب حذف الحساب.</li>
          <li>يُرجى عدم إدخال أرقام هاتف أو بيانات شخصية داخل مربع البحث.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-950">3. التحكم في بياناتك وحذف الحساب</h2>
        <p className="text-sm leading-relaxed">
          يمكنك حذف سجل البحث وتقييماتك المرتبطة به في أي وقت مباشرة من صفحة{' '}
          <Link href="/account" className="text-teal-700 underline underline-offset-2">
            حسابي
          </Link>
          . لطلب حذف حسابك بالكامل مع جميع بياناتك الشخصية المرتبطة به، تواصل معنا من بريدك المسجّل على{' '}
          <a href="mailto:privacy@carzbot.app" className="font-semibold text-teal-700 underline underline-offset-2">
            privacy@carzbot.app
          </a>{' '}
          وسيتم تنفيذ الطلب وتأكيده خلال 14 يوم عمل.
        </p>
      </section>

      <section className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
        <h2 className="font-bold">4. تنويه التحقق الفني</h2>
        <p>
          يعرض CarzBot بيانات مراجع المصنّعين والبدائل الموثّقة. احرص دائمًا على مطابقة رقم القطعة الأصلي (OEM) وكود
          المحرك والمقاسات الفعلية مع فني مختص قبل تركيب قطع الأمان مثل الفرامل والعفشة والتوجيه.
        </p>
      </section>
    </article>
  );
}

# VGV — إعداد المشروع

## المتطلبات
- Node.js (مثبت بالفعل، v24)
- حساب Neon Postgres مجاني: https://neon.tech

## أول مرة تشغيل

1. انسخ `.env.example` إلى `.env.local` واملأ القيم:
   - `DATABASE_URL` — من لوحة تحكم Neon (Connection String)
   - `AUTH_SECRET` — شغّل `npx auth secret` أو أي قيمة عشوائية طويلة
   - `ANTHROPIC_API_KEY` — مفتاح Anthropic API (للشات بوت، مطلوب لاحقًا في المرحلة 5)
   - `BLOB_READ_WRITE_TOKEN` — من Vercel Blob (مطلوب لاحقًا في المرحلة 2)

2. جهّز قاعدة البيانات (بالترتيب ده بالظبط — مهم):
   ```bash
   npm run db:setup
   ```
   الأمر ده بيشغّل: تفعيل pg_trgm extension ← إنشاء الجداول ← إنشاء الـ trigger بتاع البحث.

3. اعمل أول أدمن يوزر:
   ```bash
   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=your-password-here npm run db:seed-admin
   ```

4. شغّل السيرفر:
   ```bash
   npm run dev
   ```
   وادخل على `http://localhost:3000/admin/login`

## أوامر مفيدة

| الأمر | الوظيفة |
|---|---|
| `npm run dev` | تشغيل السيرفر محليًا |
| `npm run build` | بناء نسخة الإنتاج |
| `npm run db:generate` | توليد ملف migration جديد بعد أي تعديل في `db/schema.ts` |
| `npm run db:setup` | تجهيز قاعدة بيانات جديدة من الصفر (extensions + migrate + triggers) |
| `npm run db:seed-admin` | إنشاء/تحديث يوزر أدمن |

## حالة المشروع الحالية

- **المرحلة 0 (Scaffold)**: ✅ خلصت
- **المرحلة 1 (شاشات الإدارة)**: ✅ الكود جاهز — محتاج قاعدة بيانات حقيقية للاختبار الفعلي
  - `/admin/parts`, `/admin/categories`, `/admin/car-makes`, `/admin/car-models`, `/admin/suppliers`, `/admin/providers`, `/admin/synonyms`
- **المرحلة 2 (استيراد Excel)**: لسه
- **المرحلة 3 (استخراج بيانات من الشات بالـ AI)**: لسه
- **المرحلة 4 (البحث العام)**: `lib/search/normalize.ts` جاهز ومُختبر — باقي بناء الـ query layer وصفحة البحث
- **المرحلة 5 (الشات بوت)**: لسه
- **المرحلة 6 (النشر على Vercel)**: لسه

## ملاحظة أمان

كل الـ server actions بتتحقق من صلاحية المستخدم (`requireStaff()`) بنفسها، مش بس عن طريق `proxy.ts` — ده لأن Next.js 16 بيوضح إن الـ proxy (middleware) مش بيغطي الـ Server Actions تلقائيًا لو الـ matcher اتغيّر أو الأكشن اتنقل لصفحة تانية.

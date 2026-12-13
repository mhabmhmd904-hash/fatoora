# فاتورة — Fatoora

**عروض أسعار وفواتير عربية للعمل الحر والأعمال الصغيرة، مع رمز QR متوافق مع المرحلة الأولى من الفوترة الإلكترونية السعودية.**

![لوحة التحكم](./docs/screenshots/dashboard.png)

## لماذا هذا المشروع

الطلب على أنظمة فواتير وعروض أسعار عربية يتكرر في السوق العربي، وأكثره يرتبط بمتطلبات هيئة الزكاة والضريبة والجمارك (فاتورة). أمثلة حقيقية من منصات العمل الحر:

- مشروع «الفوترة الإلكترونية (ZATCA) المرحلة الأولى والثانية» — <https://mostaql.com/portfolio/2596002>
- مشروع «ربط الفواتير الإلكترونية API مع هيئة الزكاة والدخل» — <https://mostaql.com/project/1229599>
- مشروع «تصميم نظام ويب لتسعير الأعمال وإصدار عروض أسعار بالصور» — صفحة المشاريع المفتوحة على <https://mostaql.com/projects>
- مشروع «منصة SaaS لحساب الكميات والتسعير» — <https://mostaql.com/project/1263917>

معظم هذه الطلبات تبدأ من نفس الحاجة: عرض سعر يتحول إلى فاتورة، ببنود وضريبة ورقم ضريبي، ورمز QR على الفاتورة، وواجهة عربية تُطبع بشكل صحيح. هذا المستودع يغطي هذه الحاجة كاملة كتطبيق ويب جاهز للنشر.

## المزايا

- واجهة عربية (RTL) بالكامل، بخط Tajawal، ومصممة للجوال والكمبيوتر.
- عروض أسعار وفواتير، وتحويل عرض السعر إلى فاتورة بضغطة واحدة.
- بنود وعملاء محفوظون لإعادة الاستخدام، وقائمة أسعار جاهزة.
- ضريبة القيمة المضافة على مستوى البند (15% افتراضيًا، قابلة للتغيير)، وخصم على الإجمالي يُوزّع على البنود نسبيًا.
- **رمز QR للفوترة الإلكترونية** يُولَّد من بيانات المنشأة والفاتورة وفق المرحلة الأولى (TLV ثم Base64) ويظهر تلقائيًا عند إدخال اسم المنشأة ورقمها الضريبي.
- ترقيم تلقائي للمستندات (`INV-2026-0001` / `QT-2026-0001`)، وعملات متعددة.
- طباعة A4 وحفظ PDF من نافذة الطباعة في المتصفح — تشكيل عربي سليم بدون أي مكتبة PDF.
- وضعان: **تجريبي محلي** (البيانات في المتصفح، بدون حساب) و**متصل بـ Supabase** (تسجيل دخول، قاعدة بيانات، وعزل صفوف بـ RLS).

![محرر الفاتورة](./docs/screenshots/invoice-editor.png)
![الفاتورة للطباعة](./docs/screenshots/invoice-print.png)

## التشغيل المحلي

```bash
npm install
npm run dev
```

افتح <http://localhost:5173>. يعمل التطبيق مباشرة في الوضع التجريبي: لا حساب ولا قاعدة بيانات، والبيانات تُحفظ في `localStorage` داخل متصفحك.

أول خطوة بعد الفتح: **الإعدادات** ← اسم المنشأة والرقم الضريبي. بعدها سيظهر رمز QR على كل فاتورة.

```bash
npm run build     # فحص الأنواع + بناء للإنتاج في dist/
npm run preview   # معاينة نسخة الإنتاج
npm test          # اختبارات رمز QR (TLV)
```

## الربط بـ Supabase (اختياري، للتشغيل متعدد الأجهزة)

1. أنشئ مشروعًا جديدًا على <https://supabase.com>.
2. من **SQL Editor** نفّذ محتوى الملف [`supabase/schema.sql`](./supabase/schema.sql): ينشئ الجداول وسياسات RLS وفهرسًا يمنع تكرار أرقام الفواتير لكل مستخدم.
3. انسخ `.env.example` إلى `.env` وضع `VITE_SUPABASE_URL` و`VITE_SUPABASE_ANON_KEY` من إعدادات المشروع (Project Settings → API). المفتاح المطلوب هو المفتاح العام (anon/publishable)، ولا يُستخدم أي مفتاح سري في الواجهة.
4. `npm run dev` — ستظهر شاشة تسجيل الدخول، أنشئ حسابًا.
5. اختياري: عطّل تأكيد البريد من **Authentication → Providers → Email** لتسجيل دخول فوري أثناء التجربة.

## ما يحتاج قبل الإطلاق

هذا المستودع كود كامل وجاهز، لكنه **لم يُنشر** ولم تُضف أي أسرار. ما يلزم قبل التشغيل الحقيقي:

| # | المطلوب | ملاحظات |
|---|---------|---------|
| 1 | مشروع Supabase + تنفيذ `supabase/schema.sql` | يوفّر تسجيل الدخول وقاعدة البيانات |
| 2 | `VITE_SUPABASE_URL` و`VITE_SUPABASE_ANON_KEY` | في ملف `.env` محليًا، وفي متغيرات بيئة الاستضافة |
| 3 | مشروع Cloudflare Pages (أو أي استضافة ثابتة) | أمر البناء `npm run build`، مجلد النشر `dist` |
| 4 | مراجعة إعدادات المصادقة | تأكيد البريد، طول كلمة المرور، وحماية من المحاولات المتكررة |
| 5 | نطاق مخصص + HTTPS | وروابط إعادة التوجيه في Supabase Auth |
| 6 | قرار بشأن المرحلة الثانية من الفوترة | تحتاج شهادة CSID وربط API مع الهيئة (غير مشمولة) |
| 7 | نسخ احتياطي وسياسة خصوصية | بيانات عملاء وفواتير حقيقية |

### النشر على Cloudflare Pages (مرجع، غير منفّذ)

- Framework preset: **Vite**
- Build command: `npm run build`
- Build output directory: `dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- ملف `public/_redirects` موجود مسبقًا لدعم مسارات التطبيق (SPA).

## رمز الفوترة الإلكترونية (ZATCA — المرحلة الأولى)

الرمز يُبنى في [`src/lib/zatca.ts`](./src/lib/zatca.ts) وفق ما تنشره الهيئة: حقول بصيغة TLV (بايت للوسم، بايت للطول، ثم القيمة بترميز UTF-8) ثم Base64:

| الوسم | القيمة |
|------|--------|
| 1 | اسم البائع |
| 2 | الرقم الضريبي للبائع |
| 3 | تاريخ ووقت إصدار الفاتورة (ISO 8601 مع فرق التوقيت المحلي) |
| 4 | الإجمالي مع الضريبة |
| 5 | إجمالي الضريبة |

المراجع: دليل الهيئة لإنشاء رمز QR (<https://zatca.gov.sa/en/E-Invoicing/SystemsDevelopers/Documents/QRCodeCreation.pdf>) والدليل المبسّط (<https://www.zatca.gov.sa/en/E-Invoicing/Introduction/Guidelines/Documents/Simplified%20guide_En.pdf>).

**حدود واضحة:**

- المرحلة الثانية (التوقيع الإلكتروني، XML بمعيار UBL 2.1، الربط والإبلاغ عبر API) غير مشمولة: تحتاج شهادة CSID وبيانات اعتماد من الهيئة.
- وقت الفاتورة (الوسم 3) هو وقت الإصدار الفعلي بصيغة ISO 8601 مع فرق التوقيت المحلي للبائع، مثل `2026-12-10T09:15:42+02:00`. يُحفظ هذا الوقت مع المستند في الحقل `issuedAt` ويظهر في المحرر كحقل «وقت الإصدار» إلى جوار التاريخ، فلا يتغيّر الرمز عند إعادة الطباعة أو إعادة التوليد، ويبقى مطابقًا للتاريخ المعروض.
- المستندات التي لا تحمل وقت إصدار محفوظًا (بيانات قديمة أو تجريبية) تستخدم منتصف ليل تاريخ الإصدار بفرق التوقيت المحلي لذلك التاريخ، ويُثبَّت الوقت عند أول حفظ. وإن احتجت التوقيت العالمي UTC بدل التوقيت المحلي، بدّل `isoWithOffset` بـ`toISOString` في `src/lib/format.ts`.
- هذا البرنامج أداة إصدار فواتير، وليس استشارة ضريبية. تحقّق من متطلباتك مع محاسبك.

## بنية المشروع

```
src/
  lib/
    zatca.ts      بناء رمز QR (TLV/Base64) وفكّه
    totals.ts     حساب الإجماليات والضريبة والخصم
    format.ts     العملات والتواريخ والأرقام
    types.ts      أنواع البيانات
    supabase.ts   عميل Supabase واكتشاف الوضع التجريبي
    context.ts    سياق بيانات المنشأة
  data/
    store.ts      طبقة البيانات: تخزين محلي + Supabase بنفس الواجهة
  components/ui.tsx
  pages/          لوحة التحكم، الفواتير، عروض الأسعار، المحرر، الطباعة، العملاء، البنود، الإعدادات
supabase/schema.sql
tests/zatca.test.ts
```

## الاختبارات

```bash
npm test
```

أربعة اختبارات على رمز QR: ترتيب الوسوم، سلامة الترميز وفكّه للحقول الخمسة، بقاء الطول تحت 500 حرف مع اسم بائع عربي طويل، ورفض حقل فارغ بدل إنتاج رمز غير صالح.

## الترخيص

MIT — انظر [LICENSE](./LICENSE) و[NOTICE](./NOTICE).

---

## English summary

Fatoora is an Arabic-first (RTL) quotation and invoicing web app for freelancers and small businesses in the Arab world, built with React + TypeScript + Vite, Tailwind CSS and Supabase. It covers clients, a price catalogue, quotes that convert to invoices, per-line VAT with a proportional discount, automatic numbering, print/PDF output, and a ZATCA Phase 1 e-invoicing QR code (TLV + Base64, tags 1-5).

Run it locally with `npm install && npm run dev` — it starts in demo mode using browser storage, no account or secrets needed. To use Supabase, run `supabase/schema.sql`, copy `.env.example` to `.env` and fill in the project URL and publishable key. Nothing is deployed and no secrets are included. ZATCA Phase 2 (CSID onboarding, signing, UBL XML, clearance API) is out of scope for this release. MIT licensed.

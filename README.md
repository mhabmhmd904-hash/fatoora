# فاتورة — Fatoora

**عروض أسعار وفواتير عربية للعمل الحر والأعمال الصغيرة، مع رمز QR متوافق مع المرحلة الأولى من الفوترة الإلكترونية السعودية. تعمل على Cloudflare Pages مع قاعدة بيانات D1.**

![لوحة التحكم](./docs/screenshots/dashboard.png)

## لماذا هذا المشروع

الطلب على أنظمة فواتير وعروض أسعار عربية يتكرر في السوق العربي، وأكثره يرتبط بمتطلبات هيئة الزكاة والضريبة والجمارك (فاتورة). أمثلة حقيقية من منصات العمل الحر:

- مشروع «الفوترة الإلكترونية (ZATCA) المرحلة الأولى والثانية» — <https://mostaql.com/portfolio/2596002>
- مشروع «ربط الفواتير الإلكترونية API مع هيئة الزكاة والدخل» — <https://mostaql.com/project/1229599>
- مشروع «تصميم نظام ويب لتسعير الأعمال وإصدار عروض أسعار بالصور» — صفحة المشاريع المفتوحة على <https://mostaql.com/projects>
- مشروع «منصة SaaS لحساب الكميات والتسعير» — <https://mostaql.com/project/1263917>

معظم هذه الطلبات تبدأ من نفس الحاجة: عرض سعر يتحول إلى فاتورة، ببنود وضريبة ورقم ضريبي، ورمز QR على الفاتورة، وواجهة عربية تُطبع بشكل صحيح. هذا المستودع يغطي هذه الحاجة كتطبيق ويب كامل، جاهز للنشر على Cloudflare.

## المزايا

- واجهة عربية (RTL) بالكامل، بخط Tajawal، ومصممة للجوال والكمبيوتر.
- عروض أسعار وفواتير، وتحويل عرض السعر إلى فاتورة بضغطة واحدة.
- بنود وعملاء محفوظون لإعادة الاستخدام، وقائمة أسعار جاهزة.
- ضريبة القيمة المضافة على مستوى البند (15% افتراضيًا، قابلة للتغيير)، وخصم على الإجمالي يُوزّع على البنود نسبيًا.
- **رمز QR للفوترة الإلكترونية** يُولَّد من بيانات المنشأة والفاتورة وفق المرحلة الأولى (TLV ثم Base64) ويظهر تلقائيًا عند إدخال اسم المنشأة ورقمها الضريبي.
- ترقيم تلقائي للمستندات (`INV-2026-0001` / `QT-2026-0001`)، وعملات متعددة.
- طباعة A4 وحفظ PDF من نافذة الطباعة في المتصفح، بتشكيل عربي سليم وبدون أي مكتبة PDF.
- حساب مستخدم بتسجيل دخول بالبريد وكلمة المرور، وجلسة موقّعة في كوكي HttpOnly.
- **وضع تجريبي محلي بلا أي إعداد**: بدون خادم، تُحفظ البيانات في المتصفح فقط، لتجربته أو عرضه على عميل.

![محرر الفاتورة](./docs/screenshots/invoice-editor.png)
![الفاتورة للطباعة](./docs/screenshots/invoice-print.png)

## كيف يعمل

```
متصفح ──► Cloudflare Pages (ملفات Vite المبنية في dist/)
                │
                └─► Pages Functions: functions/api/[[path]].ts
                          │
                          └─► D1 (SQLite): migrations/*.sql
```

- **الواجهة**: React + TypeScript + Vite + Tailwind. لا شيء يعتمد على خادم خارجي.
- **الـ API**: دالة Pages واحدة توجّه كل المسارات (كل المسارات في ملف واحد يسهل قراءته).
- **قاعدة البيانات**: Cloudflare D1، والمخطط في `migrations/0001_init.sql`، ويُطبَّق عبر wrangler.
- **المصادقة**: كلمة المرور تُخزَّن كـ PBKDF2-HMAC-SHA256 بـ 120 ألف دورة ومِلح عشوائي، والجلسة رمز موقّع بـ HMAC-SHA256 داخل كوكي `HttpOnly; SameSite=Lax`، بلا جدول جلسات.
- **العزل**: كل استعلام في `functions/_lib/db.ts` مقيّد بـ `user_id` الخاص بالجلسة، فلا يوجد مسار قراءة بين المستخدمين.

### مسارات الـ API

| الطريقة | المسار | الوظيفة |
|---|---|---|
| GET | `/api/health` | فحص توفر الـ API (تستخدمه الواجهة لاكتشاف الوضع) |
| POST | `/api/auth/register` | إنشاء حساب `{ email, password }` |
| POST | `/api/auth/login` | تسجيل الدخول |
| POST | `/api/auth/logout` | إنهاء الجلسة |
| GET | `/api/auth/me` | المستخدم الحالي |
| GET / PUT | `/api/company` | بيانات المنشأة |
| GET / POST / DELETE | `/api/clients[/:id]` | العملاء |
| GET / POST / DELETE | `/api/items[/:id]` | البنود |
| GET / POST / DELETE | `/api/documents[/:id]` | الفواتير وعروض الأسعار |
| GET | `/api/number?kind=invoice\|quote` | رقم المستند التالي |

## التشغيل المحلي — الوضع التجريبي (بلا أي إعداد)

```bash
npm install
npm run dev
```

افتح <http://localhost:5173>. لا يوجد خادم API، فتكتشف الواجهة ذلك وتعمل في الوضع التجريبي: البيانات في `localStorage` داخل متصفحك فقط. أول خطوة بعد الفتح: **الإعدادات** ← اسم المنشأة والرقم الضريبي، ليظهر رمز QR على الفواتير.

## التشغيل المحلي مع D1 (وضع السحابة)

يحتاج wrangler (مثبّت كاعتمادية تطوير) ولا يحتاج أي حساب Cloudflare، لأن D1 يعمل محليًا:

```bash
cp .dev.vars.example .dev.vars     # مفتاح تطوير محلي فقط، وهو مستثنى من git
npm run db:migrate:local           # ينشئ قاعدة D1 محلية في .wrangler/
npm run dev:cloud                  # بناء ثم تشغيل على http://localhost:8788
```

الآن تظهر شاشة تسجيل الدخول: أنشئ حسابًا، وستُحفظ البيانات في D1 المحلي. لتصفير البيانات المحلية احذف مجلد `.wrangler`.

```bash
npm run typecheck   # فحص أنواع الواجهة والدوال
npm test            # 20 اختبارًا
npm run build       # بناء الإنتاج في dist/
```

## النشر على Cloudflare Pages — دليل التنفيذ

هذا المستودع **لم يُنشر** ولم يُنشأ أي حساب أو ربط (binding) أو سرّ. الخطوات التالية تُنفَّذ من حساب Cloudflare الخاص بالمالك:

1. **تسجيل الدخول إلى Cloudflare من الطرفية**
   ```bash
   npx wrangler login
   ```
2. **إنشاء قاعدة D1** ونسخ المعرّف الظاهر في الناتج:
   ```bash
   npx wrangler d1 create fatoora
   ```
   ثم وضع المعرّف في `wrangler.toml` مكان `database_id` (القيمة الحالية صفرية مؤقتة).
3. **تطبيق المخطط على قاعدة البيانات الحقيقية**
   ```bash
   npm run db:migrate:remote
   ```
4. **إنشاء مفتاح الجلسة** (قيمة عشوائية طويلة، لا تُوضع في المستودع):
   ```bash
   openssl rand -base64 48
   npx wrangler pages secret put SESSION_SECRET
   ```
5. **النشر**. طريقان:
   - **من GitHub (المفضّل)**: في لوحة Cloudflare ← Workers & Pages ← Create ← Pages ← Connect to Git ← اختر المستودع. الإعدادات: Framework preset = `Vite`، Build command = `npm run build`، Build output directory = `dist`. الربط بـ D1 والمتغيّر `SESSION_SECRET` يُقرآن من `wrangler.toml` ومن إعدادات المشروع (Settings ← Variables and Secrets).
   - **من الطرفية**: `npm run deploy` (ينشئ مشروع Pages ثم ينشره).
6. **التحقق**: افتح `https://<project>.pages.dev/api/health`، يجب أن يعيد `{"ok":true,"storage":"d1","auth":"cookie"}`، ثم أنشئ حسابًا من الواجهة.
7. **النطاق المخصص** (اختياري): Pages ← Custom domains.

### ما يحتاجه من حساب المالك قبل الإطلاق

| # | المطلوب | ملاحظات |
|---|---|---|
| 1 | حساب Cloudflare مع تفعيل Workers & Pages | الخطة المجانية تكفي للبداية |
| 2 | قاعدة D1 واحدة (`fatoora`) ومعرّفها | تُنشأ بأمر واحد، ثم يوضع المعرّف في `wrangler.toml` |
| 3 | قيمة `SESSION_SECRET` | سرّ مُشفّر في إعدادات المشروع، وليس في المستودع |
| 4 | مشروع Pages مرتبط بالمستودع | أو نشرة أولى عبر `npm run deploy` |
| 5 | (اختياري) نطاق مخصص | مع شهادة TLS تلقائية |
| 6 | قرار بشأن المرحلة الثانية من الفوترة | تحتاج شهادة CSID من الهيئة (غير مشمولة) |
| 7 | سياسة خصوصية ونسخ احتياطي | بيانات عملاء وفواتير حقيقية؛ D1 يدعم `wrangler d1 export` |

## الأمان والحدود المعروفة

هذا إصدار أول مقصود أن يكون بسيطًا. قبل استخدامه مع عملاء حقيقيين يجب معرفة التالي:

- **لا يوجد تأكيد بريد إلكتروني**، ولا استعادة كلمة مرور، ولا تحديد لعدد محاولات الدخول. أي شخص يعرف بريدًا مسجّلًا يمكنه المحاولة بلا حد؛ يُنصح بإضافة Cloudflare Turnstile أو Rate Limiting قبل الإطلاق العام.
- **الجلسة عديمة الحالة**: تسجيل الخروج يمسح الكوكي على هذا المتصفح، لكن كوكي مسروقًا يبقى صالحًا حتى انتهاء مدته (30 يومًا). تدوير `SESSION_SECRET` يُبطل كل الجلسات دفعة واحدة.
- **الحماية من CSRF** تعتمد على `SameSite=Lax` وعلى أن الـ API لا يقبل إلا JSON من نفس الأصل؛ لا يوجد رمز CSRF منفصل.
- البيانات محمية أثناء النقل بـ HTTPS فقط، ولا يوجد تشفير على مستوى الحقل داخل قاعدة البيانات.
- الحذف نهائي (لا سلة محذوفات)، والنسخ الاحتياطي مسؤولية المالك.
- الـ API لا يوفّر تصدير فواتير بصيغة XML/UBL، ولا إرسالها إلى منصة فاتورة.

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
    api.ts        اكتشاف الوضع (سحابة/تجريبي) وطبقة fetch
    auth.ts       تسجيل الدخول والخروج عبر الـ API
    zatca.ts      بناء رمز QR (TLV/Base64) وفكّه
    issued.ts     وقت الإصدار المحفوظ على المستند
    totals.ts     حساب الإجماليات والضريبة والخصم
    format.ts     العملات والتواريخ والأوقات والمناطق الزمنية
    types.ts      أنواع البيانات
    context.ts    سياق بيانات المنشأة
  data/
    store.ts      طبقة البيانات: تخزين محلي + API بنفس الواجهة
  components/ui.tsx
  pages/          لوحة التحكم، الفواتير، عروض الأسعار، المحرر، الطباعة، العملاء، البنود، الإعدادات، الدخول
functions/
  api/[[path]].ts كل مسارات الـ API في دالة واحدة
  _lib/auth.ts    PBKDF2 لكلمات المرور و HMAC للجلسات
  _lib/db.ts      استعلامات D1 مقيّدة بالمستخدم
  _lib/http.ts    أدوات الاستجابة والكوكيز
migrations/0001_init.sql
tests/
wrangler.toml
```

## الاختبارات

```bash
npm test
```

عشرون اختبارًا تعمل محليًا بلا شبكة:

- **رمز QR**: ترتيب الوسوم، سلامة الترميز وفكّه، البقاء تحت 500 حرف مع اسم بائع عربي طويل، ورفض حقل فارغ.
- **وقت الإصدار**: صياغة فرق التوقيت، تحويل الوقت المحلي، فكّ الطابع الزمني دون إعادة تفسيره في منطقة المتصفح، تغيير التاريخ أو الوقت مع الحفاظ على الفرق، استقرار القيمة، ووصول الطابع الزمني كما هو إلى الوسم 3.
- **المصادقة**: قبول كلمة المرور الصحيحة ورفض غيرها، اختلاف التجزئة لكل مرة، رفض تجزئات تالفة، تحقق البريد وكلمة المرور، وقبول رمز الجلسة ورفض رمز معدّل أو موقّع بمفتاح آخر أو منتهي.

## الترخيص

MIT — انظر [LICENSE](./LICENSE) و[NOTICE](./NOTICE).

---

## English summary

Fatoora is an Arabic-first (RTL) quotation and invoicing web app for freelancers and small businesses in the Arab world. The UI is React + TypeScript + Vite + Tailwind; the backend is a single Cloudflare Pages Function (`functions/api/[[path]].ts`) over a D1 database, with the schema applied from `migrations/` through wrangler. Auth is email and password: PBKDF2-SHA-256 password hashes and a signed, stateless session cookie (HttpOnly, SameSite=Lax). Every query is scoped to the session user, so there is no cross-tenant read path.

`npm install && npm run dev` starts it in demo mode with browser storage, no account and no configuration. To run the real stack locally: copy `.dev.vars.example` to `.dev.vars`, `npm run db:migrate:local`, then `npm run dev:cloud`.

Nothing is deployed, and no Cloudflare account, D1 database, binding or secret was created: `wrangler.toml` carries a placeholder `database_id` and `SESSION_SECRET` is set as an encrypted secret by the owner. The deploy runbook and the exact account requirements are in the Arabic section above. ZATCA Phase 2 (CSID onboarding, signing, UBL XML, clearance API) is out of scope for this release. MIT licensed.

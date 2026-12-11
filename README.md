# المهندس إسلام الشيخ — الموقع الرسمي

موقع عربي أولًا، سريع وثابت، للمهندس إسلام الشيخ. يجمع الأمن السيبراني وتطوير المواقع والتطبيقات ووكلاء الذكاء الاصطناعي وخدمات Google والسيو والحلول السحابية في بنية محتوى واحدة قابلة للتوسع.

## البنية

- `src/content.mjs`: المحتوى المركزي للخدمات والأعمال والمقالات والأسئلة.
- `src/web-projects.mjs`: سجل أعمال الويب الحية الناتج عن تدقيق GitHub وVercel.
- `build.mjs`: مولد الصفحات والبيانات المنظمة وملفات الفهرسة.
- `assets/css/main.css`: نظام التصميم المتجاوب والوضعيْن الداكن والفاتح.
- `assets/js/main.js`: القائمة والثيم والفلاتر والحركات ونموذج التواصل.
- `scripts/validate.mjs`: تدقيق الصفحات والميتا والروابط وJSON-LD.
- `scripts/smoke.mjs`: فحوص سريعة للتجاوب والأصول والمحتوى.

## التشغيل

```bash
npm run check
```

ينشئ الأمر مجلد `dist` الجاهز للنشر على Vercel، ثم ينفذ اختبارات البنية والسيو والدخان.

## النشر

يرتبط المستودع بمشروع Vercel، ويستخدم `vercel.json` الأمر `npm run build:vercel` وينشر محتويات `dist`.

## لوحة ملفات Google التجارية

تفتح اللوحة من `/admin/google-business/` ومن قائمة مرصد. يقرأ الخادم الملفات التي يديرها حساب Google المعتمد، ثم حالة التحقق وطرقه ومؤشرات الأداء. تستمر جلسة Google مدة ساعة كحد أقصى.

لتفعيل الربط، استخدم عميل OAuth من نوع Web application في مشروع Google Cloud المعتمد لـ Business Profile API. عنوان إعادة التوجيه المعتمد هو `https://www.eslam-elshikh.com/api/google-business/?action=callback`.

اضبط إعدادات Vercel التالية في بيئة Production للخادم:

- `GBP_GOOGLE_CLIENT_ID` و`GBP_GOOGLE_CLIENT_SECRET` لعميل Google.
- `GBP_SESSION_SECRET` من ٣٢ بايت عشوائيًا على الأقل بترميز base64url.
- `GBP_ADMIN_EMAILS` لعناوين حسابات Google المصرّح لها، مفصولة بفواصل.
- `GBP_OAUTH_ENABLED=true` عند جاهزية الإعدادات في المشروع.

تشغّل `node --test scripts/test-google-business-admin.mjs` اختبارات جلسة Google، وحدود الوصول، وحساب فترات الأداء، ومعالجة قراءات Google الناقصة.

## قياس التواصل

بعد الموافقة على التحليلات فقط، يسجل الموقع `call_click` و`whatsapp_click` و`email_click`، بالإضافة إلى `project_form_start` و`project_message_ready`. تتضمن الأحداث نوع الخدمة وموضع الإجراء ومسار الصفحة، دون حقول الرسالة أو اسم العميل أو رابطه.

`project_message_ready` يعني تجهيز الرسالة وفتح وجهة WhatsApp؛ لا يؤكد إرسالها أو وصول استفسار أو توقيع عقد. تصنيف الأحداث كأحداث رئيسية في GA4 والتحقق من الاستلام يتمان من الحساب، وتحتاج جودة العملاء والعقود إلى متابعة فعلية منفصلة.

`node scripts/test-conversions.mjs` يتحقق من الموافقة، وعدم تسريب حقول الرسالة، والتحقق من الروابط، واختيار الخدمة، وعدم تكرار فتح WhatsApp.

## الملف المهني ثنائي اللغة

- [الشهادات والمساهمات](https://www.eslam-elshikh.com/credentials/) · [English credentials](https://www.eslam-elshikh.com/en/credentials/).
- [ملاحظات من العمل](https://www.eslam-elshikh.com/notes/) · [Engineering practice notes](https://www.eslam-elshikh.com/en/notes/).
- [ملف التعريف والمشاركة](https://www.eslam-elshikh.com/media-kit/) · [Media kit](https://www.eslam-elshikh.com/en/media-kit/).

تُدار النبذات والشهادات والمساهمات والأعمال المختارة في `src/professional-identity.mjs`، والملاحظات الأصلية في `src/practice-notes.mjs`. تحافظ دراسات تعاود وسما سكان على فترات القياس الأصلية وتعريفاتها، بينما تعرض دراسة دليل نقادة أدلة تنفيذ تقنية دون ادعاء نمو الجمهور.

تشمل الباقة PDF ثنائي اللغة وصور مشاركة وأغلفة وقوالب SVG وثلاثة مقاطع MP4 قصيرة مع ملفات WebVTT. تُخدّم الأصول تحت مسار مؤرخ؛ تُنشأ نسخة أصول جديدة عند تغيير التصميم حتى لا تتعارض مع التخزين المؤقت الطويل.

أحداث `case_study_open` و`credential_open` و`contribution_open` و`identity_download` تصف الاهتمام بالمحتوى بعد موافقة التحليلات. تستخدم معرّفات محددة مسبقًا، ولا تُرسل باعتبارها تحويلات تواصل إلى Google Ads.

## Home presentation and delivery

The Arabic and English openings keep the approved identity and interactive work preview, with a direct WhatsApp action and an internal portfolio action. The CRM trial remains in the services section. `scripts/optimize-home-styles.mjs` bundles the final home stylesheet order into one content-hashed file; other page templates retain their existing CSS.

Home screenshot candidates are registered in `src/responsive-images.mjs`. Regenerate the committed WebP sizes with `python scripts/generate-responsive-images.py` (Pillow required for regeneration only). Keep the original screenshots as the full-size fallback. `npm run check` verifies the final image dimensions, bundle, discovery links and schema after all finalizers have run.

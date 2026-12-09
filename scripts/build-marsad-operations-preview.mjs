import { build } from 'esbuild';
import { mkdir, readFile, writeFile, copyFile, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readReviewsPage, compareGoogleUpdates } from '../src/google-business/operations.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// A standalone review artifact. This builder is never invoked by build:vercel,
// and imports no runtime configuration, cookies, tokens, or private case records.
export async function buildOperationsPreview(out, environment = process.env) {
  if (environment.VERCEL_ENV === 'production') throw new Error('Preview fixtures are forbidden in production builds.');
  const output = resolve(out);
  if (output === root || output === join(root, 'dist')) throw new Error('Use a separate preview output directory.');
  const account = 'accounts/preview-only';
  const location = 'locations/preview-contracting';
  const checkedAt = '2026-12-08T12:00:00.000Z';
  const review = (id, rating, comment, displayName, reply) => ({
    reviewId: id, name: `${account}/${location}/reviews/${id}`, starRating: rating,
    comment, reviewer: { displayName, isAnonymous: !displayName },
    createTime: checkedAt, updateTime: checkedAt,
    ...(reply ? { reviewReply: reply } : {}),
  });
  const first = readReviewsPage({ reviews: [
    review('preview-a', 'FIVE', 'شغل مرتب والتزام بالموعد، يعطيكم العافية على التشطيب والنظافة بعد الشغل.', 'أحمد — مثال تجريبي'),
    review('preview-b', 'TWO', 'التواصل كان بطيء والموعد تأخر. أتمنى الاهتمام بالمتابعة.', 'خالد — مثال تجريبي'),
    review('preview-c', 'FIVE', '', ''),
    review('preview-d', 'FOUR', 'خدمة جيدة وتعامل طيب.', 'زائر تجريبي', { comment: 'حياك الله، شكرًا لتقييمك.', updateTime: checkedAt, reviewReplyState: 'PENDING' }),
    review('preview-e', 'ONE', 'أحتاج التواصل مع الإدارة.', 'عميل تجريبي', { comment: 'شكرًا لملاحظتك.', updateTime: checkedAt, reviewReplyState: 'REJECTED', policyViolation: 'OTHER' }),
    review('preview-f', 'FIVE', 'تعامل راقٍ.', 'زائر تجريبي', { comment: 'شاكرين لك ثقتك.', updateTime: checkedAt, reviewReplyState: 'APPROVED' }),
  ], nextPageToken: 'preview-page-two', totalReviewCount: 7, averageRating: 3.8 }, account, location);
  const second = readReviewsPage({ reviews: [
    review('preview-f', 'FIVE', 'تعامل راقٍ.', 'زائر تجريبي', { comment: 'شاكرين لك ثقتك.', updateTime: checkedAt, reviewReplyState: 'APPROVED' }),
    review('preview-g', 'FIVE', 'فريق محترم والشغل ممتاز.', 'محمد — مثال تجريبي'),
  ], totalReviewCount: 7, averageRating: 3.8 }, account, location);
  const merchant = {
    name: location, title: 'مؤسسة البيان للمقاولات — تجريبي',
    phoneNumbers: { primaryPhone: 'رقم النشاط التجريبي', additionalPhones: [] },
    websiteUri: 'https://merchant.example.test/',
    storefrontAddress: { regionCode: 'SA', locality: 'الرياض', addressLines: ['عنوان افتراضي للمعاينة'] },
    categories: { primaryCategory: { name: 'categories/gcid:general_contractor', displayName: 'مقاول عام' } },
    regularHours: { periods: [{ openDay: 'SUNDAY', openTime: { hours: 8 }, closeDay: 'SUNDAY', closeTime: { hours: 18 } }] },
    openInfo: { status: 'OPEN' }, profile: { description: 'وصف تجريبي أرسله صاحب النشاط.' },
    metadata: { hasGoogleUpdated: true, hasPendingEdits: true },
  };
  const updated = { location: {
    ...merchant, title: 'البيان للمقاولات والخدمات — تجريبي',
    phoneNumbers: { primaryPhone: 'قيمة مختلفة للمعاينة', additionalPhones: [] },
    websiteUri: 'https://serving.example.test/',
    regularHours: { periods: [{ openDay: 'SUNDAY', openTime: { hours: 9 }, closeDay: 'SUNDAY', closeTime: { hours: 17 } }] },
  }, diffMask: 'title,phoneNumbers.primaryPhone,websiteUri', pendingMask: 'phoneNumbers.primaryPhone,regularHours' };
  const medicalLocation = 'locations/preview-medical';
  const medicalMerchant = { name: medicalLocation, title: 'مركز النخيل للأشعة — تجريبي',
    websiteUri: 'https://medical-merchant.example.test/',
    categories: { primaryCategory: { name: 'categories/gcid:radiologist', displayName: 'مركز أشعة' } },
    openInfo: { status: 'OPEN' }, metadata: {} };
  const data = {
    account, location, checkedAt, first, second,
    updates: compareGoogleUpdates(merchant, updated, location),
    emptyUpdates: compareGoogleUpdates({ ...merchant, metadata: {} }, { location: { ...merchant, metadata: {} } }, location),
    medicalUpdates: compareGoogleUpdates(medicalMerchant, { location: { ...medicalMerchant, websiteUri: 'https://medical-serving.example.test/' }, diffMask: 'websiteUri' }, medicalLocation),
    medicalEmptyUpdates: compareGoogleUpdates(medicalMerchant, { location: medicalMerchant }, medicalLocation),
  };
  const files = [
    'assets/brand/eslam-elshikh-logo-ui-20260827.webp',
    'assets/brand/eslam-elshikh-portrait-20260827.webp',
    'assets/fonts/noto-sans-arabic-arabic-ce85091f0209.woff2',
    'assets/fonts/noto-sans-arabic-latin-fed070abc960.woff2',
  ];
  await mkdir(join(output, 'assets/marsad'), { recursive: true });
  for (const file of files) {
    await mkdir(dirname(join(output, file)), { recursive: true });
    await copyFile(join(root, file), join(output, file));
  }
  await build({
    absWorkingDir: root, entryPoints: ['scripts/fixtures/marsad-operations-preview.tsx'],
    bundle: true, minify: true, format: 'esm', platform: 'browser', target: 'es2022', jsx: 'automatic',
    outfile: join(output, 'preview-app.js'), legalComments: 'eof',
    define: { 'process.env.NODE_ENV': '"production"', '__MARSAD_PREVIEW_DATA__': JSON.stringify(data) },
  });
  const styles = await Promise.all(['style.css', 'workspace.css', 'google-workspace.css', 'google-operations.css'].map(name => readFile(join(root, 'src/marsad', name), 'utf8')));
  await build({ stdin: { contents: styles.join('\n') + '\n.preview-ribbon{position:relative;padding:12px 20px;background:#fff2cf;color:#4b3604;text-align:center;font:600 13px sans-serif;line-height:1.8}.preview-ribbon strong{display:block}.preview-ribbon+div{min-height:100vh}', loader: 'css', resolveDir: root }, outfile: join(output, 'assets/marsad/preview.css'), minify: true });
  await writeFile(join(output, 'app.html'), `<!doctype html><html lang="ar" dir="rtl" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>معاينة مركز عمليات مرصد — بيانات تجريبية</title><link rel="stylesheet" href="/assets/marsad/preview.css"><script type="module" src="/preview-app.js"></script></head><body><aside class="preview-ribbon"><strong>معاينة للمراجعة · جميع الأنشطة والتقييمات أدناه أمثلة تجريبية</strong>لا يوجد اتصال بحسابك أو إرسال ردود أو تعديل ملفات Google في هذه المعاينة.</aside><div id="marsad-root"></div></body></html>`);
  await writeFile(join(output, 'index.html'), `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>معاينة مركز عمليات مرصد</title><link rel="stylesheet" href="/preview-shell.css"><script defer src="/preview-shell.js"></script></head><body><header><div><h1>مركز عمليات مرصد</h1><p>معاينة من مكوّنات التطبيق الفعلية · بيانات تجريبية فقط · بانتظار اعتمادك</p></div><div class="controls"><label>عرض الشاشة<select id="viewport"><option value="fit">تلقائي</option><option value="320">جوال 320</option><option value="390">جوال 390</option><option value="768">تابلت 768</option><option value="1440">كمبيوتر 1440</option></select></label><label>حالة القراءة<select id="scenario"><option value="normal">تقييمات وتعديلات</option><option value="empty">قائمة فارغة</option><option value="forbidden">رفض الصلاحية</option><option value="disabled">API غير مفعّل</option><option value="quota">بلوغ حد الطلبات</option><option value="expired">انتهاء جلسة Google</option><option value="invalid">استجابة غير مكتملة</option><option value="repeat">تكرار رمز الصفحة</option></select></label><button id="restart" type="button">إعادة المعاينة</button></div></header><main class="stage"><iframe id="preview-frame" title="معاينة مرصد ببيانات تجريبية" src="/app.html?view=operations&amp;profile=locations%2Fpreview-contracting"></iframe></main><footer>اختيار عرض الشاشة يغيّر مساحة التطبيق الفعلية لاختبار التصميم المتجاوب. المسودات داخل الصفحة فقط.</footer></body></html>`);
  await writeFile(join(output, 'preview-shell.css'), `@font-face{font-family:Arabic;src:url('/assets/fonts/noto-sans-arabic-arabic-ce85091f0209.woff2')}*{box-sizing:border-box}body{margin:0;background:#e6efed;color:#103f37;font-family:Arabic,sans-serif}header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:17px 24px;background:white;border-bottom:1px solid #ccded8}h1{font-size:21px;margin:0}p{font-size:12px;margin:4px 0 0;color:#57786e}.controls{display:flex;gap:10px;align-items:end;flex-wrap:wrap}label{display:flex;flex-direction:column;gap:5px;font-size:11px}select,button{min-height:38px;padding:5px 10px;font:inherit;border:1px solid #b9d1c9;border-radius:9px;color:#103f37;background:#f6faf8}button{cursor:pointer}.stage{padding:16px;overflow:auto;direction:ltr}iframe{display:block;width:100%;height:calc(100vh - 205px);min-height:640px;margin:0 auto;background:white;border:1px solid #c2d6ce;border-radius:14px;box-shadow:0 12px 40px #123b3010}.size-320{width:320px}.size-390{width:390px}.size-768{width:768px}.size-1440{width:1440px}footer{text-align:center;padding:0 20px 14px;font-size:11px;color:#57786e}@media(max-width:760px){header{display:block;padding:14px 16px}.controls{margin-top:12px}h1{font-size:19px}.stage{padding:10px}iframe{min-height:750px}}`);
  await writeFile(join(output, 'preview-shell.js'), `const frame=document.getElementById('preview-frame'),width=document.getElementById('viewport'),scenario=document.getElementById('scenario');function reset(){if(!confirm('ستبدأ معاينة جديدة وتُمسح المسودات التجريبية الحالية. هل تتابع؟'))return;frame.src='/app.html?view=operations&profile=locations%2Fpreview-contracting&scenario='+scenario.value}width.addEventListener('change',()=>{frame.className=width.value==='fit'?'':'size-'+width.value});scenario.addEventListener('change',reset);document.getElementById('restart').addEventListener('click',reset);`);
  await writeFile(join(output, 'vercel.json'), JSON.stringify({
    framework: null, buildCommand: null, installCommand: null, cleanUrls: false,
    headers: [{ source: '/(.*)', headers: [
      { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
      { key: 'Cache-Control', value: 'private, no-store' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'Content-Security-Policy', value: "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'; frame-src 'self'; form-action 'none'; connect-src 'none'; img-src 'self' data: blob:; script-src 'self'; style-src 'self'; font-src 'self'" },
    ] }],
  }, null, 2));
  return output;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const flag = process.argv.find(value => value.startsWith('--out='));
  const output = await buildOperationsPreview(flag ? flag.slice(6) : join(root, '..', 'marsad-operations-preview'));
  // For a Git-backed preview, the hosting configuration is supplied at the
  // repository root; do not expose a second config as a static download.
  if (process.argv.includes('--without-config')) await rm(join(output, 'vercel.json'));
  console.log(`Standalone synthetic preview built: ${output}`);
}

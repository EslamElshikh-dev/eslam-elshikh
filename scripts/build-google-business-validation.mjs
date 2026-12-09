import { copyFile, lstat, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderGoogleBusinessAdmin } from '../src/google-business/page.mjs';

// Separate preview project only. This builder never reads OAuth secrets, creates
// sessions, rewrites authentication, or generates synthetic provider responses.
if (process.env.VERCEL_GIT_COMMIT_REF !== undefined && process.env.VERCEL_GIT_COMMIT_REF !== 'codex/marsad-operations-live-test') {
  throw new Error('Google Business validation may be built only from codex/marsad-operations-live-test.');
}
if (process.env.VERCEL_ENV === 'production') {
  throw new Error('Google Business validation cannot be built for production. Use a separate preview deployment.');
}
if (process.env.VERCEL_ENV && !['preview', 'development'].includes(process.env.VERCEL_ENV)) {
  throw new Error('Unsupported deployment environment for Google Business validation.');
}
if (process.argv.length > 2) throw new Error('This builder has a fixed validation-dist output and accepts no output overrides.');

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'validation-dist');
const config = JSON.parse(await readFile(resolve(root, 'vercel.json'), 'utf8'));
if (config.outputDirectory !== 'validation-dist' || config.buildCommand !== 'node scripts/build-google-business-validation.mjs') {
  throw new Error('The validation build must target validation-dist using its dedicated builder.');
}
if (config.git?.deploymentEnabled !== false) {
  throw new Error('Automatic Git deployments must be disabled for the validation branch.');
}
const apiEntries = (await readdir(resolve(root, 'api'))).sort();
if (apiEntries.length !== 1 || apiEntries[0] !== 'google-business.js') {
  throw new Error('The validation project may contain only api/google-business.js.');
}
if (Object.keys(config.functions || {}).join(',') !== 'api/google-business.js' || config.functions['api/google-business.js'].maxDuration !== 30) {
  throw new Error('Unexpected serverless function configuration.');
}
const rewrites = [
  { source: '/admin/google-business/', destination: '/api/google-business/?route=dashboard' },
  { source: '/admin/google-business/:section/', destination: '/api/google-business/?route=dashboard&section=:section' },
];
if (JSON.stringify(config.rewrites) !== JSON.stringify(rewrites) || config.routes || config.redirects) {
  throw new Error('Only the original Google Business admin rewrites are permitted.');
}

// Obtain asset references from the unchanged production renderer, but leave the
// admin HTML dynamic so the unchanged server retains every auth/origin guard.
const html = renderGoogleBusinessAdmin('validation', 'profiles');
const assets = new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)(?:[?#][^"]*)?"/g)].map(match => match[1].slice(1)));
for (const path of [...assets]) {
  if (!path.endsWith('.css')) continue;
  const css = await readFile(resolve(root, path), 'utf8');
  for (const match of css.matchAll(/url\(['"]?(\/assets\/[^'"\s)]+)['"]?\)/g)) assets.add(match[1].slice(1));
}
for (const filename of await readdir(resolve(root, 'assets/google-business/brands'))) {
  if (!/^[a-z0-9-]+\.(?:png|jpe?g|webp)$/i.test(filename)) throw new Error('Unexpected profile logo asset.');
  assets.add(`assets/google-business/brands/${filename}`);
}
assets.add('assets/fonts/NotoSansArabic-OFL.txt');
for (const path of assets) {
  const source = resolve(root, path);
  if (!path.startsWith('assets/') || relative(root, source).startsWith(`..${sep}`) || !(await lstat(source)).isFile()) {
    throw new Error('Unsafe validation asset path.');
  }
}
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const path of [...assets].sort()) {
  const destination = resolve(output, path);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(resolve(root, path), destination);
}

await writeFile(resolve(output, 'index.html'), `<!doctype html>
<html lang="ar-SA" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>مرصد — بيئة اختبار وصول Google</title><link rel="icon" href="/assets/icons/favicon-32.png"><link rel="stylesheet" href="/validation.css"></head><body><main>
<p class="eyebrow">مرصد · بيئة اختبار مستقلة</p><h1>اختبار الوصول إلى Google Business Profile</h1>
<p>هذه بيئة اختبار للقراءة فقط، للتحقق من إتاحة التقييمات ومقارنة تعديلات Google عبر جلسة إدارة مخوّلة.</p>
<p>تستخدم صفحة إدارة Google الأصلية وضوابط تسجيل الدخول والصلاحيات نفسها. لا تحتوي على سجل حالات مرصد، ولا ترسل ردودًا أو تعدّل بيانات الأنشطة.</p>
<a href="/admin/google-business/profiles/">فتح صفحة ملفات Google التجارية</a>
<p class="note">التشغيل يتطلب إعداد OAuth مستقلًا ومصرّحًا به. لا تشير هذه الصفحة إلى أن الاتصال مفعّل أو أن اختبار الإتاحة نجح.</p>
</main></body></html>\n`, 'utf8');
await writeFile(resolve(output, 'validation.css'), `@font-face{font-family:NotoArabic;src:url('/assets/fonts/noto-sans-arabic-arabic-ce85091f0209.woff2') format('woff2');font-display:swap}*{box-sizing:border-box}body{margin:0;background:#f3f6f4;color:#183c35;font-family:NotoArabic,system-ui,sans-serif;line-height:1.9}main{width:min(44rem,calc(100% - 2rem));margin:8vh auto;padding:clamp(1.25rem,5vw,3rem);background:#fff;border:1px solid #dce7e1;border-radius:1rem}h1{font-size:clamp(1.4rem,4vw,2rem);line-height:1.6}.eyebrow{color:#577a6d;font-size:.85rem}.note{color:#64766f;font-size:.85rem;margin-top:1.5rem}a{display:inline-block;margin-top:.5rem;padding:.7rem 1rem;background:#185a47;color:#fff;border-radius:.5rem;text-decoration:none}a:focus-visible{outline:3px solid #74ab91;outline-offset:4px}\n`, 'utf8');
await writeFile(resolve(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n', 'utf8');
console.log(`Google Business validation: copied ${assets.size} original assets into validation-dist; only the Google Business API entrypoint remains.`);

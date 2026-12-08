import { apiPath } from './paths.mjs';

export function renderGoogleBusinessAdmin(version) {
  return `<!doctype html>
<html lang="ar-SA" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow, noarchive">
  <meta name="referrer" content="no-referrer">
  <title>ملفات Google التجارية | مرصد إسلام الشيخ</title>
  <link rel="icon" href="/favicon.ico">
  <script src="/assets/js/theme.js"></script>
  <link rel="stylesheet" href="/assets/css/google-business-admin.css?v=${version}">
  <script type="module" src="/assets/js/google-business-admin.js?v=${version}"></script>
</head>
<body data-api="${apiPath}">
  <a class="skip" href="#main">انتقل إلى المحتوى</a>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="/">إسلام الشيخ</a>
      <div class="topbar-actions">
        <a href="/marsad/">لوحة الحالات في مرصد</a>
        <button type="button" id="logout" class="button secondary" hidden>تسجيل الخروج</button>
      </div>
    </div>
  </header>
  <main id="main" class="container">
    <header class="page-header">
      <h1>ملفات Google التجارية</h1>
      <p>متابعة التحقق وقراءة مؤشرات الأداء من حساب الإدارة.</p>
    </header>
    <section id="connection" class="panel connect" aria-label="ربط حساب Google">
      <h2>الدخول بحساب Google</h2>
      <p id="session-state" role="status">جارٍ التحقق من جاهزية الاتصال…</p>
      <a id="login" class="button" href="${apiPath}?action=login" hidden>تسجيل الدخول بحساب Google</a>
    </section>
    <noscript><p>فعّل JavaScript لعرض الملفات وحالة الاتصال.</p></noscript>
    <div id="workspace" class="workspace" hidden>
      <aside class="panel files" aria-label="اختيار ملف تجاري">
        <h2>الملفات</h2>
        <label for="account">حساب الملفات</label>
        <select id="account"><option value="">اختر الحساب</option></select>
        <button type="button" id="more-accounts" class="button secondary" hidden>المزيد من الحسابات</button>
        <label for="search">ابحث في الملفات</label>
        <input id="search" type="search" placeholder="اسم الملف أو رقم الهاتف" disabled>
        <p id="files-state" class="muted" role="status"></p>
        <ul id="files-list" class="file-list"></ul>
        <button type="button" id="more-files" class="button secondary" hidden>تحميل ملفات إضافية</button>
      </aside>
      <section class="profile" aria-labelledby="profile-name">
        <header class="panel profile-header">
          <div><h2 id="profile-name">اختر ملفًا تجاريًا</h2><p id="profile-id" class="muted" dir="ltr"></p></div>
          <p id="connected-account" class="muted"></p>
          <nav id="tabs" class="tabs" aria-label="أقسام الملف" hidden>
            <button type="button" data-panel="status" aria-pressed="true">الحالة والسجل</button>
            <button type="button" data-panel="options" aria-pressed="false">طرق التحقق</button>
            <button type="button" data-panel="performance" aria-pressed="false">الأداء اليومي</button>
            <button type="button" data-panel="keywords" aria-pressed="false">كلمات البحث</button>
          </nav>
        </header>
        <div id="profile-panels" hidden>
          <section class="panel" id="status" aria-labelledby="status-heading">
            <div class="section-header"><h3 id="status-heading">الحالة لدى Google</h3><button type="button" id="read-status" class="button secondary">تحديث الحالة</button></div>
            <p id="voice" role="status"></p>
            <dl class="facts">
              <div><dt>سلطة إدارة الملف</dt><dd id="authority">—</dd></div>
              <div><dt>حالة النشر والإدارة</dt><dd id="merchant">—</dd></div>
              <div><dt>وقت آخر قراءة</dt><dd id="checked">—</dd></div>
            </dl>
            <h3>محاولات التحقق</h3>
            <div id="history" role="status"></div>
          </section>
          <section class="panel" id="options" aria-labelledby="options-heading" hidden>
            <div class="section-header"><h3 id="options-heading">طرق التحقق المتاحة</h3></div>
            <form id="options-form" autocomplete="off">
              <label for="option-language">لغة القراءة</label>
              <select id="option-language"><option value="compare">مقارنة العربية والإنجليزية</option><option value="ar">العربية</option><option value="en">الإنجليزية</option></select>
              <label id="context-control" class="check" hidden><input type="checkbox" id="use-address"> استخدام عنوان التحقق الخاص بنشاط منطقة الخدمة</label>
              <fieldset id="address" hidden disabled>
                <legend>عنوان التحقق</legend>
                <div class="fields">
                  <label>المنطقة الإدارية<input id="region" maxlength="120" required></label>
                  <label>المدينة<input id="city" maxlength="120" required></label>
                  <label>الرمز البريدي<input id="postal" inputmode="numeric" maxlength="5"></label>
                  <label class="wide">العنوان<textarea id="street" rows="3" maxlength="602" required></textarea></label>
                </div>
                <label class="check"><input type="checkbox" id="confirm-address" required> هذا عنوان النشاط الفعلي، وأوافق على إرساله إلى Google لفحص الطرق المتاحة.</label>
              </fieldset>
              <button type="submit" id="read-options" class="button">قراءة الطرق من Google</button>
            </form>
            <div id="option-results" role="status"></div>
          </section>
          <section class="panel" id="performance" aria-labelledby="performance-heading" hidden>
            <div class="section-header"><h3 id="performance-heading">الأداء اليومي</h3><div class="section-actions">
              <label class="sr-only" for="days">فترة الأداء</label>
              <select id="days"><option value="7">آخر ٧ أيام</option><option value="30" selected>آخر ٣٠ يومًا</option><option value="90">آخر ٩٠ يومًا</option></select>
              <button type="button" id="read-performance" class="button">قراءة الأداء</button><button type="button" id="export-performance" class="button secondary" disabled>تنزيل JSON</button>
            </div></div>
            <p id="performance-state" class="muted" role="status"></p>
            <div id="performance-data" hidden>
              <div id="metric-summary" class="metric-summary"></div>
              <div class="section-header chart-header"><h4>آخر ٧ أيام في الفترة</h4><div><label class="sr-only" for="chart-metric">المؤشر المعروض</label><select id="chart-metric"><option value="CALL_CLICKS">ضغطات الاتصال</option><option value="MESSAGING_CLICKS">ضغطات المراسلة</option><option value="BUSINESS_DIRECTION_REQUESTS">طلبات الاتجاهات</option></select></div></div>
              <ul id="trend" class="trend"></ul>
              <div class="table-wrap" tabindex="0" role="region" aria-label="مؤشرات الأداء حسب اليوم">
                <table><thead><tr><th scope="col">اليوم</th><th scope="col">الاتصال</th><th scope="col">المراسلة</th><th scope="col">الاتجاهات</th><th scope="col">الموقع</th><th scope="col">الظهور</th><th scope="col">الحجوزات</th></tr></thead><tbody id="daily-rows"></tbody></table>
              </div>
              <p class="muted">الأرقام من Google حتى أمس بتوقيت الرياض. تعني «—» أن Google لم ترجع قراءة. المراسلة تشمل ضغطات قنوات المحادثة المفعّلة مثل واتساب.</p>
            </div>
          </section>
          <section class="panel" id="keywords" aria-labelledby="keywords-heading" hidden>
            <div class="section-header"><h3 id="keywords-heading">كلمات البحث</h3><div class="section-actions">
              <label class="sr-only" for="month">شهر كلمات البحث</label><select id="month"></select>
              <button type="button" id="read-keywords" class="button">قراءة الكلمات</button><button type="button" id="export-keywords" class="button secondary" disabled>تنزيل JSON</button>
            </div></div>
            <p id="keywords-state" class="muted" role="status"></p>
            <div id="keyword-data" class="table-wrap" tabindex="0" role="region" aria-label="جدول كلمات البحث" hidden>
              <table><thead><tr><th scope="col">الكلمة كما ظهرت في Google</th><th scope="col">مرات الظهور</th></tr></thead><tbody id="keyword-rows"></tbody></table>
            </div>
            <button type="button" id="more-keywords" class="button secondary" hidden>قراءة الصفحة التالية</button>
          </section>
        </div>
      </section>
    </div>
  </main>
</body>
</html>`;
}

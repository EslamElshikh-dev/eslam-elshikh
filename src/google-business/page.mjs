import { apiPath, dashboardSections, dashboardUrl } from './paths.mjs';

const icon = (name) => `<span class="icon icon-${name}" aria-hidden="true"></span>`;
const workspaceLink = (section, text, className = '', picker = false) =>
  `<a class="${className}" href="${dashboardUrl(section)}" data-view="${section}"${picker ? ' data-picker' : ''}>${text}</a>`;

function brand(className, signIn = false) {
  const logo = signIn ? 'eslam-elshikh-logo-20260827.webp' : 'eslam-elshikh-logo-ui-20260827.webp';
  const size = signIn ? 500 : 192;
  const lockup = `<img class="brand-logo" src="/assets/brand/${logo}" width="${size}" height="${size}" alt="" decoding="async"><span class="brand-copy"><strong>مرصد</strong><small>إسلام الشيخ</small></span>`;
  return signIn
    ? `<a class="brand ${className}" href="/" aria-label="الموقع الشخصي لإسلام الشيخ">${lockup}</a>`
    : workspaceLink('overview', lockup, `brand ${className}`);
}

function workspaceNavigation(current) {
  return Object.entries(dashboardSections)
    .map(
      ([section, item]) =>
        `<a class="nav-item" href="${dashboardUrl(section)}" data-view="${section}"${section === current ? ' aria-current="page"' : ''}>
      ${icon(section)}<span class="nav-label">${item.label}</span><span class="nav-short">${item.compact}</span>
    </a>`,
    )
    .join('');
}

export function renderGoogleBusinessAdmin(version, current = 'overview') {
  return `<!doctype html>
<html lang="ar-SA" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow, noarchive">
  <meta name="referrer" content="no-referrer">
  <meta name="theme-color" content="#f0f2f5" data-theme-color>
  <title>ملفات Google التجارية | مرصد إسلام الشيخ</title>
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/icons/favicon-32.png">
  <script src="/assets/js/theme.js"></script>
  <link rel="stylesheet" href="/assets/css/google-business-admin.css?v=${version}">
  <script type="module" src="/assets/js/google-business-admin.js?v=${version}"></script>
</head>
<body data-api="${apiPath}" data-initial-view="${current}">
  <section id="connection" class="sign-in" aria-labelledby="sign-in-heading">
    <div class="sign-in-banner">
      ${brand('sign-in-brand', true)}
      <div class="sign-in-intro"><h1 id="sign-in-heading">ملفات Google التجارية</h1><p>تابع التحقق والأداء اليومي وكلمات البحث.</p></div>
    </div>
    <div class="sign-in-card">
      <span class="sign-in-emblem">${icon('verification')}</span>
      <h2>دخول الإدارة</h2>
      <p id="session-state" role="status">جارٍ التحقق من جاهزية الاتصال…</p>
      <a id="login" class="button primary" href="${apiPath}?action=login&amp;section=${current}" hidden>${icon('google')} تسجيل الدخول بحساب Google</a>
      <a class="text-link" href="/marsad/">لوحة الحالات في مرصد ${icon('external')}</a>
      <noscript><p>فعّل JavaScript لعرض الملفات وحالة الاتصال.</p></noscript>
    </div>
  </section>

  <div id="workspace" class="app-shell" hidden>
    <a class="skip" href="#main">انتقل إلى المحتوى</a>
    <aside class="sidebar">
      ${brand('sidebar-brand')}
      <nav id="workspace-nav" class="workspace-nav" aria-label="أقسام اللوحة">${workspaceNavigation(current)}</nav>
      <div class="sidebar-footer">
        <a class="casebook-link" href="/marsad/">${icon('external')} لوحة الحالات في مرصد</a>
        <div class="account-badge">
          <img src="/assets/brand/eslam-elshikh-portrait-20260827.webp" width="36" height="36" alt="">
          <div><span>حساب Google متصل</span><bdi id="connected-account"></bdi></div>
          <span class="connection-dot" aria-hidden="true"></span>
        </div>
      </div>
    </aside>

    <div class="work-area">
      <header class="toolbar">
        ${brand('mobile-brand')}
        <nav class="crumb" aria-label="مسار الصفحة">${workspaceLink('overview', 'مرصد')}<span aria-hidden="true">/</span><span id="current-section" aria-current="page">${dashboardSections[current].label}</span></nav>
        <div class="toolbar-actions">
          <a class="profile-switch" href="${dashboardUrl('profiles')}" data-view="profiles" data-picker>
            <span id="profile-initial" class="profile-token" aria-hidden="true">${icon('profiles')}</span>
            <span id="active-profile">اختيار ملف تجاري</span><span class="switch-arrow" aria-hidden="true"></span>
          </a>
          <button type="button" id="logout" class="button icon-button" aria-label="تسجيل الخروج" title="تسجيل الخروج">${icon('exit')}</button>
        </div>
      </header>

      <main id="main" class="content">
        <header class="page-heading">
          <span class="page-emblem"><span id="view-icon" class="icon icon-${current}" aria-hidden="true"></span></span>
          <div><h1 id="view-heading" tabindex="-1">${dashboardSections[current].label}</h1><p id="page-context" hidden></p></div>
        </header>
        <section id="profile-required" class="panel empty-context" hidden aria-labelledby="profile-required-title">
          <span class="empty-icon">${icon('profiles')}</span><h2 id="profile-required-title">اختر ملفًا تجاريًا</h2>
          <p id="profile-required-copy"></p>
          ${workspaceLink('profiles', 'اختيار ملف', 'button primary', true)}
        </section>

        <section data-page="overview"${current === 'overview' ? '' : ' hidden'}>
          <div id="overview-start" class="overview-banner">
            <div><h2>اختر ملفًا تجاريًا للمتابعة</h2><p id="directory-overview">جارٍ قراءة الحسابات من Google…</p></div>
            ${workspaceLink('profiles', `عرض الملفات ${icon('arrow')}`, 'button banner-action')}
          </div>
          <div id="overview-profile" hidden>
            <div class="overview-banner profile-banner">
              <div class="banner-identity"><span id="overview-initial" class="banner-token" aria-hidden="true"></span><div><h2 id="overview-name"></h2><p id="overview-location" hidden></p></div></div>
              ${workspaceLink('profiles', `تغيير الملف ${icon('arrow')}`, 'button banner-action', true)}
            </div>
            <div class="overview-grid">
              <section class="panel overview-status" aria-labelledby="overview-status-heading">
                <div class="section-head"><span class="section-icon">${icon('verification')}</span><h2 id="overview-status-heading">الحالة لدى Google</h2></div>
                <p id="overview-voice" class="status-pill" role="status">بانتظار القراءة</p>
                <p id="overview-checked" class="muted"></p>
                ${workspaceLink('verification', `عرض الحالة وسجل التحقق ${icon('arrow')}`, 'text-link')}
              </section>
              <section class="panel overview-performance" aria-labelledby="overview-performance-heading">
                <div class="section-head"><span class="section-icon">${icon('performance')}</span><h2 id="overview-performance-heading">أداء آخر ٧ أيام</h2><button type="button" id="read-overview" class="button quiet">${icon('refresh')} تحديث</button></div>
                <div id="overview-metrics" class="overview-metrics" hidden></div>
                <p id="overview-performance-state" class="muted" role="status"></p>
                ${workspaceLink('performance', `فتح التقرير اليومي ${icon('arrow')}`, 'text-link')}
              </section>
            </div>
          </div>
        </section>

        <section data-page="profiles" class="directory"${current === 'profiles' ? '' : ' hidden'}>
          <div class="panel directory-controls">
            <div class="directory-tools">
              <div><label for="account">حساب الملفات</label><div class="account-controls"><select id="account"><option value="">اختر الحساب</option></select><button type="button" id="more-accounts" class="button secondary" hidden>المزيد من الحسابات</button></div></div>
              <div><label for="search">ابحث في الملفات</label><div class="search-field">${icon('keywords')}<input id="search" type="search" placeholder="اسم الملف أو الفئة أو المدينة أو الهاتف" disabled></div></div>
            </div>
            <div class="directory-filters">
              <div><label for="file-status">الحالة</label><select id="file-status" disabled><option value="">كل الحالات</option></select></div>
              <div><label for="file-category">الفئة الرئيسية</label><select id="file-category" disabled><option value="">كل الفئات</option></select></div>
              <div><label for="file-group">تجميع الملفات</label><select id="file-group" disabled><option value="status">حسب الحالة</option><option value="category">حسب الفئة</option><option value="name">حسب الاسم</option></select></div>
            </div>
            <div class="directory-summary">
              <div><p id="files-state" class="directory-count" role="status"></p><p id="files-details-state" class="muted directory-details-state"></p></div>
              <div class="actions"><button type="button" id="clear-file-filters" class="button quiet" disabled>مسح الفلاتر</button><button type="button" id="refresh-directory" class="button quiet" disabled>${icon('refresh')} تحديث الحالات والشعارات</button></div>
            </div>
          </div>
          <div id="files-list" class="directory-results" role="region" aria-label="نتائج البحث في الملفات"></div>
          <button type="button" id="more-files" class="button secondary" hidden>تحميل ملفات إضافية</button>
        </section>

        <div data-page="verification" data-needs-profile class="verification-grid" hidden>
          <section class="panel verification-status" id="status" aria-labelledby="status-heading">
            <div class="section-head"><span class="section-icon">${icon('verification')}</span><h2 id="status-heading">الحالة الحالية</h2><button type="button" id="read-status" class="button quiet">${icon('refresh')} تحديث الحالة</button></div>
            <p id="voice" class="status-pill" role="status"></p>
            <dl class="facts">
              <div><dt>سلطة الملكية لدى Google</dt><dd id="authority">—</dd></div>
              <div><dt>التحكم في ظهور الملف</dt><dd id="merchant">—</dd></div>
              <div><dt>حالة تشغيل النشاط</dt><dd id="business-opening">—</dd></div>
              <div><dt>آخر قراءة بتوقيت الرياض</dt><dd id="checked">—</dd></div>
            </dl>
            <div class="verification-subsection">
              <h3>محاولات التحقق لدى Google</h3>
              <p id="history-state" class="muted" role="status"></p>
              <ol id="history" class="rows verification-attempts"></ol>
              <button type="button" id="more-verifications" class="button quiet" hidden>عرض محاولات أقدم</button>
            </div>
          </section>
          <section class="panel verification-options" id="options" aria-labelledby="options-heading">
            <div class="section-head"><span class="section-icon">${icon('profiles')}</span><h2 id="options-heading">طرق التحقق المتاحة</h2></div>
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
              <button type="submit" id="read-options" class="button primary">قراءة الطرق من Google</button>
            </form>
            <div id="option-results" class="results" role="status"></div>
          </section>
          <section class="panel verification-records" aria-labelledby="case-history-heading">
            <div class="section-head"><span class="section-icon">${icon('profiles')}</span><h2 id="case-history-heading">الحالات السابقة الموثّقة</h2><a class="text-link" href="/marsad/">فتح لوحة الحالات ${icon('external')}</a></div>
            <p id="case-history-state" class="muted" role="status"></p>
            <div id="case-history-results"></div>
          </section>
        </div>

        <section data-page="performance" data-needs-profile hidden aria-label="تقرير الأداء اليومي">
          <div class="panel report-controls">
            <div class="report-period"><label for="days">فترة الأداء</label><select id="days"><option value="7">آخر ٧ أيام</option><option value="30" selected>آخر ٣٠ يومًا</option><option value="90">آخر ٩٠ يومًا</option></select></div>
            <div class="actions">
              <button type="button" id="read-performance" class="button primary">${icon('refresh')} قراءة الأداء</button>
              <button type="button" id="read-comparison" class="button secondary" aria-controls="performance-chart performance-comparison">${icon('performance')} مقارنة بالفترة السابقة</button>
              <details id="performance-download" class="report-download" hidden>
                <summary class="button secondary">${icon('download')} تنزيل التقرير</summary>
                <div class="download-options">
                  <button type="button" id="export-performance-csv" class="button quiet">جدول Excel (CSV)</button>
                  <button type="button" id="export-performance" class="button quiet">تنزيل JSON</button>
                </div>
              </details>
            </div>
            <p id="performance-state" class="muted" role="status"></p>
          </div>
          <div id="performance-data" class="report-body" hidden>
            <div id="metric-summary" class="metric-summary" role="group" aria-label="اختر مؤشرًا للرسم"></div>
            <section class="panel chart-panel" id="performance-chart" aria-labelledby="chart-heading">
              <div class="section-head"><span class="section-icon">${icon('performance')}</span><h2 id="chart-heading" tabindex="-1">اتجاه المؤشر</h2><label class="sr-only" for="chart-metric">المؤشر المعروض</label><select id="chart-metric"></select></div>
              <div class="trend-layout">
                <div class="trend-visual">
                  <div class="trend-legend" aria-label="الفترات المعروضة">
                    <span class="trend-key">الحالية</span><span class="trend-key previous" id="trend-previous-key" hidden>السابقة</span>
                  </div>
                  <canvas id="trend" aria-hidden="true"></canvas>
                  <p id="chart-note" class="muted" hidden>لا توجد قراءات لهذا المؤشر في الفترات المعروضة.</p>
                  <label class="sr-only" for="trend-day">اليوم في الفترة</label>
                  <input id="trend-day" type="range" min="0" max="0" value="0" dir="ltr" hidden>
                </div>
                <section class="trend-inspector" aria-labelledby="trend-day-heading">
                  <h3 id="trend-day-heading">قراءة اليوم</h3>
                  <dl id="trend-readings"></dl>
                  <button type="button" id="trend-peak" class="button quiet" aria-controls="trend-readings" hidden>اعرض أعلى يوم</button>
                </section>
              </div>
              <p id="trend-alignment" class="muted table-note" hidden>يعرض المحور تواريخ الفترة الحالية. تُقارَن الأيام بترتيبها من بداية كل فترة، وتظهر التواريخ تحت «قراءة اليوم».</p>
            </section>
            <details class="panel data-coverage" id="data-coverage">
              <summary>تغطية البيانات وتعريف المؤشرات</summary>
              <p class="muted table-note">الإجماليات تجمع الأيام التي أبلغت Google عنها. تظهر «٠» عندما تسجّل Google صفرًا، وتظهر «—» عند غياب القراءة.</p>
              <div class="table-wrap" tabindex="0" role="region" aria-label="تغطية مؤشرات الأداء">
                <table class="pinned-heading"><thead><tr><th scope="col">المؤشر</th><th scope="col">الأيام المتاحة</th><th scope="col">أحدث يوم متاح</th><th scope="col">ما الذي يُقاس</th></tr></thead><tbody id="coverage-rows"></tbody></table>
              </div>
            </details>
            <section class="panel" id="performance-comparison" aria-labelledby="comparison-heading" hidden>
              <h2 id="comparison-heading">المقارنة بالفترة السابقة</h2>
              <p id="comparison-state" class="muted table-note" role="status"></p>
              <div class="table-wrap" id="comparison-table" tabindex="0" role="region" aria-label="مقارنة أداء الفترتين" hidden>
                <table class="pinned-heading"><thead><tr><th scope="col">المؤشر</th><th scope="col">الفترة الحالية</th><th scope="col">الفترة السابقة</th><th scope="col">التغيّر</th></tr></thead><tbody id="comparison-rows"></tbody></table>
              </div>
            </section>
            <section class="panel" aria-labelledby="daily-heading">
              <h2 id="daily-heading">البيانات حسب اليوم</h2>
              <div class="table-wrap" tabindex="0" role="region" aria-label="مؤشرات الأداء حسب اليوم">
                <table class="pinned-heading"><thead><tr><th scope="col">اليوم</th><th scope="col">الاتصال</th><th scope="col">المراسلة</th><th scope="col">الاتجاهات</th><th scope="col">الموقع</th><th scope="col">الظهور</th><th scope="col">الحجوزات</th></tr></thead><tbody id="daily-rows"></tbody></table>
              </div>
              <p class="muted table-note">تشمل الفترة الأيام المنتهية بتوقيت الرياض. قد تحدّث Google قراءات الأيام الأخيرة.</p>
            </section>
          </div>
        </section>

        <section data-page="keywords" data-needs-profile hidden aria-label="تقرير كلمات البحث">
          <div class="panel report-controls">
            <div class="report-period"><label for="month">شهر كلمات البحث</label><select id="month"></select></div>
            <div class="actions"><button type="button" id="read-keywords" class="button primary">${icon('refresh')} قراءة الكلمات</button><button type="button" id="export-keywords" class="button secondary" disabled>${icon('download')} تنزيل JSON</button></div>
            <p id="keywords-state" class="muted" role="status"></p>
          </div>
          <section id="keyword-data" class="panel report-body" aria-labelledby="keyword-heading" hidden>
            <h2 id="keyword-heading">كلمات البحث ومرات الظهور</h2>
            <div class="table-wrap" tabindex="0" role="region" aria-label="جدول كلمات البحث">
              <table class="keyword-table"><thead><tr><th scope="col">الكلمة كما ظهرت في Google</th><th scope="col">مرات الظهور</th></tr></thead><tbody id="keyword-rows"></tbody></table>
            </div>
            <button type="button" id="more-keywords" class="button secondary" hidden>قراءة الصفحة التالية</button>
          </section>
        </section>
      </main>
    </div>
  </div>
</body>
</html>`;
}

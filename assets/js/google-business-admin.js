const get = (id) => document.getElementById(id);
const number = new Intl.NumberFormat('ar-SA');
const dayFormat = new Intl.DateTimeFormat('ar-SA', {
  calendar: 'gregory',
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
});
const monthFormat = new Intl.DateTimeFormat('ar-SA', {
  calendar: 'gregory',
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('ar-SA', {
  calendar: 'gregory',
  timeZone: 'Asia/Riyadh',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});
const DAY = 86_400_000;
const panels = ['status', 'options', 'performance', 'keywords'];
const fileTools = ['read-status', 'read-options', 'read-performance', 'read-keywords', 'days', 'month'];
const counters = [
  ['CALL_CLICKS', 'ضغطات الاتصال'],
  ['MESSAGING_CLICKS', 'ضغطات المراسلة'],
  ['BUSINESS_DIRECTION_REQUESTS', 'طلبات الاتجاهات'],
  ['WEBSITE_CLICKS', 'ضغطات الموقع'],
  ['impressions', 'مرات الظهور'],
  ['BUSINESS_BOOKINGS', 'الحجوزات'],
];
const impressionKeys = [
  'BUSINESS_IMPRESSIONS_DESKTOP_SEARCH',
  'BUSINESS_IMPRESSIONS_MOBILE_SEARCH',
  'BUSINESS_IMPRESSIONS_DESKTOP_MAPS',
  'BUSINESS_IMPRESSIONS_MOBILE_MAPS',
];
const methods = {
  ADDRESS: 'بطاقة بريدية',
  AUTO: 'تحقّق تلقائي',
  EMAIL: 'بريد إلكتروني',
  PHONE_CALL: 'اتصال هاتفي',
  SMS: 'رسالة نصية',
  VETTED_PARTNER: 'شريك معتمد',
  VIDEO: 'تسجيل فيديو',
  LIVE_STREAM_VIDEO: 'مكالمة فيديو',
};
const attemptStates = { COMPLETED: 'مكتملة', PENDING: 'قيد الانتظار', FAILED: 'لم تنجح' };
const state = {
  session: null,
  accountPage: null,
  filePage: null,
  files: new Map(),
  file: null,
  filesRequest: null,
  fileScope: new AbortController(),
  performance: null,
  keywords: null,
  keywordPages: new Set(),
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function message(id, text, error = false) {
  get(id).textContent = text;
  get(id).classList.toggle('error', error);
}

function explain(data) {
  if (data.reason === 'SERVICE_DISABLED') return 'واجهة Google المطلوبة غير مفعّلة للمشروع.';
  if (data.providerStatus === 403) return 'Google لم تمنح هذا الحساب الوصول إلى القراءة المطلوبة.';
  if (data.providerStatus === 429) return 'بلغت Google حد الطلبات مؤقتًا. أعد القراءة بعد قليل.';
  return (
    {
      SETUP_REQUIRED: 'ربط Google بانتظار إعدادات الخادم.',
      ADMIN_ACCOUNT_REQUIRED: 'القراءة متاحة لحساب Google المعتمد للإدارة.',
      GOOGLE_INCOMPLETE_PERFORMANCE: 'تعذّرت قراءة بيانات الأداء بصيغتها الحالية. جرّب التحديث لاحقًا.',
      INVALID_VERIFICATION_ADDRESS: 'راجع بيانات العنوان والرمز البريدي.',
      CONTEXT_NOT_APPLICABLE: 'قراءة العنوان متاحة لنشاط منطقة الخدمة المؤهل.',
    }[data.error] || 'تعذّر إكمال القراءة. أعد المحاولة.'
  );
}

async function api(action, query = {}, { signal, body } = {}) {
  const url = new URL(document.body.dataset.api, location.origin);
  url.searchParams.set('action', action);
  for (const [key, value] of Object.entries(query)) if (value) url.searchParams.set(key, value);
  const response = await fetch(url, {
    cache: 'no-store',
    credentials: 'same-origin',
    redirect: 'error',
    signal,
    ...(body === undefined
      ? {}
      : {
          method: 'POST',
          body: JSON.stringify(body),
          headers: { 'Content-Type': 'application/json', 'X-GBP-CSRF': state.session?.csrf ?? '' },
        }),
  });
  const data = await response.json();
  if (response.status === 401 || data.providerStatus === 401) {
    resetSession('انتهت جلسة Google. سجّل الدخول لمتابعة القراءة.');
    throw new DOMException('Expired Google session', 'AbortError');
  }
  if (!response.ok) throw new Error(explain(data));
  return data;
}

function resetSession(text) {
  state.filesRequest?.abort();
  state.files.clear();
  state.session = null;
  selectFile(null);
  get('files-list').replaceChildren();
  get('account').replaceChildren();
  get('connected-account').textContent = '';
  get('workspace').hidden = true;
  get('connection').hidden = false;
  get('login').hidden = false;
  get('logout').hidden = true;
  message('session-state', text);
}

function digits(value) {
  return value.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15));
}

function searchKey(value) {
  return digits(value.normalize('NFKC'))
    .toLowerCase()
    .replace(/[\p{M}\u0640]/gu, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي');
}

function renderFiles() {
  const term = searchKey(get('search').value.trim());
  const phoneKey = (value) => value.replace(/\D/g, '').replace(/^(00966|966|0)/, '');
  const phoneTerm = /^[+\d\s()-]+$/.test(term) ? phoneKey(term) : '';
  const files = [...state.files.values()].filter((file) => {
    const haystack = searchKey([file.title, file.phone, file.locality, file.name].join(' '));
    return haystack.includes(term) || (phoneTerm && phoneKey(digits(file.phone ?? '')).includes(phoneTerm));
  });
  const fragment = document.createDocumentFragment();
  for (const file of files) {
    const row = element('li');
    const button = element('button', file.title || file.name);
    button.type = 'button';
    button.dataset.file = file.name;
    button.setAttribute('aria-pressed', String(state.file?.name === file.name));
    const detail = [file.locality, file.phone].filter(Boolean).join(' · ');
    if (detail) {
      const label = element('span', detail);
      label.dir = 'auto';
      button.append(label);
    }
    row.append(button);
    fragment.append(row);
  }
  get('files-list').replaceChildren(fragment);
  const count = number.format(files.length);
  const copy = files.length
    ? `${count} ملفًا${state.filePage ? ' · تتوفر ملفات إضافية' : ''}`
    : term
      ? 'لا توجد مطابقة في الملفات المحمّلة.'
      : 'لم تُرجع Google ملفات لهذا الحساب.';
  message('files-state', copy);
}

async function readAccounts() {
  get('more-accounts').disabled = true;
  try {
    const accountSelect = get('account');
    const data = await api('accounts', { pageToken: state.accountPage });
    const existing = new Set([...accountSelect.options].map((option) => option.value));
    for (const account of data.accounts) {
      if (existing.has(account.name)) continue;
      accountSelect.add(new Option(account.accountName || account.name, account.name));
      existing.add(account.name);
    }
    state.accountPage = data.nextPageToken !== state.accountPage ? data.nextPageToken : null;
    get('more-accounts').hidden = !state.accountPage;
    if (accountSelect.options.length === 2 && !state.accountPage) {
      accountSelect.selectedIndex = 1;
      await readFiles();
    } else {
      message(
        'files-state',
        accountSelect.options.length > 1 ? 'اختر حسابًا من القائمة.' : 'لم تُرجع Google حسابات لهذا الدخول.',
      );
    }
  } catch (error) {
    if (error.name !== 'AbortError') message('files-state', error.message, true);
  } finally {
    get('more-accounts').disabled = false;
  }
}

async function readFiles(append = false) {
  const account = get('account').value;
  state.filesRequest?.abort();
  const request = new AbortController();
  state.filesRequest = request;
  if (!append) {
    state.files.clear();
    state.filePage = null;
    get('search').value = '';
    get('search').disabled = true;
    get('files-list').replaceChildren();
    get('more-files').hidden = true;
    selectFile(null);
  }
  if (!account) {
    message('files-state', 'اختر حسابًا من القائمة.');
    return;
  }
  get('more-files').disabled = true;
  message('files-state', 'جارٍ قراءة الملفات من Google…');
  try {
    const data = await api('locations', { account, pageToken: state.filePage }, { signal: request.signal });
    if (request.signal.aborted) return;
    for (const file of data.locations) state.files.set(file.name, file);
    state.filePage = data.nextPageToken !== state.filePage ? data.nextPageToken : null;
    get('more-files').hidden = !state.filePage;
    get('search').disabled = !state.files.size;
    renderFiles();
  } catch (error) {
    if (!request.signal.aborted && error.name !== 'AbortError') message('files-state', error.message, true);
  } finally {
    if (!request.signal.aborted) get('more-files').disabled = false;
  }
}

function showPanel(id) {
  for (const panel of panels) get(panel).hidden = panel !== id;
  for (const button of get('tabs').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.panel === id));
  }
}

function showAddress(show) {
  get('address').hidden = !show;
  get('address').disabled = !show;
  if (!show) {
    for (const id of ['region', 'city', 'postal', 'street']) get(id).value = '';
    get('confirm-address').checked = false;
  }
}

function resetPerformance(text = '') {
  state.performance = null;
  get('export-performance').disabled = true;
  get('performance-data').hidden = true;
  for (const id of ['metric-summary', 'trend', 'daily-rows']) get(id).replaceChildren();
  message('performance-state', text);
}

function resetKeywords(text = '') {
  state.keywords = null;
  state.keywordPages.clear();
  get('export-keywords').disabled = true;
  get('more-keywords').hidden = true;
  get('keyword-data').hidden = true;
  get('keyword-rows').replaceChildren();
  message('keywords-state', text);
}

function selectFile(file) {
  state.fileScope.abort();
  state.fileScope = new AbortController();
  state.file = file;
  get('profile-name').textContent = file?.title || file?.name || 'اختر ملفًا تجاريًا';
  get('profile-id').textContent = file?.name ?? '';
  get('tabs').hidden = !file;
  get('profile-panels').hidden = !file;
  get('options-form').reset();
  get('context-control').hidden =
    file?.businessType !== 'CUSTOMER_LOCATION_ONLY' || file?.businessRegion !== 'SA';
  showAddress(false);
  for (const button of get('files-list').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.file === file?.name));
  }
  for (const id of fileTools) get(id).disabled = !file;
  for (const id of ['authority', 'merchant', 'checked']) get(id).textContent = '—';
  message('voice', '');
  message('history', '');
  message('option-results', '');
  resetPerformance('اختر الفترة واضغط «قراءة الأداء».');
  resetKeywords('اختر الشهر واضغط «قراءة الكلمات».');
  showPanel('status');
  if (file) readStatus();
}

// Each profile has one abort scope, so responses from a previous selection cannot paint the next one.
async function withFile(button, section, read) {
  if (!state.file || get(button).disabled) return;
  const { signal } = state.fileScope;
  const profile = state.file.name;
  get(button).disabled = true;
  try {
    await read(profile, signal);
  } catch (error) {
    if (!signal.aborted && error.name !== 'AbortError') message(section, error.message, true);
  } finally {
    if (!signal.aborted) get(button).disabled = false;
  }
}

function readStatus() {
  return withFile('read-status', 'voice', async (profile, signal) => {
    message('voice', 'جارٍ قراءة الحالة…');
    const result = await api('status', { location: profile }, { signal });
    if (signal.aborted) return;
    const voice = result.voice.data;
    if (voice) {
      const statuses = [
        [voice.hasVoiceOfMerchant === true, 'الملف جاهز للإدارة والنشر'],
        [voice.waitForVoiceOfMerchant, 'الملف قيد مراجعة الجودة'],
        [voice.verify, 'يحتاج الملف إلى إكمال التحقق'],
        [voice.resolveOwnershipConflict, 'يوجد تعارض في ملكية الملف'],
        [voice.complyWithGuidelines, 'تطلب Google مراجعة الالتزام بالإرشادات'],
      ];
      const permission = (value) => (typeof value === 'boolean' ? (value ? 'مكتسبة' : 'قيد الاستكمال') : '—');
      get('authority').textContent = permission(voice.hasBusinessAuthority);
      get('merchant').textContent = permission(voice.hasVoiceOfMerchant);
      message(
        'voice',
        statuses.find(([applies]) => applies)?.[1] ?? 'لم تُرجع Google إجراءً محددًا لهذه القراءة.',
      );
    } else {
      get('authority').textContent = '—';
      get('merchant').textContent = '—';
      message('voice', explain(result.voice), true);
    }
    get('checked').textContent = timeFormat.format(new Date(result.checkedAt));
    const history = result.history.data;
    if (!history) {
      message('history', explain(result.history), true);
      return;
    }
    const attempts = history.verifications ?? [];
    message('history', attempts.length ? '' : 'لم تُرجع Google سجل محاولات لهذا الملف.');
    if (!attempts.length) return;
    const list = element('ul', undefined, 'rows');
    for (const attempt of attempts) {
      const row = element('li');
      const method = methods[attempt.method] || attempt.method || 'طريقة غير محددة';
      const time = attempt.createTime ? ` · ${timeFormat.format(new Date(attempt.createTime))}` : '';
      row.append(
        element('strong', method),
        element('span', `${attemptStates[attempt.state] || attempt.state || '—'}${time}`, 'muted'),
      );
      list.append(row);
    }
    get('history').append(list);
    if (history.nextPageToken)
      get('history').append(element('p', 'تعرض اللوحة أحدث صفحة أرجعتها Google.', 'muted'));
  });
}

function readOptions() {
  return withFile('read-options', 'option-results', async (profile, signal) => {
    const language = get('option-language').value;
    const body = { languages: language === 'compare' ? ['ar', 'en'] : [language] };
    if (get('use-address').checked) {
      body.addressConfirmed = get('confirm-address').checked;
      body.verificationAddress = {
        regionCode: 'SA',
        administrativeArea: get('region').value.trim(),
        locality: get('city').value.trim(),
        postalCode: digits(get('postal').value.trim()),
        addressLines: get('street')
          .value.split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
      };
    }
    message('option-results', 'جارٍ فحص الطرق المتاحة…');
    const data = await api('options', { location: profile }, { signal, body });
    if (signal.aborted) return;
    message('option-results', '');
    for (const result of data.results) {
      const group = element('section', undefined, 'options-result');
      group.append(
        element('h4', result.languageCode === 'en' ? 'طلب باللغة الإنجليزية' : 'طلب باللغة العربية'),
      );
      if (result.error) group.append(element('p', explain(result), 'error'));
      else if (!result.options?.length)
        group.append(element('p', 'لم تُرجع Google طرقًا لهذه اللغة.', 'muted'));
      else {
        const list = element('ul', undefined, 'rows');
        for (const option of result.options) {
          const row = element('li');
          row.append(
            element(
              'strong',
              methods[option.verificationMethod] || option.verificationMethod || 'طريقة غير محددة',
            ),
          );
          const hint = option.emailData?.user
            ? `${option.emailData.user}@${option.emailData.domain ?? ''}`
            : option.phoneNumber || option.phoneData?.phoneNumber;
          if (hint) row.append(element('bdi', hint, 'muted'));
          if (option.announcement) row.append(element('span', option.announcement, 'muted'));
          list.append(row);
        }
        group.append(list);
      }
      get('option-results').append(group);
    }
  });
}

function metric(metrics, name) {
  if (name !== 'impressions') return metrics[name] ?? null;
  const parts = impressionKeys.map((key) => metrics[key]);
  return parts.every(Number.isSafeInteger) ? parts.reduce((total, value) => total + BigInt(value), 0n) : null;
}

function datesFor(report) {
  const observations = new Map(report.observations.map((day) => [day.date, day.metrics]));
  const dates = [];
  for (let date = Date.parse(report.rangeEnd); date >= Date.parse(report.rangeStart); date -= DAY) {
    const iso = new Date(date).toISOString().slice(0, 10);
    dates.push({ date: iso, metrics: observations.get(iso) ?? {} });
  }
  return dates;
}

function renderTrend() {
  if (!state.performance) return;
  const name = get('chart-metric').value;
  const dates = datesFor(state.performance).slice(0, 7).reverse();
  const max = Math.max(1, ...dates.map((day) => metric(day.metrics, name) ?? 0));
  get('trend').replaceChildren(
    ...dates.map((day) => {
      const row = element('li');
      const value = metric(day.metrics, name);
      const date = dayFormat.format(new Date(day.date));
      row.append(element('span', date));
      if (value === null) row.append(element('span'));
      else {
        const meter = element('meter');
        meter.min = 0;
        meter.max = max;
        meter.value = value;
        meter.setAttribute('aria-label', date);
        row.append(meter);
      }
      row.append(element('span', value === null ? '—' : number.format(value), 'count'));
      return row;
    }),
  );
}

function renderPerformance(report) {
  const dates = datesFor(report);
  message(
    'performance-state',
    `من ${dayFormat.format(new Date(report.rangeStart))} إلى ${dayFormat.format(new Date(report.rangeEnd))} · قراءات متاحة في ${number.format(report.observations.length)} من ${number.format(dates.length)} يومًا · ${timeFormat.format(new Date(report.syncedAt))}`,
  );
  get('performance-data').hidden = false;
  get('export-performance').disabled = !report.observations.length;
  get('metric-summary').replaceChildren(
    ...counters.map(([name, label]) => {
      const values = dates.map((day) => metric(day.metrics, name)).filter((value) => value !== null);
      const total = values.reduce((sum, value) => sum + BigInt(value), 0n);
      const card = element('div');
      card.append(
        element('span', label),
        element('strong', values.length ? number.format(total) : '—'),
        element('small', `أيام وردت لها قراءة ${number.format(values.length)}`),
      );
      return card;
    }),
  );
  get('daily-rows').replaceChildren(
    ...dates.map((day) => {
      const row = element('tr');
      const heading = element('th', dayFormat.format(new Date(day.date)));
      heading.scope = 'row';
      row.append(heading);
      for (const [name] of counters) {
        const value = metric(day.metrics, name);
        row.append(element('td', value === null ? '—' : number.format(value)));
      }
      return row;
    }),
  );
  renderTrend();
}

function readPerformance() {
  return withFile('read-performance', 'performance-state', async (profile, signal) => {
    const days = get('days');
    days.disabled = true;
    resetPerformance('جارٍ قراءة المؤشرات اليومية…');
    try {
      const report = await api('performance', { location: profile, days: days.value }, { signal });
      if (signal.aborted) return;
      state.performance = report;
      renderPerformance(report);
    } finally {
      if (!signal.aborted) days.disabled = false;
    }
  });
}

function populateMonths() {
  const now = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (type) => Number(now.find((item) => item.type === type).value);
  const year = part('year');
  const month = part('month');
  const day = part('day');
  const today = Date.UTC(year, month - 1, day);
  const first = new Date(today - 90 * DAY).toISOString().slice(0, 7);
  const latest = new Date(today - DAY);
  const select = get('month');
  for (let cursor = Date.UTC(latest.getUTCFullYear(), latest.getUTCMonth()); ; ) {
    const date = new Date(cursor);
    const iso = date.toISOString().slice(0, 10);
    if (iso.slice(0, 7) < first) break;
    select.add(new Option(monthFormat.format(date), iso));
    cursor = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1);
  }
  select.selectedIndex = day !== 1 && select.options.length > 1 ? 1 : 0;
}

function readKeywords(append = false) {
  const button = append ? 'more-keywords' : 'read-keywords';
  return withFile(button, 'keywords-state', async (profile, signal) => {
    const month = get('month');
    month.disabled = true;
    get('read-keywords').disabled = true;
    get('more-keywords').disabled = true;
    if (!append) resetKeywords();
    message('keywords-state', 'جارٍ قراءة كلمات البحث…');
    const cursor = append ? state.keywords.nextPageToken : null;
    try {
      const page = await api(
        'keywords',
        { location: profile, reportMonth: month.value, pageToken: cursor },
        { signal },
      );
      if (signal.aborted) return;
      const rows = new Map((state.keywords?.rows ?? []).map((row) => [row.term, row]));
      for (const row of page.rows) if (!rows.has(row.term)) rows.set(row.term, row);
      if (cursor) state.keywordPages.add(cursor);
      const repeated = state.keywordPages.has(page.nextPageToken);
      state.keywords = {
        ...page,
        rows: [...rows.values()],
        nextPageToken: repeated ? null : page.nextPageToken,
      };
      get('keyword-rows').replaceChildren(
        ...state.keywords.rows.map((row) => {
          const item = element('tr');
          item.append(
            element('td', row.term),
            element('td', row.below ? `أقل من ${number.format(row.below)}` : number.format(row.impressions)),
          );
          return item;
        }),
      );
      get('keyword-data').hidden = !rows.size;
      get('export-keywords').disabled = !rows.size;
      get('more-keywords').hidden = !state.keywords.nextPageToken;
      const summary = rows.size
        ? `${number.format(rows.size)} كلمة في الدفعات المقروءة`
        : 'لم تُرجع Google كلمات لهذا الشهر';
      message('keywords-state', repeated ? `${summary}. أعادت Google صفحة سبق عرضها.` : `${summary}.`);
    } finally {
      if (!signal.aborted) {
        month.disabled = false;
        get('read-keywords').disabled = false;
        get('more-keywords').disabled = false;
      }
    }
  });
}

function download(name, data) {
  const link = element('a');
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  link.href = url;
  link.download = `${name}-${data.location.split('/').at(-1)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function boot() {
  populateMonths();
  try {
    state.session = await api('session');
    if (!state.session.connected) {
      const cancelled = new URLSearchParams(location.search).get('auth') === 'cancelled';
      get('login').hidden = !state.session.configured;
      message(
        'session-state',
        state.session.configured
          ? cancelled
            ? 'تم إلغاء تسجيل الدخول. تقدر تعيد المحاولة.'
            : 'استخدم حساب Google المصرّح له بإدارة الملفات.'
          : 'لوحة المتابعة جاهزة. اتصال Google بانتظار إعدادات الخادم.',
      );
      return;
    }
    get('connection').hidden = true;
    get('workspace').hidden = false;
    get('logout').hidden = false;
    get('connected-account').textContent = state.session.email;
    get('connected-account').dir = 'auto';
    setTimeout(
      () => resetSession('انتهت جلسة Google. سجّل الدخول لمتابعة القراءة.'),
      Math.max(0, Date.parse(state.session.expiresAt) - Date.now()),
    );
    await readAccounts();
  } catch (error) {
    if (error.name !== 'AbortError') message('session-state', error.message, true);
  }
}

get('account').addEventListener('change', () => readFiles());
get('search').addEventListener('input', renderFiles);
get('more-files').addEventListener('click', () => readFiles(true));
get('more-accounts').addEventListener('click', readAccounts);
get('files-list').addEventListener('click', (event) => {
  const id = event.target.closest('button')?.dataset.file;
  if (state.files.has(id) && id !== state.file?.name) selectFile(state.files.get(id));
});
get('tabs').addEventListener('click', (event) => {
  const panel = event.target.closest('button')?.dataset.panel;
  if (panels.includes(panel)) showPanel(panel);
});
get('read-status').addEventListener('click', readStatus);
get('options-form').addEventListener('submit', (event) => {
  event.preventDefault();
  readOptions();
});
get('use-address').addEventListener('change', (event) => showAddress(event.target.checked));
get('days').addEventListener('change', () => resetPerformance('اضغط «قراءة الأداء» لتحديث الفترة.'));
get('read-performance').addEventListener('click', readPerformance);
get('chart-metric').addEventListener('change', renderTrend);
get('export-performance').addEventListener('click', () => download('google-performance', state.performance));
get('month').addEventListener('change', () => resetKeywords('اضغط «قراءة الكلمات» لتحديث الشهر.'));
get('read-keywords').addEventListener('click', () => readKeywords());
get('more-keywords').addEventListener('click', () => readKeywords(true));
get('export-keywords').addEventListener('click', () => {
  const { nextPageToken, ...report } = state.keywords;
  download('google-keywords', { ...report, hasMore: !!nextPageToken });
});
get('logout').addEventListener('click', async () => {
  get('logout').disabled = true;
  try {
    await api('logout', {}, { body: {} });
    location.reload();
  } catch (error) {
    if (error.name !== 'AbortError') {
      get('logout').disabled = false;
      get('logout').textContent = 'أعد محاولة تسجيل الخروج';
    }
  }
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
boot();

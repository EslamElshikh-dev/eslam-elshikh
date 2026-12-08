const get = (id) => document.getElementById(id);
const number = new Intl.NumberFormat('ar-SA');
const signedNumber = new Intl.NumberFormat('ar-SA', { signDisplay: 'exceptZero' });
const axisNumber = new Intl.NumberFormat('ar-SA', { notation: 'compact', maximumFractionDigits: 1 });
const dayFormat = new Intl.DateTimeFormat('ar-SA', {
  calendar: 'gregory',
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
});
const dateFormat = new Intl.DateTimeFormat('ar-SA', {
  calendar: 'gregory',
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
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
const navLinks = [...get('workspace-nav').querySelectorAll('[data-view]')];
const pages = [...document.querySelectorAll('[data-page]')];
const sections = new Map(
  navLinks.map((link) => [
    link.dataset.view,
    {
      path: new URL(link.href).pathname,
      label: link.querySelector('.nav-label').textContent,
    },
  ]),
);
const initialSection = document.body.dataset.initialView;
const routeForLocation = () =>
  [...sections].find(([, entry]) => entry.path === location.pathname)?.[0] ?? initialSection;
const fileTools = [
  'read-status',
  'read-options',
  'read-overview',
  'read-performance',
  'read-comparison',
  'read-keywords',
  'days',
  'month',
];
const names = new Intl.Collator('ar-SA', { sensitivity: 'base', numeric: true });
const directoryStates = new Map([
  ['suspended', ['معلّق', 'issue']],
  ['disabled', ['معطّل', 'issue']],
  ['ownership_conflict', ['تعارض ملكية', 'issue']],
  ['guideline_review', ['مراجعة الإرشادات', 'attention']],
  ['verify', ['يحتاج التحقّق', 'attention']],
  ['verification_started', ['استكمال التحقّق', 'attention']],
  ['review', ['قيد مراجعة Google', 'attention']],
  ['active', ['إدارة الملف متاحة', 'ok']],
  ['closed_temporary', ['مغلق مؤقتًا', 'attention']],
  ['closed_permanent', ['مغلق نهائيًا', 'neutral']],
  ['unknown', ['حالة غير محددة', 'neutral']],
  ['loading', ['بانتظار القراءة', 'neutral']],
]);
const uncategorized = { id: 'uncategorized', label: 'فئة غير محددة' };
const counters = [
  ['CALL_CLICKS', 'ضغطات الاتصال', 'ضغطات زر الاتصال في الملف التجاري.'],
  ['MESSAGING_CLICKS', 'ضغطات المراسلة', 'ضغطات أزرار المحادثة المفعّلة مثل واتساب أو الرسائل النصية.'],
  ['BUSINESS_DIRECTION_REQUESTS', 'طلبات الاتجاهات', 'طلبات الحصول على الاتجاهات إلى النشاط.'],
  ['WEBSITE_CLICKS', 'ضغطات الموقع', 'ضغطات رابط الموقع الإلكتروني في الملف التجاري.'],
  ['impressions', 'مرات الظهور', 'مجموع الظهور في بحث Google والخرائط على الجوال والكمبيوتر.'],
  ['BUSINESS_BOOKINGS', 'الحجوزات عبر Google', 'الحجوزات التي تمت باستخدام خدمة الحجز مع Google.'],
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
  view: routeForLocation(),
  afterSelection: 'overview',
  accountPage: null,
  filePage: null,
  files: new Map(),
  file: null,
  filesRequest: null,
  directoryRequest: null,
  mediaBlocked: false,
  fileScope: new AbortController(),
  overviewRequested: false,
  performanceRequested: false,
  keywordsRequested: false,
  performance: null,
  trendDate: null,
  trendBounds: null,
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

function renderRoute() {
  const entry = sections.get(state.view);
  const page = pages.find((item) => item.dataset.page === state.view);
  const requiresFile = page.hasAttribute('data-needs-profile');
  const needsSelection = requiresFile && !state.file;
  for (const item of pages) item.hidden = item !== page || needsSelection;
  get('profile-required').hidden = !needsSelection;
  if (needsSelection) message('profile-required-copy', `اختر الملف لعرض ${entry.label}.`);
  for (const link of navLinks) {
    if (link.dataset.view === state.view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  message('current-section', entry.label);
  message('view-heading', entry.label);
  get('view-icon').className = `icon icon-${state.view}`;
  const context = get('page-context');
  context.textContent = requiresFile ? state.file?.title || state.file?.name || '' : '';
  context.hidden = !context.textContent;
  document.title = `${entry.label} | مرصد إسلام الشيخ`;
  const login = new URL(document.body.dataset.api, location.origin);
  login.searchParams.set('action', 'login');
  login.searchParams.set('section', state.view);
  get('login').href = login.href;
  if (state.file && state.view === 'overview' && !state.overviewRequested) readOverview();
  if (state.file && state.view === 'performance') {
    if (!state.performanceRequested) readPerformance();
    else if (state.performance) requestAnimationFrame(renderTrend);
  }
  if (state.file && state.view === 'keywords' && !state.keywordsRequested) readKeywords();
  if (state.view === 'profiles') readDirectoryDetails();
}

function navigateTo(view) {
  if (!sections.has(view)) return;
  const { path } = sections.get(view);
  if (location.pathname !== path) history.pushState(null, '', path);
  state.view = view;
  renderRoute();
  window.scrollTo(0, 0);
  get('view-heading').focus({ preventScroll: true });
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
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) for (const item of value) url.searchParams.append(key, item);
    else if (value) url.searchParams.set(key, value);
  }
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
  resetDirectory();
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

function badgeLetter(name) {
  return name?.match(/[\p{L}\p{N}]/u)?.[0] ?? 'م';
}

function profileCount(total) {
  if (total === 1) return 'ملف واحد';
  if (total === 2) return 'ملفان';
  return `${number.format(total)} ${total > 2 && total < 11 ? 'ملفات' : 'ملفًا'}`;
}

function directoryStatus(file) {
  const status = file.directoryDetails?.status;
  if (status === 'suspended' || status === 'disabled') return status;
  if (file.openStatus === 'CLOSED_TEMPORARILY') return 'closed_temporary';
  if (file.openStatus === 'CLOSED_PERMANENTLY') return 'closed_permanent';
  if (directoryStates.has(status)) return status;
  return status ? 'unknown' : 'loading';
}

function fileMark(file) {
  const mark = file.directoryDetails.mark;
  const words = file.title?.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)?.slice(0, 2) ?? [];
  const label = mark?.label || words.map(badgeLetter).join(' ') || 'م';
  const badge = element('span', undefined, 'directory-mark');
  badge.dataset.kind = mark?.kind || 'general';
  badge.dataset.tone = mark?.tone || 'blue';
  const name = element('span', label, 'directory-mark-name');
  name.dir = 'auto';
  badge.append(element('span', undefined, 'directory-mark-icon'), name);
  return badge;
}

function paintFileAvatar(symbol, file) {
  const title = file.title || file.name;
  const details = file.directoryDetails;
  const placeholder = details ? fileMark(file) : element('span', badgeLetter(title));
  symbol.classList.remove('has-logo');
  symbol.replaceChildren(placeholder);
  symbol.title = details ? 'شارة تعريفية مخصّصة في مرصد' : title;
  if (details) symbol.dataset.logoSource = 'marsad';
  else delete symbol.dataset.logoSource;
  const logo = details?.logoUrl;
  if (!logo) return;
  const image = element('img', undefined, 'file-logo');
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.addEventListener('load', () => {
    if (!symbol.contains(image)) return;
    if (file.directoryDetails !== details || details.logoUrl !== logo) {
      paintFileAvatar(symbol, file);
      return;
    }
    placeholder.remove();
    symbol.classList.add('has-logo');
    symbol.dataset.logoSource = details.logoSource || 'google';
    symbol.title = details.logoSource === 'website'
      ? 'شعار من الصفحة الرسمية للنشاط'
      : 'صورة الملف التجاري من Google';
  }, { once: true });
  image.addEventListener('error', () => {
    if (!symbol.contains(image)) return;
    if (file.directoryDetails === details && details.logoUrl === logo) {
      details.logoUrl = details.fallbackLogoUrl ?? null;
      details.logoSource = details.logoUrl ? 'website' : 'marsad';
      delete details.fallbackLogoUrl;
    }
    paintFileAvatar(symbol, file);
  }, { once: true });
  symbol.append(image);
  image.src = logo;
}

function directoryTag(status) {
  const [label, tone] = directoryStates.get(status);
  const tag = element('span', label, 'status-pill directory-tag');
  tag.dataset.tone = tone;
  return tag;
}

function fileRow(file, groupBy) {
  const row = element('li');
  const name = file.title || file.name;
  const button = element('button', undefined, 'file-row');
  button.type = 'button';
  button.dataset.file = file.name;
  button.setAttribute('aria-pressed', String(state.file?.name === file.name));
  const symbol = element('span', undefined, 'file-symbol');
  symbol.setAttribute('aria-hidden', 'true');
  paintFileAvatar(symbol, file);
  const copy = element('span', undefined, 'file-copy');
  const title = element('strong', name);
  title.dir = 'auto';
  copy.append(title);
  const tags = element('span', undefined, 'file-tags');
  if (groupBy !== 'category') tags.append(element('span', (file.category || uncategorized).label, 'file-category-label'));
  if (groupBy !== 'status') tags.append(directoryTag(directoryStatus(file)));
  if (tags.childElementCount) copy.append(tags);
  if (file.locality || file.phone) {
    const label = element('small', file.locality || '');
    if (file.locality && file.phone) label.append(' · ');
    if (file.phone) {
      const phone = element('bdi', file.phone);
      phone.dir = 'ltr';
      label.append(phone);
    }
    copy.append(label);
  }
  const arrow = element('span', undefined, 'icon icon-arrow');
  arrow.setAttribute('aria-hidden', 'true');
  button.append(symbol, copy, arrow);
  row.append(button);
  return row;
}

function fileList(files, groupBy) {
  const list = element('ul', undefined, 'file-list');
  for (const file of files) list.append(fileRow(file, groupBy));
  return list;
}

function groupedFiles(files, groupBy) {
  const buckets = new Map();
  for (const file of files) {
    const status = directoryStatus(file);
    const category = file.category || uncategorized;
    const id = groupBy === 'status' ? status : category.id;
    if (!buckets.has(id)) {
      const label = groupBy === 'status' ? directoryStates.get(status)[0] : category.label;
      buckets.set(id, { label, files: [] });
    }
    buckets.get(id).files.push(file);
  }
  const order = groupBy === 'status'
    ? [...directoryStates.keys()].filter((id) => buckets.has(id))
    : [...buckets.keys()].sort((a, b) => names.compare(buckets.get(a).label, buckets.get(b).label));
  return order.map((id) => {
    const { label, files } = buckets.get(id);
    const group = element('section', undefined, 'file-group');
    if (files.length >= 3) group.dataset.wide = '';
    const header = element('header', undefined, 'file-group-heading');
    if (groupBy === 'status') {
      const tag = directoryTag(id);
      tag.setAttribute('aria-hidden', 'true');
      header.append(tag);
    }
    const heading = element('h2', label);
    heading.dir = 'auto';
    if (groupBy === 'status') heading.classList.add('sr-only');
    header.append(heading, element('span', profileCount(files.length), 'file-group-count'));
    group.append(header, fileList(files, groupBy));
    return group;
  });
}

function renderFiles() {
  const term = searchKey(get('search').value.trim());
  const phoneKey = (value) => value.replace(/\D/g, '').replace(/^(00966|966|0)/, '');
  const phoneTerm = /^[+\d\s()-]+$/.test(term) ? phoneKey(term) : '';
  const status = get('file-status').value;
  const category = get('file-category').value;
  const groupBy = get('file-group').value;
  const files = [...state.files.values()]
    .filter((file) => {
      const kind = file.category || uncategorized;
      if ((status && directoryStatus(file) !== status) || (category && kind.id !== category)) return false;
      const haystack = searchKey([file.title, file.phone, file.locality, file.name, kind.label].join(' '));
      return haystack.includes(term) || (phoneTerm && phoneKey(digits(file.phone ?? '')).includes(phoneTerm));
    })
    .sort((first, second) => names.compare(first.title || first.name, second.title || second.name));
  const results = get('files-list');
  const focused = results.contains(document.activeElement) && document.activeElement?.dataset.file;
  results.dataset.grouped = String(groupBy !== 'name');
  results.replaceChildren(...(groupBy === 'name' ? [fileList(files, groupBy)] : groupedFiles(files, groupBy)));
  if (focused) {
    const button = [...results.querySelectorAll('[data-file]')].find((item) => item.dataset.file === focused);
    (button || get('file-status')).focus({ preventScroll: true });
  }
  const filtered = !!(term || status || category);
  get('clear-file-filters').disabled = !filtered;
  const more = state.filePage ? ' · تتوفر ملفات إضافية' : '';
  const result = filtered
    ? files.length
      ? `${profileCount(files.length)} من ${number.format(state.files.size)} ملفًا محمّلًا`
      : 'لا توجد ملفات تطابق الفلاتر الحالية'
    : files.length ? profileCount(files.length) : 'لم تُرجع Google ملفات لهذا الحساب';
  if (get('files-state').textContent !== result + more) message('files-state', result + more);
}

function updateDirectoryFilters() {
  const select = get('file-category');
  const previous = select.value;
  const categories = new Map();
  for (const file of state.files.values()) {
    const category = file.category || uncategorized;
    categories.set(category.id, category.label);
  }
  const options = [...categories.entries()].sort((a, b) => names.compare(a[1], b[1]));
  select.replaceChildren(new Option('كل الفئات', ''), ...options.map(([id, label]) => new Option(label, id)));
  if (categories.has(previous)) select.value = previous;
  for (const id of ['search', 'file-status', 'file-category', 'file-group']) get(id).disabled = !state.files.size;
  get('refresh-directory').disabled = !state.files.size || !!state.directoryRequest;
}

function resetDirectory() {
  state.directoryRequest?.abort();
  state.directoryRequest = null;
  state.mediaBlocked = false;
  state.files.clear();
  state.filePage = null;
  for (const id of ['search', 'file-status', 'file-category']) get(id).value = '';
  get('clear-file-filters').disabled = true;
  message('files-details-state', '');
  get('files-list').replaceChildren();
  updateDirectoryFilters();
}

async function readDirectoryDetails(refresh = false) {
  const account = get('account').value;
  if (!account || !state.files.size || state.directoryRequest) return;
  if (refresh) {
    state.mediaBlocked = false;
    for (const file of state.files.values()) delete file.directoryDetails;
    renderFiles();
  }
  const needsReading = (file) => !file.directoryDetails;
  let pending = [...state.files.values()].filter(needsReading);
  if (!pending.length) return;
  const request = new AbortController();
  state.directoryRequest = request;
  get('refresh-directory').disabled = true;
  message('files-details-state', 'جارٍ قراءة الحالات وصور الملفات من Google…');
  let errorText = '';
  try {
    while (pending.length) {
      const batch = pending.slice(0, 6);
      const data = await api(
        'directory-details',
        { account, location: batch.map((file) => file.name), logos: state.mediaBlocked ? '0' : '1' },
        { signal: request.signal },
      );
      if (request.signal.aborted) return;
      const details = new Map(data.cards.map((card) => [card.name, card]));
      for (const file of batch) {
        file.directoryDetails = details.get(file.name) || { status: 'unavailable', logoState: 'unavailable' };
        if (file === state.file) {
          paintFileAvatar(get('profile-initial'), file);
          paintFileAvatar(get('overview-initial'), file);
        }
      }
      state.mediaBlocked ||= data.mediaBlocked;
      renderFiles();
      pending = [...state.files.values()].filter(needsReading);
    }
  } catch (error) {
    if (request.signal.aborted || error.name === 'AbortError') return;
    for (const file of pending) file.directoryDetails = { status: 'unavailable', logoState: 'unavailable' };
    errorText = error.message;
    renderFiles();
  } finally {
    if (state.directoryRequest === request) {
      state.directoryRequest = null;
      get('refresh-directory').disabled = !state.files.size;
      const unavailable = [...state.files.values()].filter((file) => file.directoryDetails?.logoState === 'unavailable').length;
      const note = state.mediaBlocked
        ? 'تعذّرت قراءة صور الملفات من Google لهذا الحساب.'
        : unavailable ? `تعذّرت قراءة صور Google في ${profileCount(unavailable)}.` : '';
      message('files-details-state', errorText || note, !!(errorText || note));
    }
  }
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
      const note =
        accountSelect.options.length > 1
          ? 'اختر حساب الملفات من صفحة الملفات التجارية.'
          : 'لم تُرجع Google حسابات لهذا الدخول.';
      message('files-state', note);
      if (!state.files.size) message('directory-overview', note);
    }
  } catch (error) {
    if (error.name !== 'AbortError') {
      message('files-state', error.message, true);
      if (!state.files.size) message('directory-overview', error.message);
    }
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
    resetDirectory();
    get('more-files').hidden = true;
    selectFile(null);
  }
  if (!account) {
    message('files-state', 'اختر حسابًا من القائمة.');
    message('directory-overview', 'اختر حساب الملفات من صفحة الملفات التجارية.');
    return;
  }
  get('more-files').disabled = true;
  message('files-state', 'جارٍ قراءة الملفات من Google…');
  try {
    const data = await api('locations', { account, pageToken: state.filePage }, { signal: request.signal });
    if (request.signal.aborted) return;
    for (const file of data.locations) {
      const existing = state.files.get(file.name);
      if (existing) Object.assign(existing, file);
      else state.files.set(file.name, file);
    }
    state.filePage = data.nextPageToken !== state.filePage ? data.nextPageToken : null;
    get('more-files').hidden = !state.filePage;
    updateDirectoryFilters();
    renderFiles();
    if (state.view === 'profiles') readDirectoryDetails();
    message(
      'directory-overview',
      state.files.size
        ? `${profileCount(state.files.size)} ${state.filePage ? 'محمّلًا من هذا الحساب' : 'في هذا الحساب'}`
        : 'لم تُرجع Google ملفات لهذا الحساب.',
    );
  } catch (error) {
    if (!request.signal.aborted && error.name !== 'AbortError') message('files-state', error.message, true);
  } finally {
    if (!request.signal.aborted) get('more-files').disabled = false;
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
  state.trendDate = null;
  state.trendBounds = null;
  get('performance-download').open = false;
  get('performance-download').hidden = true;
  get('performance-data').hidden = true;
  get('performance-comparison').hidden = true;
  get('comparison-table').hidden = true;
  for (const id of ['metric-summary', 'daily-rows', 'coverage-rows', 'comparison-rows', 'trend-readings'])
    get(id).replaceChildren();
  get('trend-day').removeAttribute('aria-valuetext');
  message('comparison-state', '');
  const canvas = get('trend');
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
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
  const name = file?.title || file?.name || '';
  message('active-profile', name || 'اختيار ملف تجاري');
  const token = get('profile-initial');
  if (file) {
    paintFileAvatar(token, file);
    paintFileAvatar(get('overview-initial'), file);
  } else {
    token.replaceChildren(element('span', undefined, 'icon icon-profiles'));
    token.classList.remove('has-logo');
    delete token.dataset.logoSource;
    token.removeAttribute('title');
    const banner = get('overview-initial');
    banner.classList.remove('has-logo');
    delete banner.dataset.logoSource;
    banner.removeAttribute('title');
    message('overview-initial', '');
  }
  message('overview-name', name);
  message('overview-location', file?.locality || '');
  get('overview-location').hidden = !file?.locality;
  get('overview-start').hidden = !!file;
  get('overview-profile').hidden = !file;
  get('overview-metrics').hidden = true;
  get('overview-metrics').replaceChildren();
  message('overview-performance-state', '');
  message('overview-checked', '');
  state.overviewRequested = false;
  state.performanceRequested = false;
  state.keywordsRequested = false;
  get('options-form').reset();
  get('context-control').hidden =
    file?.businessType !== 'CUSTOMER_LOCATION_ONLY' || file?.businessRegion !== 'SA';
  showAddress(false);
  for (const button of get('files-list').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.file === file?.name));
  }
  for (const id of fileTools) get(id).disabled = !file;
  for (const id of ['authority', 'merchant', 'checked']) get(id).textContent = '—';
  showStatus('بانتظار القراءة');
  message('history', '');
  message('option-results', '');
  resetPerformance('اختر الفترة واضغط «قراءة الأداء».');
  resetKeywords('اختر الشهر واضغط «قراءة الكلمات».');
  renderRoute();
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
    if (!signal.aborted && error.name !== 'AbortError') {
      if (section === 'voice') showStatus(error.message, 'issue');
      else message(section, error.message, true);
    }
  } finally {
    if (!signal.aborted) get(button).disabled = false;
  }
}

function showStatus(text, tone = '') {
  for (const id of ['voice', 'overview-voice']) {
    message(id, text, tone === 'issue');
    get(id).dataset.tone = tone;
  }
}

function readStatus() {
  return withFile('read-status', 'voice', async (profile, signal) => {
    showStatus('جارٍ قراءة الحالة…');
    const result = await api('status', { location: profile }, { signal });
    if (signal.aborted) return;
    const voice = result.voice.data;
    if (voice) {
      const restriction = voice.complyWithGuidelines?.recommendationReason;
      const statuses = [
        [restriction === 'BUSINESS_LOCATION_SUSPENDED', 'الملف معلّق لدى Google', 'issue'],
        [restriction === 'BUSINESS_LOCATION_DISABLED', 'الملف معطّل لدى Google', 'issue'],
        [voice.hasVoiceOfMerchant === true, 'صلاحية إدارة الملف مكتسبة لدى Google', 'ok'],
        [voice.waitForVoiceOfMerchant, 'الملف قيد مراجعة الجودة', 'attention'],
        [voice.verify?.hasPendingVerification, 'بدأ التحقق ويحتاج إلى الاستكمال', 'attention'],
        [voice.verify, 'يحتاج الملف إلى إكمال التحقق', 'attention'],
        [voice.resolveOwnershipConflict, 'يوجد تعارض في ملكية الملف', 'issue'],
        [voice.complyWithGuidelines, 'تطلب Google مراجعة الالتزام بالإرشادات', 'issue'],
      ];
      const permission = (value) => (typeof value === 'boolean' ? (value ? 'مكتسبة' : 'غير مكتسبة') : '—');
      get('authority').textContent = permission(voice.hasBusinessAuthority);
      get('merchant').textContent = permission(voice.hasVoiceOfMerchant);
      const [, copy, tone] = statuses.find(([applies]) => applies) ?? [];
      showStatus(copy ?? 'لم تُرجع Google إجراءً محددًا لهذه القراءة.', tone);
    } else {
      get('authority').textContent = '—';
      get('merchant').textContent = '—';
      showStatus(explain(result.voice), 'issue');
    }
    const checked = timeFormat.format(new Date(result.checkedAt));
    message('checked', checked);
    message('overview-checked', `آخر قراءة في ${checked}`);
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
      get('history').append(element('p', 'تعرض اللوحة الصفحة الأولى من سجل Google.', 'muted'));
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

const dateRange = (report) =>
  `${dateFormat.format(new Date(report.rangeStart))} – ${dateFormat.format(new Date(report.rangeEnd))}`;
const readingDays = (available, expected) =>
  `${number.format(available)} من ${number.format(expected)} ${expected === 7 ? 'أيام' : 'يومًا'}`;
const totalText = (total) => (total === null ? '—' : number.format(BigInt(total)));

function metricCards(coverage, definitions, interactive = false) {
  return definitions.map(([name, label]) => {
    const { availableDays, total } = coverage.metrics[name];
    const card = element(interactive ? 'button' : 'div', undefined, 'metric-card');
    card.dataset.metric = name;
    if (interactive) {
      card.type = 'button';
      card.setAttribute('aria-controls', 'performance-chart');
    }
    const progress = element('progress', undefined, 'metric-progress');
    progress.max = coverage.expectedDays;
    progress.value = availableDays;
    progress.setAttribute('aria-hidden', 'true');
    card.append(
      element('span', label, 'metric-label'),
      element('strong', totalText(total), 'metric-value'),
      progress,
      element('small', `قراءات في ${readingDays(availableDays, coverage.expectedDays)}`, 'metric-coverage'),
    );
    return card;
  });
}

function readOverview() {
  return withFile('read-overview', 'overview-performance-state', async (profile, signal) => {
    state.overviewRequested = true;
    message('overview-performance-state', 'جارٍ قراءة المؤشرات اليومية…');
    const report = await api('performance', { location: profile, days: 7 }, { signal });
    if (signal.aborted) return;
    get('overview-metrics').replaceChildren(...metricCards(report.coverage, counters.slice(0, 3)));
    get('overview-metrics').hidden = false;
    message(
      'overview-performance-state',
      dateRange(report),
    );
  });
}

function renderTrendDay(traces, index) {
  const labels = [];
  const rows = traces.map(({ days, values, title }, trace) => {
    const date = dateFormat.format(new Date(days[index].date));
    const value = values[index];
    const reading = value === null ? '—' : number.format(value);
    const row = element('div', undefined, trace ? 'trend-reading previous' : 'trend-reading');
    const heading = element('dt');
    heading.append(element('span', title, 'trend-period-name'), element('span', date, 'trend-reading-date'));
    row.append(heading, element('dd', reading));
    labels.push(`${title} ${date}، ${value === null ? 'بلا قراءة' : reading}`);
    return row;
  });
  get('trend-readings').replaceChildren(...rows);
  const slider = get('trend-day');
  slider.max = String(traces[0].days.length - 1);
  slider.value = String(index);
  slider.setAttribute('aria-valuetext', labels.join(' · '));
  const current = traces[0].values;
  const peak = current.reduce((best, value, day) => (value > 0 && (best < 0 || value > current[best]) ? day : best), -1);
  get('trend-peak').hidden = peak < 0;
  get('trend-peak').dataset.index = String(peak);
}

function drawTrace(context, values, x, y, bottom, ink, fill) {
  const segments = [];
  let segment = [];
  for (const [index, value] of values.entries()) {
    if (value === null) {
      if (segment.length) segments.push(segment);
      segment = [];
    } else segment.push([x(index), y(Number(value))]);
  }
  if (segment.length) segments.push(segment);

  context.save();
  context.lineWidth = fill ? 2.5 : 2;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.strokeStyle = ink;
  if (!fill) context.setLineDash([6, 5]);
  for (const points of segments) {
    if (points.length > 1) {
      const line = new Path2D();
      line.moveTo(...points[0]);
      for (const point of points.slice(1)) line.lineTo(...point);
      if (fill) {
        const area = new Path2D(line);
        area.lineTo(points.at(-1)[0], bottom);
        area.lineTo(points[0][0], bottom);
        area.closePath();
        context.save();
        context.globalAlpha = 0.15;
        context.fillStyle = fill;
        context.fill(area);
        context.restore();
      }
      context.stroke(line);
    }
    if (points.length === 1 || (fill && values.length <= 30)) {
      context.fillStyle = ink;
      for (const [px, py] of points) {
        context.beginPath();
        context.arc(px, py, 2.6, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
  context.restore();
}

function renderTrend() {
  if (!state.performance || state.view !== 'performance') return;
  const canvas = get('trend');
  const metricName = get('chart-metric').value;
  const { comparison } = state.performance;
  const reports = [{ report: state.performance, title: 'الحالية' }];
  if (comparison?.observations) reports.push({ report: comparison, title: 'السابقة' });
  const traces = reports.map(({ report, title }) => {
    const days = datesFor(report).reverse();
    return { days, values: days.map((day) => metric(day.metrics, metricName)), title };
  });
  const [current, previous] = traces;
  const index = Math.max(0, current.days.findIndex((day) => day.date === state.trendDate));
  const values = traces.flatMap((trace) => trace.values);
  const visible = values.some((value) => value !== null);
  canvas.hidden = !visible;
  get('chart-note').hidden = visible;
  get('trend-day').hidden = !visible;
  get('trend-previous-key').hidden = !previous;
  get('trend-alignment').hidden = !previous;
  state.trendBounds = null;
  for (const card of get('metric-summary').children)
    card.setAttribute('aria-pressed', String(card.dataset.metric === metricName));
  renderTrendDay(traces, index);
  if (!visible) return;
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  if (!context) return;
  context.scale(scale, scale);
  const css = getComputedStyle(canvas);
  const color = (variable) => css.getPropertyValue(variable).trim();
  context.font = "11px 'Marsad Arabic', system-ui, sans-serif";
  context.textBaseline = 'middle';
  context.textAlign = 'right';

  const maximum = Math.max(4, Math.ceil(Math.max(...values.map((value) => Number(value ?? 0))) / 4) * 4);
  const axisText = (value) => (value >= 10_000 ? axisNumber.format(value) : number.format(value));
  const left = Math.max(28, context.measureText(axisText(maximum)).width + 10);
  const right = width - 12;
  const top = 12;
  const bottom = height - 27;
  const last = current.days.length - 1;
  state.trendBounds = { left, right, last };
  const x = (index) => left + (index / Math.max(1, last)) * (right - left);
  const y = (value) => bottom - (value / maximum) * (bottom - top);

  context.strokeStyle = color('--plot-grid');
  context.fillStyle = color('--muted');
  for (let tick = 0; tick <= 4; tick += 1) {
    const value = (maximum * tick) / 4;
    const lineY = y(value);
    context.beginPath();
    context.moveTo(left, lineY);
    context.lineTo(right, lineY);
    context.stroke();
    context.fillText(axisText(value), left - 7, lineY);
  }

  context.textAlign = 'center';
  const tickCount = Math.min(current.days.length, width < 460 ? 4 : 7);
  for (let tick = 0; tick < tickCount; tick += 1) {
    const index = Math.round((tick * last) / Math.max(1, tickCount - 1));
    const label = dayFormat.format(new Date(current.days[index].date));
    const inset = context.measureText(label).width / 2;
    const labelX = Math.min(width - inset, Math.max(inset, x(index)));
    context.fillText(label, labelX, height - 9);
  }

  drawTrace(context, current.values, x, y, bottom, color('--plot-line'), color('--plot-fill'));
  if (previous) drawTrace(context, previous.values, x, y, bottom, color('--plot-previous'));

  const selectedX = x(index);
  context.strokeStyle = color('--muted');
  context.beginPath();
  context.moveTo(selectedX, top);
  context.lineTo(selectedX, bottom);
  context.stroke();
  for (const [trace, key] of [[current, '--plot-line'], [previous, '--plot-previous']]) {
    const value = trace?.values[index];
    if (value == null) continue;
    context.beginPath();
    context.arc(selectedX, y(Number(value)), trace === previous ? 5.5 : 4, 0, Math.PI * 2);
    context.strokeStyle = color(key);
    context.lineWidth = 1.8;
    if (trace === current) {
      context.fillStyle = color('--card');
      context.fill();
    }
    context.stroke();
  }
}

function selectTrendDay(index) {
  if (!state.performance) return;
  const last = state.performance.coverage.expectedDays - 1;
  const day = Math.min(last, Math.max(0, index));
  state.trendDate = new Date(Date.parse(state.performance.rangeStart) + day * DAY).toISOString().slice(0, 10);
  renderTrend();
}

function renderCoverage(coverage) {
  get('coverage-rows').replaceChildren(
    ...counters.map(([name, label, definition]) => {
      const row = element('tr');
      const heading = element('th', label);
      heading.scope = 'row';
      const { availableDays, latestDay } = coverage.metrics[name];
      row.append(
        heading,
        element('td', readingDays(availableDays, coverage.expectedDays)),
        element('td', latestDay ? dayFormat.format(new Date(latestDay)) : '—'),
        element('td', definition),
      );
      return row;
    }),
  );
}

function changeCell(change) {
  const cell = element('td');
  if (change.delta === null) {
    cell.textContent = 'بيانات غير مكتملة';
    return cell;
  }
  const delta = BigInt(change.delta);
  const signed = signedNumber.formatToParts(delta)
    .filter(({ type }) => type !== 'literal')
    .map(({ value }) => value)
    .join('');
  const amount = element('bdi', signed);
  amount.dir = 'ltr';
  cell.append(amount);
  if (change.percentage === null) {
    cell.append(element('small', 'إجمالي الفترة السابقة صفر', 'comparison-caption'));
  } else {
    const [whole, fraction] = change.percentage.replace(/^-/, '').split('.');
    const sign = change.percentage.startsWith('-') ? '−' : change.percentage === '0.0' ? '' : '+';
    const percent = `${sign}${number.format(BigInt(whole))}٫${number.format(Number(fraction))}٪`;
    const caption = element('small', undefined, 'comparison-caption');
    const rate = element('bdi', percent);
    rate.dir = 'ltr';
    caption.append(rate);
    cell.append(caption);
  }
  return cell;
}

function renderComparison(report) {
  const previous = report.comparison;
  if (!previous) return;
  get('performance-comparison').hidden = false;
  if (previous.error) {
    message('comparison-state', `الفترة السابقة (${dateRange(previous)}). ${explain(previous)}`, true);
    return;
  }
  message('comparison-state', `الحالية ${dateRange(report)}. السابقة ${dateRange(previous)}. يُحسب التغيّر عند اكتمال المؤشر في الفترتين.`);
  get('comparison-rows').replaceChildren(
    ...counters.map(([name, label]) => {
      const row = element('tr');
      row.dataset.metric = name;
      const heading = element('th', label);
      heading.scope = 'row';
      row.append(heading);
      for (const coverage of [report.coverage, previous.coverage]) {
        const { total, availableDays } = coverage.metrics[name];
        const cell = element('td', totalText(total));
        cell.append(element('small', readingDays(availableDays, coverage.expectedDays), 'comparison-caption'));
        row.append(cell);
      }
      row.append(changeCell(previous.changes[name]));
      return row;
    }),
  );
  get('comparison-table').hidden = false;
}

function renderPerformance(report, selectedDate) {
  const dates = datesFor(report);
  const { coverage } = report;
  state.trendDate = dates.some((day) => day.date === selectedDate) ? selectedDate : report.rangeEnd;
  const latest = coverage.latestDay ? ` · أحدث يوم في الرد ${dayFormat.format(new Date(coverage.latestDay))}` : '';
  message(
    'performance-state',
    `${dateRange(report)} · قراءات في ${readingDays(coverage.reportedDays, coverage.expectedDays)}${latest} · آخر سحب ${timeFormat.format(new Date(report.syncedAt))}`,
  );
  get('performance-data').hidden = false;
  get('performance-download').hidden = !report.observations.length;
  get('metric-summary').replaceChildren(...metricCards(coverage, counters, true));
  renderCoverage(coverage);
  renderComparison(report);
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

function readPerformance(compare = false) {
  return withFile('read-performance', 'performance-state', async (profile, signal) => {
    state.performanceRequested = true;
    const days = get('days');
    days.disabled = true;
    get('read-comparison').disabled = true;
    const selectedDate = state.trendDate;
    resetPerformance(compare ? 'جارٍ قراءة الفترتين من Google…' : 'جارٍ قراءة المؤشرات اليومية…');
    try {
      const report = await api('performance', { location: profile, days: days.value, compare: compare ? '1' : null }, { signal });
      if (signal.aborted) return;
      state.performance = report;
      renderPerformance(report, selectedDate);
    } finally {
      if (!signal.aborted) {
        days.disabled = false;
        get('read-comparison').disabled = false;
      }
    }
  });
}

function populateMonths({ months, reportingMonth, selected }) {
  const select = get('month');
  for (const month of months) {
    const partial = month.startsWith(reportingMonth) ? ' · حتى الآن' : '';
    select.add(new Option(`${monthFormat.format(new Date(month))}${partial}`, month));
  }
  select.value = selected;
}

function readKeywords(append = false) {
  const button = append ? 'more-keywords' : 'read-keywords';
  return withFile(button, 'keywords-state', async (profile, signal) => {
    state.keywordsRequested = true;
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
      get('keyword-data').hidden = !rows.size && !state.keywords.nextPageToken;
      get('export-keywords').disabled = !rows.size;
      get('more-keywords').hidden = !state.keywords.nextPageToken;
      const summary = rows.size
        ? `${number.format(rows.size)} كلمة في الدفعات المقروءة`
        : 'لم تُرجع Google كلمات لهذا الشهر';
      const period = month.options[month.selectedIndex].textContent;
      const note = repeated ? ' أعادت Google صفحة سبق عرضها.' : '';
      message('keywords-state', `${period} · ${summary}.${note}`);
    } finally {
      if (!signal.aborted) {
        month.disabled = false;
        get('read-keywords').disabled = false;
        get('more-keywords').disabled = false;
      }
    }
  });
}

function saveDownload(filename, type, contents) {
  const link = element('a');
  const url = URL.createObjectURL(new Blob([contents], { type }));
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function download(name, data) {
  saveDownload(
    `${name}-${data.location.split('/').at(-1)}.json`,
    'application/json',
    JSON.stringify(data, null, 2),
  );
}

function exportPerformance(format) {
  const report = state.performance;
  if (!report?.observations.length) return;
  const { location, rangeStart, rangeEnd, syncedAt, observations } = report;
  if (format === 'csv') {
    const header = ['التاريخ بتوقيت الرياض', ...counters.map(([, label]) => label)];
    const rows = datesFor(report).reverse().map((day) => [
      day.date,
      ...counters.map(([code]) => metric(day.metrics, code) ?? ''),
    ]);
    const csv = [header, ...rows].map((row) => row.join(',')).join('\r\n');
    saveDownload(
      `google-performance-${location.split('/').at(-1)}-${rangeStart}-${rangeEnd}.csv`,
      'text/csv;charset=utf-8',
      `\uFEFF${csv}\r\n`,
    );
  } else {
    download('google-performance', { location, rangeStart, rangeEnd, syncedAt, observations });
  }
  const menu = get('performance-download');
  menu.open = false;
  menu.querySelector('summary').focus();
}

async function boot() {
  renderRoute();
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
    populateMonths(state.session.keywordCalendar);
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
for (const [status, [label]] of directoryStates) get('file-status').add(new Option(label, status));
for (const id of ['file-status', 'file-category', 'file-group']) get(id).addEventListener('change', renderFiles);
get('clear-file-filters').addEventListener('click', () => {
  for (const id of ['search', 'file-status', 'file-category']) get(id).value = '';
  renderFiles();
  get('search').focus();
});
get('refresh-directory').addEventListener('click', () => readDirectoryDetails(true));
get('more-files').addEventListener('click', () => readFiles(true));
get('more-accounts').addEventListener('click', readAccounts);
get('files-list').addEventListener('click', (event) => {
  const id = event.target.closest('button')?.dataset.file;
  if (!state.files.has(id)) return;
  if (id !== state.file?.name) selectFile(state.files.get(id));
  const destination = state.afterSelection;
  state.afterSelection = 'overview';
  navigateTo(destination);
});
get('workspace').addEventListener('click', (event) => {
  const link = event.target.closest('a[data-view]');
  if (
    !link ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  if (!sections.has(link.dataset.view)) return;
  event.preventDefault();
  if (link.dataset.view === 'profiles') {
    if (state.view !== 'profiles' && link.hasAttribute('data-picker')) state.afterSelection = state.view;
    else if (!link.hasAttribute('data-picker')) state.afterSelection = 'overview';
  }
  navigateTo(link.dataset.view);
});
window.addEventListener('popstate', () => {
  state.view = routeForLocation();
  state.afterSelection = 'overview';
  renderRoute();
});
get('read-overview').addEventListener('click', readOverview);
get('read-status').addEventListener('click', readStatus);
get('options-form').addEventListener('submit', (event) => {
  event.preventDefault();
  readOptions();
});
get('use-address').addEventListener('change', (event) => showAddress(event.target.checked));
get('days').addEventListener('change', () => readPerformance());
get('read-performance').addEventListener('click', () => readPerformance());
get('read-comparison').addEventListener('click', () => readPerformance(true));
const chartMetric = get('chart-metric');
chartMetric.replaceChildren(...counters.map(([name, label]) => new Option(label, name)));
chartMetric.addEventListener('change', renderTrend);
get('metric-summary').addEventListener('click', (event) => {
  const card = event.target.closest('button[data-metric]');
  if (!card) return;
  chartMetric.value = card.dataset.metric;
  renderTrend();
  const chart = get('performance-chart');
  if (chart.getBoundingClientRect().top > window.innerHeight - 180) {
    chart.scrollIntoView({ block: 'start' });
    get('chart-heading').focus({ preventScroll: true });
  }
});
get('trend-day').addEventListener('input', (event) => selectTrendDay(event.target.valueAsNumber));
get('trend-peak').addEventListener('click', (event) => {
  selectTrendDay(Number(event.currentTarget.dataset.index));
  get('trend-day').focus({ preventScroll: true });
});
get('trend').addEventListener('click', (event) => {
  const bounds = state.trendBounds;
  if (!bounds) return;
  const { left, right, last } = bounds;
  const offset = event.clientX - event.currentTarget.getBoundingClientRect().left;
  selectTrendDay(Math.round(((offset - left) / (right - left)) * last));
});
get('export-performance').addEventListener('click', () => exportPerformance('json'));
get('export-performance-csv').addEventListener('click', () => exportPerformance('csv'));
get('month').addEventListener('change', () => readKeywords());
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
      get('logout').classList.add('error');
      get('logout').setAttribute('aria-label', 'أعد محاولة تسجيل الخروج');
      get('logout').title = 'تعذّر تسجيل الخروج. أعد المحاولة.';
    }
  }
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
if (typeof ResizeObserver === 'function') new ResizeObserver(renderTrend).observe(get('trend'));
document.fonts?.ready.then(renderTrend);
boot();

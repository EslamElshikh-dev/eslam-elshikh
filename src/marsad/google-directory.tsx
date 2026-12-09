import { useState } from 'react';
import {
  AlertCircle, ArrowUpLeft, Building2, ChevronLeft, Clock3, Droplet, Files, Link2,
  PaintRoller, RefreshCw, Search, ShieldCheck, Square, Zap,
} from 'lucide-react';
import {
  directoryState, googleActionStates, googleLogin, googleStateLabel, googleStates,
  type GoogleProfile, type GoogleWorkspace,
} from './google-live';
import { formatMoment, number, type SavedCase } from './model';

export function googleProfileHref(location: string) {
  return '/marsad/?' + new URLSearchParams({ view: 'files', profile: location });
}

export function LiveState({ state }: { state: string }) {
  const [label, tone] = googleStateLabel(state);
  return <span className={`badge ${tone}`}><i />{label}</span>;
}

const logoIcons = { electric: Zap, wood: Square, paint: PaintRoller, water: Droplet, glass: Square };

export function BusinessLogo({ profile, large = false }: { profile: GoogleProfile; large?: boolean }) {
  const [failed, setFailed] = useState<string[]>([]);
  const details = profile.details;
  const src = [details?.logoUrl, details?.fallbackLogoUrl].find((url) => url && !failed.includes(url));
  const mark = details?.mark;
  const Icon = (mark && logoIcons[mark.kind as keyof typeof logoIcons]) || Building2;
  const title = src ? (src.startsWith('/') ? 'شعار النشاط' : 'صورة الملف من Google') : 'شارة تعريفية في مرصد';
  return <span className={`google-file-logo${large ? ' large' : ''}`} data-tone={mark?.tone} aria-hidden="true" title={title}>
    {src
      ? <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed((list) => [...list, src])} />
      : <><Icon size={large ? 23 : 17} />{mark?.label && <strong>{mark.label}</strong>}</>}
  </span>;
}

export function GoogleConnectionAction({ google }: { google: GoogleWorkspace }) {
  if (google.session && !google.session.configured) return <span className="muted">ربط Google غير مهيّأ على الخادم.</span>;
  if (google.session?.connected && google.session.persistenceAvailable && !google.session.persistent)
    return <a className="btn secondary" href={googleLogin}><Link2 size={16} />ثبّت اتصال Google</a>;
  if (google.session?.connected || (google.reading && !google.session)) {
    return <button type="button" className="btn secondary" disabled={google.reading} onClick={() => void google.refresh()}>
      <RefreshCw size={16} className={google.reading ? 'spin' : ''} />{google.reading ? 'جارٍ التحديث…' : 'تحديث Google'}
    </button>;
  }
  if (!google.session) return <button type="button" className="btn secondary" onClick={() => void google.refresh()}><RefreshCw size={16} />إعادة الاتصال</button>;
  return <a className="btn primary" href={googleLogin}><Link2 size={16} />{google.session.reconnectRequired ? 'إعادة ربط الحساب الثابت' : 'ربط حساب Google'}</a>;
}

export function WorkspaceStats({ google, casesCount, onFiles, onCases }: {
  google: GoogleWorkspace;
  casesCount: number | null;
  onFiles: (filter: string) => void;
  onCases: () => void;
}) {
  const data = google.snapshot;
  const profiles = data?.profiles ?? [];
  const reviewed = profiles.filter(p => p.details && !['unavailable', 'reading'].includes(p.details.status)).length;
  const waiting = profiles.filter(p => p.details?.status === 'review').length;
  const attention = profiles.filter(p => googleActionStates.includes(p.details?.status ?? '')).length;
  const stateCoverage = data !== null && (reviewed > 0 || profiles.length === 0);
  const coverage = reviewed < profiles.length ? `من ${number(reviewed)} حالة مقروءة` : 'حسب قراءة Google';
  const tiles = [
    { label: data?.listComplete === false ? 'ملفات Google المقروءة' : 'ملفات Google', value: data ? profiles.length : null, sub: data ? 'دليل الأنشطة التجارية' : 'اتصال Google', icon: Files, tone: 'neutral', action: () => onFiles('') },
    { label: 'حالات موثّقة', value: casesCount, sub: 'سجل المتابعة والأدلة', icon: ShieldCheck, tone: 'green', action: onCases },
    { label: 'ملفات Google تحتاج إجراء', value: stateCoverage ? attention : null, sub: stateCoverage ? coverage : 'بانتظار قراءة الحالات', icon: AlertCircle, tone: 'coral', action: () => onFiles('action') },
    { label: 'قيد مراجعة Google', value: stateCoverage ? waiting : null, sub: stateCoverage ? coverage : 'بانتظار قراءة الحالات', icon: Clock3, tone: 'amber', action: () => onFiles('review') },
  ];
  return <section className="stats" aria-label="ملخص مرصد">
    {tiles.map(tile => <button key={tile.label} type="button" className={`stat-card ${tile.tone}`} onClick={tile.action}>
      <div><span>{tile.label}</span><span className="stat-icon"><tile.icon size={19} /></span></div>
      <strong>{tile.value === null ? '—' : number(tile.value)}</strong>
      <p><i />{tile.sub}<ArrowUpLeft size={14} /></p>
    </button>)}
  </section>;
}

function searchKey(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/[\p{M}\u0640]/gu, '').replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي').replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));
}

const compare = new Intl.Collator('ar-SA', { numeric: true, sensitivity: 'base' });

export function GoogleDirectory({ google, cases, filter, setFilter, onOpen }: {
  google: GoogleWorkspace;
  cases: Map<string, SavedCase[]>;
  filter: string;
  setFilter: (value: string) => void;
  onOpen: (location: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [account, setAccount] = useState('');
  const [grouping, setGrouping] = useState('status');
  const snapshot = google.snapshot;
  const profiles = snapshot?.profiles ?? [];
  const categories = new Map(profiles.map(p => [p.category?.id ?? '', p.category?.label ?? 'فئة غير محددة']));
  const sortedCategories = [...categories].sort(([, a], [, b]) => compare.compare(a, b));
  const search = searchKey(query.trim());
  const filtered = profiles.filter(profile => {
    const state = directoryState(profile);
    const management = profile.details?.status;
    if (filter === 'action' && !googleActionStates.includes(management ?? '')) return false;
    if (filter && filter !== 'action' && state !== filter && management !== filter) return false;
    if (category && (profile.category?.id ?? 'uncategorized') !== category) return false;
    if (account && profile.account.name !== account) return false;
    return !search || searchKey([profile.title, profile.category?.label, profile.locality, profile.phone, profile.name].join(' ')).includes(search);
  }).sort((a, b) => compare.compare(a.title, b.title));
  const groups = new Map<string, { label: string; profiles: GoogleProfile[] }>();
  for (const profile of filtered) {
    const state = directoryState(profile);
    const key = grouping === 'status' ? state : grouping === 'category' ? profile.category?.id ?? 'uncategorized' : 'all';
    const label = grouping === 'status' ? googleStateLabel(state)[0]
      : grouping === 'category' ? profile.category?.label ?? 'فئة غير محددة' : 'الملفات';
    const group = groups.get(key) ?? { label, profiles: [] };
    group.profiles.push(profile);
    groups.set(key, group);
  }
  const stateOrder = Object.keys(googleStates);
  const sections = [...groups].sort(([a, first], [b, second]) => grouping === 'status'
    ? stateOrder.indexOf(a) - stateOrder.indexOf(b) : compare.compare(first.label, second.label));
  const filtersApplied = !!(query || filter || category || account);

  return <section className="panel google-directory" aria-labelledby="google-directory-heading">
    <div className="google-panel-heading">
      <div><h2 id="google-directory-heading">دليل ملفات Google</h2>
        {snapshot && <p>آخر قراءة للقائمة {formatMoment(snapshot.readAt)}</p>}
      </div>
      <GoogleConnectionAction google={google} />
    </div>
    {google.error && <p className="google-notice" role="status">{google.error}{snapshot && ' تُعرض آخر قراءة ناجحة.'}</p>}
    {snapshot?.issues.map(issue => <p key={issue} className="google-notice" role="status">{issue}</p>)}
    {!snapshot
      ? <div className="google-empty">
          <span className="library-icon"><Building2 size={23} /></span>
          <p>{google.reading ? 'جارٍ قراءة ملفات Google…' : 'اربط حساب الإدارة لعرض ملفات Google وحالاتها.'}</p>
        </div>
      : <>
        <div className="google-directory-tools">
          <label className="search google-search"><Search size={17} /><input aria-label="البحث في ملفات Google" placeholder="ابحث عن نشاط أو رقم هاتف…" value={query} onChange={event => setQuery(event.target.value)} /></label>
          <label>الحالة<select aria-label="الحالة" value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="">كل الحالات</option><option value="action">تحتاج إجراء</option>
            {Object.entries(googleStates).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>الفئة<select aria-label="الفئة" value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">كل الفئات</option>
            {sortedCategories.map(([key, label]) => <option key={key} value={key || 'uncategorized'}>{label}</option>)}
          </select></label>
          <label>تجميع الملفات<select aria-label="تجميع الملفات" value={grouping} onChange={event => setGrouping(event.target.value)}>
            <option value="status">حسب الحالة</option><option value="category">حسب الفئة</option><option value="name">حسب الاسم</option>
          </select></label>
          {snapshot.accounts.length > 1 && <label>الحساب<select aria-label="الحساب" value={account} onChange={event => setAccount(event.target.value)}>
            <option value="">كل الحسابات</option>
            {snapshot.accounts.map(item => <option key={item.name} value={item.name}>{item.accountName || item.name}</option>)}
          </select></label>}
        </div>
        <div className="google-result-count" role="status">
          <span>{number(filtered.length)} من {number(profiles.length)} ملفًا{google.reading ? ' · جارٍ تحديث الحالات' : ''}</span>
          {filtersApplied && <button className="text-link" type="button" onClick={() => {
            setQuery(''); setFilter(''); setCategory(''); setAccount('');
          }}>مسح الفلاتر</button>}
        </div>
        {sections.length === 0 && <p className="google-empty">{profiles.length ? 'لا توجد ملفات تطابق الفلاتر.' : 'لم تُرجع Google ملفات لهذا الحساب.'}</p>}
        {sections.map(([key, group]) => <div key={key} className="google-directory-group">
          <h3>{group.label}<span className="tag">{number(group.profiles.length)}</span></h3>
          <div className="google-card-grid">
            {group.profiles.map(profile => {
              const linked = cases.get(profile.name)?.length ?? 0;
              return <a key={profile.name} className="google-file-card" href={googleProfileHref(profile.name)} onClick={event => {
                if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                onOpen(profile.name);
              }}>
                <BusinessLogo profile={profile} />
                <div className="google-file-copy"><strong dir="auto">{profile.title}</strong>
                  <small>{[profile.category?.label, profile.locality].filter(Boolean).join(' · ') || 'ملف تجاري'}</small>
                  <div className="google-file-tags"><LiveState state={directoryState(profile)} />{linked > 0 && <span className="google-case-linked"><Link2 size={12} />متابعة موثّقة</span>}</div>
                </div><ChevronLeft className="google-file-arrow" size={17} />
              </a>;
            })}
          </div>
        </div>)}
      </>}
  </section>;
}

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { LiveState } from './google-directory';
import { explainGoogle, GoogleReadError, readGoogle, type GoogleProfile, type GoogleSession, type ProviderError } from './google-live';
import { useNextGooglePage } from './google-readings';
import { formatMoment, number } from './model';

type Attempt = { name?: string; method?: string; state?: string; createTime?: string };
type ProviderResult<T> = ProviderError & { data?: T };
export type VerificationStatus = {
  checkedAt: string;
  voice: ProviderResult<{ managementState: string; hasBusinessAuthority?: boolean; hasVoiceOfMerchant?: boolean }>;
  opening: ProviderResult<{ status: string | null }>;
  history: ProviderResult<{ verifications: Attempt[]; nextPageToken?: string | null }>;
};
type Option = {
  verificationMethod: string;
  phoneNumber?: string;
  emailData?: { user?: string; domain?: string };
  addressData?: { address?: { locality?: string }; expectedDeliveryDaysRegion?: number };
  offlineVideoData?: { videoCaptureUrl?: string };
  announcement?: string;
};
type OptionsResult = {
  checkedAt: string;
  contextUsed: boolean;
  results: Array<ProviderError & { languageCode: string; options?: Option[] }>;
};

const methods: Record<string, string> = {
  ADDRESS: 'بطاقة بريدية', MAIL: 'بطاقة بريدية', AUTO: 'تحقّق تلقائي', EMAIL: 'بريد إلكتروني',
  PHONE_CALL: 'اتصال هاتفي', SMS: 'رسالة نصية', TRUSTED_PARTNER: 'شريك معتمد', VETTED_PARTNER: 'شريك معتمد',
  OFFLINE_VIDEO: 'تسجيل فيديو', VIDEO: 'تسجيل فيديو', LIVE_VIDEO: 'مكالمة فيديو مباشرة', LIVE_STREAM_VIDEO: 'مكالمة فيديو مباشرة',
};
function methodName(method: string | undefined) {
  return method && Object.hasOwn(methods, method) ? methods[method] : 'طريقة لم تحدّدها Google';
}
const attemptStates: Record<string, [string, string]> = {
  COMPLETED: ['مكتملة', 'verified'], PENDING: ['قيد الانتظار', 'review'], FAILED: ['لم تنجح', 'rejected'],
};
const openings: Record<string, string> = { OPEN: 'نشاط قائم', CLOSED_TEMPORARILY: 'مغلق مؤقتًا', CLOSED_PERMANENTLY: 'مغلق نهائيًا' };
const accessLabel = (value: boolean | undefined) => value === true ? 'متاحة' : value === false ? 'غير متاحة' : 'غير محددة';

export function GoogleStatusFacts({ status, error, loading, refresh }: {
  status: VerificationStatus | null; error: string; loading: boolean; refresh: () => void;
}) {
  return <section className="panel google-detail-panel">
    <div className="google-panel-heading"><h2>الحالة الحالية لدى Google</h2>
      <button className="btn secondary" type="button" onClick={refresh} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} />تحديث الحالة</button>
    </div>
    {loading && <p className="muted" role="status">جارٍ قراءة الحالة…</p>}
    {error && <p className="google-notice" role="status">{error}</p>}
    {status && <>
      {status.voice.data ? <LiveState state={status.voice.data.managementState} /> : <p className="google-notice">{explainGoogle(status.voice)}</p>}
      <dl className="google-facts">
        <div><dt>تشغيل النشاط</dt><dd>{status.opening.data
          ? openings[status.opening.data.status ?? ''] ?? 'غير محدد لدى Google' : 'تعذّرت القراءة'}</dd></div>
        <div><dt>سلطة الملكية</dt><dd>{accessLabel(status.voice.data?.hasBusinessAuthority)}</dd></div>
        <div><dt>التحكم في الظهور</dt><dd>{accessLabel(status.voice.data?.hasVoiceOfMerchant)}</dd></div>
        <div><dt>آخر قراءة</dt><dd>{formatMoment(status.checkedAt)}</dd></div>
      </dl>
    </>}
  </section>;
}

export function VerificationAttempts({ profile, status, onExpired }: {
  profile: GoogleProfile; status: VerificationStatus | null; onExpired: () => void;
}) {
  const history = status?.history.data;
  const first = useMemo(() => history ? { rows: history.verifications, nextPageToken: history.nextPageToken } : null, [history]);
  const pages = useNextGooglePage(first, async (pageToken, signal) => {
    const result = await readGoogle<{ verifications: Attempt[]; nextPageToken: string | null }>(
      'verification-history', { location: profile.name, pageToken }, signal,
    );
    return { rows: result.verifications, nextPageToken: result.nextPageToken };
  }, onExpired);
  const ids = new Set<string>();
  const attempts = pages.rows.filter(attempt => {
    if (!attempt.name) return true;
    if (ids.has(attempt.name)) return false;
    ids.add(attempt.name);
    return true;
  }).sort((a, b) => (Date.parse(b.createTime ?? '') || 0) - (Date.parse(a.createTime ?? '') || 0));
  return <section className="panel google-detail-panel">
    <div className="google-panel-heading"><h2>محاولات التحقق لدى Google</h2>{history && <span className="tag">{number(attempts.length)}</span>}</div>
    {!status && <p className="muted">بانتظار قراءة سجل المحاولات.</p>}
    {status && !history && <p className="google-notice" role="status">{explainGoogle(status.history)}</p>}
    {history && !attempts.length && <p className="muted">{pages.next ? 'توجد صفحة أخرى للقراءة.' : 'لم تُرجع Google محاولات لهذا الملف.'}</p>}
    {attempts.length > 0 && <ol className="google-event-list">{attempts.map((attempt, index) => {
      const [label, tone] = attempt.state && Object.hasOwn(attemptStates, attempt.state) ? attemptStates[attempt.state] : ['نتيجة غير محددة', 'unknown'];
      return <li key={attempt.name || index}><strong>{methodName(attempt.method)}</strong>
        <div><span className={`badge ${tone}`}><i />{label}</span><time dateTime={attempt.createTime}>{attempt.createTime ? formatMoment(attempt.createTime) : 'التاريخ غير متاح'}</time></div></li>;
    })}</ol>}
    {pages.error && <p className="google-notice" role="status">{pages.error}</p>}
    {pages.next && <button type="button" className="btn secondary" disabled={pages.loading} onClick={() => void pages.more()}>عرض محاولات أقدم</button>}
  </section>;
}

function videoLink(value: string | undefined) {
  if (!value || value.length > 4096) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      ['google.com', 'www.google.com', 'business.google.com', 'search.google.com'].includes(url.hostname) ? url.href : '';
  } catch { return ''; }
}

function OptionRow({ option }: { option: Option }) {
  const email = option.emailData?.user && option.emailData.domain
    ? `${option.emailData.user}@${option.emailData.domain}` : '';
  const hint = email || option.phoneNumber;
  const url = videoLink(option.offlineVideoData?.videoCaptureUrl);
  return <li><strong>{methodName(option.verificationMethod)}</strong><div>
    {hint && <bdi>{hint}</bdi>}
    {option.addressData?.address?.locality && <span>{option.addressData.address.locality}</span>}
    {option.addressData?.expectedDeliveryDaysRegion ? <span>التسليم المتوقع خلال {number(option.addressData.expectedDeliveryDaysRegion)} أيام</span> : null}
    {option.announcement && <span>{option.announcement}</span>}
    {url && <a href={url} target="_blank" rel="noreferrer" className="text-link">فتح تسجيل الفيديو في Google<ExternalLink size={14} /></a>}
  </div></li>;
}

export function VerificationOptions({ profile, session, onExpired }: {
  profile: GoogleProfile; session: GoogleSession; onExpired: () => void;
}) {
  const [withAddress, setWithAddress] = useState(false);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<OptionsResult | null>(null);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const eligible = profile.businessType === 'CUSTOMER_LOCATION_ONLY' && profile.businessRegion === 'SA';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session.csrf || request.current) return;
    const fields = new FormData(event.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? '').trim();
    const language = value('language');
    const body = {
      languages: language === 'compare' ? ['ar', 'en'] : [language],
      ...(eligible && withAddress ? {
        addressConfirmed: fields.has('confirmed'),
        verificationAddress: {
          regionCode: 'SA', administrativeArea: value('region'), locality: value('city'),
          postalCode: value('postal').replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)),
          addressLines: value('street').split(/\r?\n/).map(line => line.trim()).filter(Boolean),
        },
      } : {}),
    };
    const controller = new AbortController();
    request.current = controller;
    setReading(true); setResult(null); setError('');
    try {
      const data = await readGoogle<OptionsResult>(
        'options', { location: profile.name }, controller.signal, { csrf: session.csrf, body },
      );
      if (!controller.signal.aborted) setResult(data);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof GoogleReadError && failure.expired) onExpired();
      setError(failure instanceof Error ? failure.message : 'تعذّرت قراءة الطرق.');
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setReading(false);
    }
  }

  return <section className="panel google-detail-panel">
    <div className="google-panel-heading"><h2>طرق التحقق المتاحة</h2></div>
    <form className="google-options-form" autoComplete="off" onSubmit={event => void submit(event)}>
      <label>لغة القراءة<select name="language"><option value="compare">العربية والإنجليزية</option><option value="ar">العربية</option><option value="en">الإنجليزية</option></select></label>
      {eligible && <label className="google-check"><input type="checkbox" checked={withAddress} onChange={event => setWithAddress(event.target.checked)} />استخدام عنوان التحقق لنشاط منطقة الخدمة</label>}
      {eligible && withAddress && <fieldset>
        <legend>العنوان الفعلي للنشاط</legend>
        <div className="google-address">
          <label>المنطقة الإدارية<input name="region" maxLength={120} required /></label>
          <label>المدينة<input name="city" maxLength={120} required /></label>
          <label>الرمز البريدي<input name="postal" inputMode="numeric" maxLength={5} /></label>
          <label className="google-address-wide">عنوان الشارع<textarea name="street" maxLength={602} rows={2} required /></label>
        </div>
        <label className="google-check"><input name="confirmed" type="checkbox" required />أؤكد أن هذا عنوان النشاط وأوافق على إرساله إلى Google لفحص الطرق.</label>
      </fieldset>}
      <button className="btn primary" type="submit" disabled={reading || !session.csrf}>{reading ? 'جارٍ قراءة الطرق…' : 'قراءة الطرق من Google'}</button>
    </form>
    {error && <p className="google-notice" role="status">{error}</p>}
    {result && <div className="google-option-results" aria-live="polite">
      <p className="muted">{formatMoment(result.checkedAt)} · {result.contextUsed ? 'بالعنوان المؤكّد' : 'ببيانات الملف'}</p>
      {result.results.map(group => <article key={group.languageCode} className="google-option-group">
        <h3>{group.languageCode === 'ar' ? 'قراءة بالعربية' : 'قراءة بالإنجليزية'}</h3>
        {group.error ? <p className="google-notice">{explainGoogle(group)}</p> : group.options?.length
          ? <ul className="google-event-list">{group.options.map((option, index) => <OptionRow key={index} option={option} />)}</ul>
          : <p className="muted">لم تُرجع Google طرقًا لهذه اللغة.</p>}
      </article>)}
      {eligible && !result.contextUsed && result.results.some(group => group.providerStatus === 400) &&
        <p className="muted">إذا طلبت Google عنوان النشاط، اقرأ الطرق باستخدام العنوان الفعلي المؤكّد.</p>}
    </div>}
  </section>;
}

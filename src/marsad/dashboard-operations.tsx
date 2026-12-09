import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowUpLeft, Clock3, MessageCircle, Radio, RefreshCw, Star } from 'lucide-react';
import { GoogleConnectionAction, LiveState } from './google-directory';
import { directoryState, googleActionStates, profileLocation, readGoogle, type GoogleWorkspace } from './google-live';
import { interventionCases } from './dashboard-priorities.mjs';
import { ratingNumber } from './operations-helpers.mjs';
import { formatDate, formatMoment, number, priorities, statuses, today, type SavedCase } from './model';

const reviewInterval = 5 * 60_000;
type Inbox = {
  checkedAt: string;
  counts: { eligible: number; covered: number; unanswered: number };
  reviews: { location: string; reviewId: string; createdAt: string; starRating: string }[];
  partial: boolean;
  stale?: boolean;
};

function useReviewInbox(connected: boolean) {
  const [state, setState] = useState<{ inbox: Inbox | null; loading: boolean; error: string }>({ inbox: null, loading: false, error: '' });
  const active = useRef<AbortController | null>(null);
  const lastAttempt = useRef(0);
  const refresh = useCallback(async (manual = false) => {
    if (!connected || active.current) return;
    const request = new AbortController();
    active.current = request;
    lastAttempt.current = Date.now();
    setState(previous => ({ ...previous, loading: true, error: '' }));
    try {
      const inbox = await readGoogle<Inbox>('marsad-inbox', manual ? { refresh: '1' } : {}, request.signal);
      if (!request.signal.aborted) setState({ inbox, loading: false, error: '' });
    } catch (error) {
      if (!request.signal.aborted) setState(previous => ({
        ...previous, loading: false, error: error instanceof Error ? error.message : 'تعذّرت قراءة التقييمات.',
      }));
    } finally {
      if (active.current === request) active.current = null;
    }
  }, [connected]);
  useEffect(() => {
    if (!connected) {
      setState({ inbox: null, loading: false, error: '' });
      return;
    }
    void refresh();
    const check = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastAttempt.current >= reviewInterval) void refresh();
    };
    const interval = window.setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      active.current?.abort();
      active.current = null;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
    };
  }, [connected, refresh]);
  return { ...state, refresh };
}

const authNotices: Record<string, string> = {
  'account-mismatch': 'اختَر حساب Google المحدّد في مرصد لإكمال الربط.',
  'offline-required': 'موافقة Google للتحديث الدوري لم تكتمل. ثبّت الاتصال بالحساب نفسه.',
  cancelled: 'يمكنك الرجوع لربط Google بالحساب المحدّد.',
};

export function DashboardOperations({ google, records, initialLoad, onCase, onCases, onProfile, onOperations }: {
  google: GoogleWorkspace;
  records: SavedCase[];
  initialLoad: boolean;
  onCase: (id: string) => void;
  onCases: () => void;
  onProfile: (name: string) => void;
  onOperations: (name?: string) => void;
}) {
  const { session, snapshot } = google;
  const connected = Boolean(session?.connected);
  const { inbox, loading, error, refresh } = useReviewInbox(connected);
  const cases = interventionCases(records, today());
  const tracked = new Set(cases.map(({ record }: { record: SavedCase }) => profileLocation(record.profileId)));
  const profiles = new Map((snapshot?.profiles ?? []).map(profile => [profile.name, profile]));
  const flagged = [...profiles.values()].filter(profile => googleActionStates.includes(directoryState(profile)) && !tracked.has(profile.name));
  const email = session?.email ?? session?.linkedEmail;
  const auth = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('auth') ?? '';
  const notice = Object.hasOwn(authNotices, auth) ? authNotices[auth] : '';
  const queueCount = cases.length + flagged.length;

  return <>
    <section className="panel dashboard-google-connection" aria-label="اتصال Google">
      <Radio size={21} aria-hidden="true" />
      <div>
        <strong>{session?.persistent ? 'حساب Google متصل بشكل ثابت' : 'حساب Google في مرصد'}</strong>
        {email && <bdi>{email}</bdi>}
        <small>{session?.persistent ? 'تحديث تلقائي كل ٥ دقائق أثناء استخدام مرصد' : connected ? 'ثبّت الاتصال لمواصلة التحديث بعد انتهاء الجلسة' : 'اربط حساب إدارة الملفات التجارية'}</small>
      </div>
      <GoogleConnectionAction google={google} />
      {notice && <p className="google-notice" role="status">{notice}</p>}
    </section>

    <div className="dashboard-bottom dashboard-priority-grid">
      <section className="panel focus-panel">
        <div className="panel-title">
          <h2>تحتاج تدخلك {queueCount > 0 && <small>{number(queueCount)}</small>}</h2>
          <button className="text-link" onClick={onCases}>سجل الحالات<ArrowUpLeft size={15} /></button>
        </div>
        {cases.slice(0, 5).map(({ record, due }: { record: SavedCase; due: boolean }) =>
          <button className="focus-item dashboard-priority-item" key={record.id} onClick={() => onCase(record.id)}>
            <AlertCircle size={18} aria-hidden="true" />
            <div><strong>{record.shortName || record.name}</strong><p>{record.nextStep || statuses[record.status]}</p>
              {due && <small>متابعة مستحقة · {formatDate(record.nextFollowup)}</small>}</div>
            <span>{priorities[record.priority]}</span>
          </button>)}
        {flagged.slice(0, Math.max(0, 5 - cases.length)).map(profile =>
          <button className="focus-item dashboard-priority-item" key={profile.name} onClick={() => onProfile(profile.name)}>
            <AlertCircle size={18} aria-hidden="true" />
            <div><strong>{profile.title}</strong><p>{profile.locality}</p></div>
            <LiveState state={directoryState(profile)} />
          </button>)}
        {queueCount === 0 && <p className="muted">{initialLoad || google.reading ? 'جارٍ مراجعة الحالات…' : 'لا توجد متابعة مستحقة ضمن الحالات المقروءة.'}</p>}
      </section>

      <section className="panel recent-panel" aria-busy={loading}>
        <div className="panel-title">
          <h2>أحدث التقييمات بلا رد</h2>
          {connected && <button className="text-link" onClick={() => void refresh(true)} disabled={loading} aria-label="تحديث التقييمات"><RefreshCw size={15} className={loading ? 'spin' : ''} />تحديث</button>}
        </div>
        {inbox && <p className="dashboard-review-context"><Clock3 size={14} />{formatMoment(inbox.checkedAt)} · {number(inbox.counts.unanswered)} ضمن المقروء · {number(inbox.counts.covered)} ملف</p>}
        {inbox?.partial && <p className="muted">النتائج من الصفحات والملفات المقروءة.</p>}
        {inbox?.stale && <p className="google-notice" role="status">تُعرض آخر قراءة ناجحة.</p>}
        {error && <p className="google-notice" role="alert">{error}</p>}
        {connected && inbox?.reviews.slice(0, 6).map(review => {
          const profile = profiles.get(review.location);
          const rating = ratingNumber(review.starRating);
          return <button className="focus-item dashboard-priority-item" key={review.location + '/' + review.reviewId}
            onClick={() => onOperations(review.location)} disabled={!profile}>
            <MessageCircle size={18} aria-hidden="true" />
            <div><strong>{profile?.title || 'ملف Google'}</strong><p>{formatMoment(review.createdAt)}</p></div>
            {rating !== null && <span className="dashboard-review-rating"><Star size={14} aria-hidden="true" /><bdi dir="ltr">{number(rating)} / ٥</bdi></span>}
          </button>;
        })}
        {!connected && <p className="muted">اربط Google لعرض أحدث التقييمات.</p>}
        {connected && loading && !inbox && <p className="muted" role="status">جارٍ قراءة التقييمات…</p>}
        {connected && inbox?.reviews.length === 0 && !error && <p className="muted">{inbox.partial && !inbox.counts.covered ? 'تعذّرت قراءة تقييمات الملفات.' : 'ما ظهر تقييم بلا رد ضمن المقروء.'}</p>}
        {connected && <button className="text-link dashboard-operations-link" onClick={() => onOperations()}>فتح مركز العمليات<ArrowUpLeft size={15} /></button>}
      </section>
    </div>
  </>;
}

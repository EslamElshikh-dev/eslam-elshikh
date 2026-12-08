import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ArrowUpLeft, CheckCircle2, ChevronDown, ClipboardCheck, Copy, FilePenLine, Info, LoaderCircle, LockKeyhole, MessageCircle, RefreshCw, Search, ShieldCheck, Star, TriangleAlert } from 'lucide-react';
import { BusinessLogo, GoogleConnectionAction } from './google-directory';
import { GoogleReadError, readGoogle, type GoogleProfile, type GoogleWorkspace } from './google-live';
import { formatMoment, number } from './model';
import { MAX_REPLY_BYTES, displayValue, draftKey, mergeReviews, ratingNumber, replyBytes, reviewCounts, reviewFingerprint, suggestSaudiReply } from './operations-helpers.mjs';

type ReplyStatus = 'unanswered' | 'replied' | 'pending' | 'rejected' | 'unknown';
export type OperationReview = {
  reviewId: string; name: string; starRating: string; comment: string;
  reviewer: { displayName: string; isAnonymous: boolean };
  createTime: string | null; updateTime: string | null; replyStatus: ReplyStatus;
  reviewReply: { comment: string; updateTime: string | null; reviewReplyState: string | null; policyViolation?: string | null } | null;
};
export type ReviewsResponse = {
  location: string; account: string; checkedAt: string; reviews: OperationReview[];
  nextPageToken: string | null; totalReviewCount: number | null; averageRating: number | null;
  pageSize: number; capability: { available: boolean; checkedAt: string }; writesEnabled: false;
};
type UpdateField = {
  path: string; label: string; merchant: unknown; google: unknown; merchantPresent: boolean; googlePresent: boolean;
  googleChanged: boolean; merchantPending: boolean; conflict: boolean; valuesDiffer: boolean;
};
export type UpdatesResponse = {
  location: string; checkedAt: string; merchantReadAt: string; googleReadAt: string;
  readMask: string[]; diffMask: string[]; pendingMask: string[]; outsideReadMask: string[];
  fields: UpdateField[]; diagnostics?: string[]; metadata: { hasGoogleUpdated: boolean | null; hasPendingEdits: boolean | null };
  capability: { available: boolean; checkedAt: string }; writesEnabled: false;
};
type Draft = { text: string; source: string; editedAt: string; note: string };
export type ReviewDraftStore = {
  values: Record<string, Draft>;
  set: (key: string, value: Draft | null) => void;
  count: number;
};

// Lives at the workspace root: navigation keeps drafts, closing/signing out clears them.
export function useReviewDrafts(identity: string | null): ReviewDraftStore {
  const [values, setValues] = useState<Record<string, Draft>>({});
  const identityRef = useRef(identity);
  useEffect(() => {
    if (identityRef.current !== identity) { setValues({}); identityRef.current = identity; }
  }, [identity]);
  const set = useCallback((key: string, value: Draft | null) => setValues(previous => {
    const next = { ...previous };
    if (value) next[key] = value; else delete next[key];
    return next;
  }), []);
  const count = Object.values(values).filter(draft => draft.text.trim()).length;
  useEffect(() => {
    if (!count) return;
    const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [count]);
  return { values, set, count };
}

function operationError(error: unknown) {
  if (error instanceof GoogleReadError) {
    const details = error.details as typeof error.details & { retryAfter?: number };
    if (error.status === 429 || details.providerStatus === 429)
      return { text: 'وصلت القراءة إلى الحد المؤقت. انتظر قبل المحاولة التالية.', retryAfter: Math.max(1, Math.min(3600, details.retryAfter || 60)) };
    if (['GOOGLE_INVALID_REVIEWS_RESPONSE', 'GOOGLE_INVALID_UPDATES_RESPONSE'].includes(details.error || ''))
      return { text: 'وصلت بيانات غير مكتملة من Google؛ لا يمكن اعتبارها نتيجة فارغة.', retryAfter: 0 };
    return { text: error.message, retryAfter: 0 };
  }
  return { text: error instanceof Error ? error.message : 'تعذّرت القراءة. أعد المحاولة.', retryAfter: 0 };
}
function useCooldown() {
  const [until, setUntil] = useState(0), [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (until <= Date.now()) return;
    setNow(Date.now());
    const timer = setInterval(() => { const current = Date.now(); setNow(current); if (current >= until) clearInterval(timer); }, 1000);
    return () => clearInterval(timer);
  }, [until]);
  return { seconds: Math.max(0, Math.ceil((until - now) / 1000)), start: (seconds: number) => setUntil(Date.now() + seconds * 1000) };
}
function ReadingError({ text }: { text: string }) {
  return <div className="operations-error" role="alert"><TriangleAlert size={18} /><div><strong>لم تتأكد إتاحة هذه القراءة</strong><p>{text}</p></div></div>;
}
function ReadingStamp({ at }: { at: string }) {
  return <div className="operations-stamp"><span><CheckCircle2 size={14} />قراءة فعلية ناجحة لهذا الملف</span><time dateTime={at}>{formatMoment(at)} · الرياض</time></div>;
}
const replyLabels: Record<ReplyStatus, string> = {
  unanswered: 'بلا رد', pending: 'الرد قيد مراجعة Google', rejected: 'الرد مرفوض', replied: 'تم الرد', unknown: 'حالة الرد غير مؤكدة',
};

function ReplyEditor({ profile, review, drafts }: { profile: GoogleProfile; review: OperationReview; drafts: ReviewDraftStore }) {
  const key = draftKey(profile, review), draft = drafts.values[key], source = reviewFingerprint(review);
  const [tone, setTone] = useState('friendly'), [preview, setPreview] = useState(false), [feedback, setFeedback] = useState('');
  const editorId = useId(), noteId = useId();
  const bytes = replyBytes(draft?.text || ''), valid = Boolean(draft?.text.trim()) && bytes <= MAX_REPLY_BYTES;
  const stale = Boolean(draft && draft.source !== source);
  const canPrepare = review.replyStatus === 'unanswered' || review.replyStatus === 'rejected';
  function generate() {
    if (draft?.text && !confirm('استبدال المسودة الحالية باقتراح جديد؟')) return;
    const suggested = suggestSaudiReply(profile, review, tone);
    drafts.set(key, { text: suggested.text, source, editedAt: new Date().toISOString(), note: suggested.note });
    setFeedback('تم تجهيز مسودة داخل الصفحة؛ لم يُرسل شيء.');
  }
  async function copy() {
    if (!valid || stale || !canPrepare) return;
    try { await navigator.clipboard.writeText(draft.text); setFeedback('نُسخت المسودة فقط؛ لم تُرسل إلى Google.'); }
    catch { setFeedback('تعذّر النسخ التلقائي؛ يمكنك تحديد النص ونسخه من المحرر.'); }
  }
  if (!canPrepare && !draft) return null;
  return <section className="operations-reply-editor" aria-label="مسودة الرد">
    <div className="operations-editor-heading"><strong><FilePenLine size={16} />مسودة رد سعودي</strong><span>داخل هذه الصفحة فقط</span></div>
    {canPrepare && <div className="operations-draft-tools"><label>نبرة الرد<select value={tone} onChange={event => setTone(event.target.value)}><option value="friendly">ودّية</option><option value="calm">هادئة</option></select></label>
      <button type="button" className="btn secondary" onClick={generate}><FilePenLine size={15} />{draft ? 'اقتراح جديد' : 'جهّز اقتراحًا مخصصًا'}</button></div>}
    {draft && <>
      {stale && <p className="google-notice" role="alert">تغيّر التقييم أو حالة الرد منذ إعداد المسودة. راجع البيانات وأعد تجهيزها قبل نسخها.</p>}
      {!canPrepare && <p className="google-notice">ظهر رد على هذا التقييم بعد إعداد المسودة؛ أوقفنا النسخ لتجنّب التكرار.</p>}
      <label className="operations-editor-label" htmlFor={editorId}>راجع النص وعدّله قبل الاعتماد</label>
      <textarea id={editorId} aria-describedby={noteId} rows={5} value={draft.text} spellCheck dir="auto" onChange={event => {
        drafts.set(key, { ...draft, text: event.target.value, editedAt: new Date().toISOString() }); setFeedback('');
      }} />
      <div className="operations-editor-meta" id={noteId}><span className={bytes > MAX_REPLY_BYTES ? 'operations-over-limit' : ''}>{number(bytes)} / {number(MAX_REPLY_BYTES)} بايت UTF-8</span><span>{draft.note}</span></div>
      <div className="operations-editor-actions">
        <button type="button" className="btn secondary" disabled={!valid} onClick={() => setPreview(!preview)} aria-expanded={preview}><MessageCircle size={15} />{preview ? 'إخفاء المعاينة' : 'معاينة الرد'}</button>
        <button type="button" className="btn secondary" onClick={copy} disabled={!valid || stale || !canPrepare}><Copy size={15} />نسخ المسودة</button>
        <button type="button" className="btn primary" disabled aria-describedby={noteId}><LockKeyhole size={15} />الإرسال يحتاج موافقة صريحة</button>
        <button type="button" className="text-link" onClick={() => { if (confirm('مسح مسودة الرد من هذه الصفحة؟')) { drafts.set(key, null); setFeedback('مُسحت المسودة.'); } }}>مسح المسودة</button>
      </div>
      {preview && <div className="operations-reply-preview"><span><BusinessLogo profile={profile} /><strong dir="auto">{profile.title}</strong><small>معاينة — لم تُنشر</small></span><p dir="auto">{draft.text}</p></div>}
    </>}
    {feedback && <p className="operations-feedback" role="status">{feedback}</p>}
  </section>;
}

function ReviewCard({ profile, review, drafts }: { profile: GoogleProfile; review: OperationReview; drafts: ReviewDraftStore }) {
  const stars = ratingNumber(review.starRating);
  return <article className="operations-review-card">
    <header><div className="operations-review-person"><span className="operations-review-avatar" aria-hidden="true">{review.reviewer.isAnonymous ? '؟' : [...(review.reviewer.displayName || '؟')][0]}</span><div><h3 dir="auto">{review.reviewer.isAnonymous ? 'مراجع مجهول' : review.reviewer.displayName || 'مراجع Google'}</h3><span className="operations-stars" aria-label={stars ? `${stars} من 5 نجوم` : 'التقييم غير متاح'}>{[1, 2, 3, 4, 5].map(i => <Star key={i} size={14} className={stars && i <= stars ? 'filled' : ''} />)}</span></div></div><span className={`operations-status ${review.replyStatus}`}>{replyLabels[review.replyStatus]}</span></header>
    <p className="operations-review-comment" dir="auto">{review.comment || 'تقييم بالنجوم دون تعليق مكتوب.'}</p>
    {review.updateTime && <time className="operations-review-date" dateTime={review.updateTime}>آخر تحديث للتقييم {formatMoment(review.updateTime)}</time>}
    {review.reviewReply && <details className="operations-existing-reply"><summary>الرد المسجّل لدى Google</summary><p dir="auto">{review.reviewReply.comment || 'لم يُرجع Google نص الرد.'}</p>{review.reviewReply.policyViolation && <p>تصنيف سبب الرفض لدى Google: <bdi>{review.reviewReply.policyViolation}</bdi></p>}{review.reviewReply.updateTime && <time dateTime={review.reviewReply.updateTime}>{formatMoment(review.reviewReply.updateTime)}</time>}</details>}
    <ReplyEditor profile={profile} review={review} drafts={drafts} />
  </article>;
}

const MAX_REVIEW_PAGES = 20;
function ReviewsPanel({ profile, google, drafts }: { profile: GoogleProfile; google: GoogleWorkspace; drafts: ReviewDraftStore }) {
  const [result, setResult] = useState<ReviewsResponse | null>(null), [rows, setRows] = useState<OperationReview[]>([]);
  const [next, setNext] = useState<string | null>(null), [pages, setPages] = useState(0), [loading, setLoading] = useState(false), [error, setError] = useState('');
  const [paginationWarning, setPaginationWarning] = useState(''), [filter, setFilter] = useState<ReplyStatus | 'all'>('unanswered'), [query, setQuery] = useState('');
  const request = useRef<AbortController | null>(null), seen = useRef(new Set<string>());
  const cooldown = useCooldown();
  const load = useCallback(async (token?: string) => {
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setLoading(true); setError('');
    if (!token) { setResult(null); setRows([]); setNext(null); setPages(0); setPaginationWarning(''); seen.current.clear(); }
    try {
      const data = await readGoogle<ReviewsResponse>('reviews', { account: profile.account.name, location: profile.name, pageToken: token }, controller.signal);
      if (controller.signal.aborted) return;
      if (data.location !== profile.name || data.account !== profile.account.name || !Array.isArray(data.reviews)) throw new Error('لم تتطابق بيانات التقييمات مع الملف المحدّد.');
      if (token) seen.current.add(token);
      const repeated = Boolean(data.nextPageToken && seen.current.has(data.nextPageToken));
      if (repeated) setPaginationWarning('أعادت Google رمز الصفحة نفسه؛ أوقفنا التحميل لمنع تكرار الطلبات. النتائج المعروضة جزئية.');
      setResult(data); setRows(previous => mergeReviews(token ? previous : [], data.reviews)); setNext(repeated ? null : data.nextPageToken); setPages(previous => token ? previous + 1 : 1);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof GoogleReadError && failure.expired) google.refresh();
      const issue = operationError(failure); setError(issue.text); if (issue.retryAfter) cooldown.start(issue.retryAfter);
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }, [profile.name, profile.account.name, google.refresh]);
  useEffect(() => { void load(); return () => request.current?.abort(); }, [load]);
  const counts = reviewCounts(rows);
  const filtered = rows.filter(review => (filter === 'all' || review.replyStatus === filter) && (!query.trim() || `${review.reviewer.displayName} ${review.comment}`.toLocaleLowerCase('ar').includes(query.trim().toLocaleLowerCase('ar'))));
  return <section className="operations-review-panel" aria-busy={loading}>
    <div className="google-panel-heading"><div><h2>التقييمات والردود</h2><p>تبدأ القراءة بأحدث {number(50)} تقييمًا. تجهيز الرد ونسخه لا يرسلانه.</p></div><button className="btn secondary" type="button" disabled={loading || cooldown.seconds > 0} onClick={() => void load()}><RefreshCw size={15} className={loading ? 'spin' : ''} />{cooldown.seconds ? `انتظر ${number(cooldown.seconds)} ث` : 'إعادة القراءة'}</button></div>
    {error && <ReadingError text={error} />}
    {loading && !result && <div className="operations-loading" role="status"><LoaderCircle className="spin" size={23} />جارٍ التحقق من إتاحة التقييمات وقراءتها…</div>}
    {result && <>
      <ReadingStamp at={result.checkedAt} />
      <div className="operations-metrics"><div><span>بلا رد ضمن المقروء</span><strong>{number(counts.unanswered)}</strong><small>عدد مُشاهَد، لا إجمالي شامل</small></div><div><span>ردود قيد المراجعة</span><strong>{number(counts.pending)}</strong><small>لا تحتاج ردًا مكررًا</small></div><div><span>ردود مرفوضة</span><strong>{number(counts.rejected)}</strong><small>تحتاج مراجعة الصياغة</small></div><div><span>إجمالي تقييمات Google</span><strong>{result.totalReviewCount === null ? '—' : number(result.totalReviewCount)}</strong><small>المقروء هنا {number(rows.length)} تقييمًا</small></div></div>
      <div className="operations-review-toolbar"><div className="operations-filters" aria-label="تصفية التقييمات">{(['unanswered','pending','rejected','replied','all'] as const).map(status => <button key={status} type="button" aria-pressed={filter === status} onClick={() => setFilter(status)}>{status === 'all' ? 'كل المقروء' : replyLabels[status]}<span>{number(status === 'all' ? rows.length : counts[status])}</span></button>)}</div><label className="search operations-search"><Search size={16} /><input aria-label="البحث في التقييمات المقروءة" value={query} onChange={event => setQuery(event.target.value)} placeholder="بحث داخل التقييمات المقروءة" /></label></div>
      {filtered.length > 0 ? <div className="operations-review-list">{filtered.map(review => <ReviewCard key={review.reviewId} profile={profile} review={review} drafts={drafts} />)}</div> : <div className="operations-empty"><ClipboardCheck size={28} /><h3>{query ? 'لا توجد نتائج تطابق البحث' : filter === 'unanswered' ? 'لا يوجد تقييم بلا رد ضمن الصفحات المقروءة' : 'لا توجد تقييمات بهذه الحالة ضمن المقروء'}</h3><p>{next ? 'يمكنك قراءة الصفحة التالية؛ قد توجد تقييمات أخرى.' : 'هذه النتيجة تخص ما أعاده Google في هذه القراءة.'}</p></div>}
      <div className="operations-pagination"><span>قُرئت {number(pages)} {pages === 1 ? 'صفحة' : 'صفحات'} · {number(rows.length)} تقييمًا فريدًا</span>{next && pages < MAX_REVIEW_PAGES && <button type="button" className="btn secondary" disabled={loading || cooldown.seconds > 0} onClick={() => void load(next)}>{loading ? <LoaderCircle className="spin" size={15} /> : <ChevronDown size={15} />}{cooldown.seconds ? `انتظر ${number(cooldown.seconds)} ث` : 'قراءة الصفحة التالية'}</button>}</div>
      {next && pages >= MAX_REVIEW_PAGES && <p className="google-notice">وصلت القراءة إلى حد {number(MAX_REVIEW_PAGES)} صفحة في هذه الجلسة. لا يمثّل العدد كل تقييمات النشاط.</p>}
      {paginationWarning && <p className="google-notice" role="alert">{paginationWarning}</p>}
      {(next || pages > 1) && <p className="operations-coverage-note"><Info size={14} />قد تغيب تقييمات عن صفحات Google التالية؛ الأعداد هنا تخص المقروء فقط.</p>}
      <details className="operations-limitations"><summary><Info size={14} />حدود القراءة ودقة العدد</summary><p>Google توثّق مشكلة قد تُسقط بعض التقييمات من الصفحة الثانية وما بعدها. لذلك نعرض التقييمات التي قرأناها فعليًا، ولا نعتبر انتهاء الصفحات دليلًا على اكتمال جميع التقييمات أو إجمالي غير المجاب عنها.</p><a href="https://developers.google.com/my-business/content/known-issues" target="_blank" rel="noreferrer">المشكلة الموثّقة لدى Google<ArrowUpLeft size={13} /></a></details>
    </>}
  </section>;
}

function UpdatesPanel({ profile, google }: { profile: GoogleProfile; google: GoogleWorkspace }) {
  const [result, setResult] = useState<UpdatesResponse | null>(null), [loading, setLoading] = useState(false), [error, setError] = useState(''), [showAll, setShowAll] = useState(false);
  const request = useRef<AbortController | null>(null), cooldown = useCooldown();
  const load = useCallback(async () => {
    request.current?.abort(); const controller = new AbortController(); request.current = controller;
    setLoading(true); setError(''); setResult(null);
    try {
      const data = await readGoogle<UpdatesResponse>('google-updates', { location: profile.name }, controller.signal);
      if (controller.signal.aborted) return;
      if (data.location !== profile.name || !Array.isArray(data.fields)) throw new Error('لم تتطابق بيانات المقارنة مع الملف المحدّد.');
      setResult(data);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof GoogleReadError && failure.expired) google.refresh();
      const issue = operationError(failure); setError(issue.text); if (issue.retryAfter) cooldown.start(issue.retryAfter);
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }, [profile.name, google.refresh]);
  useEffect(() => { void load(); return () => request.current?.abort(); }, [load]);
  const changed = result?.fields.filter(field => field.googleChanged) || [];
  const pending = result?.fields.filter(field => field.merchantPending) || [];
  const conflicts = result?.fields.filter(field => field.conflict) || [];
  const fields = result?.fields.filter(field => showAll || field.googleChanged || field.merchantPending || field.valuesDiffer) || [];
  return <section className="operations-updates-panel" aria-busy={loading}>
    <div className="google-panel-heading"><div><h2>مقارنة تعديلات Google</h2><p>بياناتك المسجّلة حاليًا بجانب النسخة الظاهرة على Google.</p></div><button type="button" className="btn secondary" disabled={loading || cooldown.seconds > 0} onClick={() => void load()}><RefreshCw size={15} className={loading ? 'spin' : ''} />{cooldown.seconds ? `انتظر ${number(cooldown.seconds)} ث` : 'إعادة المقارنة'}</button></div>
    {error && <ReadingError text={error} />}
    {loading && <div className="operations-loading" role="status"><LoaderCircle className="spin" size={23} />جارٍ قراءة النسختين ومقارنة الحقول…</div>}
    {result && <>
      <ReadingStamp at={result.checkedAt} />
      <div className="operations-metrics three"><div><span>حقول عدّلتها Google</span><strong>{number(changed.length)}</strong><small>ضمن حقول المقارنة المقروءة</small></div><div><span>تعديلاتك قيد النشر</span><strong>{number(pending.length)}</strong><small>مستقلة عن تعديلات Google</small></div><div><span>تعديلات متداخلة</span><strong>{number(conflicts.length)}</strong><small>تحتاج مراجعة قبل اتخاذ قرار</small></div></div>
      <div className="operations-comparison-note"><Info size={17} /><p>هذه مقارنة بين قراءتين حاليتين؛ لا توجد هنا نسخة تاريخية محفوظة. قد تكون تعديلات Google ظاهرة للجمهور بالفعل. لا تُطبَّق أي تغييرات من هذه الشاشة.</p></div>
      {Boolean(result.diagnostics?.length) && <p className="google-notice" role="alert">إشارة Google لا تتطابق تمامًا مع تفاصيل هذه القراءة. قد تكون البيانات تغيّرت بين الطلبين؛ أعد التحقق قبل اتخاذ قرار.</p>}
      {result.outsideReadMask.length > 0 && <p className="google-notice" role="status">تشير Google أيضًا إلى {number(result.outsideReadMask.length)} مسار خارج حقول هذه المقارنة؛ لا نعتبر المقارنة شاملة لكل الحقول. <bdi>{result.outsideReadMask.join('، ')}</bdi></p>}
      <div className="operations-compare-toolbar"><span>قراءة بياناتك: {formatMoment(result.merchantReadAt)}<br />قراءة Google: {formatMoment(result.googleReadAt)}</span><label><input type="checkbox" checked={showAll} onChange={event => setShowAll(event.target.checked)} />عرض كل الحقول المقروءة</label></div>
      {fields.length ? <div className="operations-diff-list">{fields.map(field => <article key={field.path} className={`operations-diff-card ${field.conflict ? 'conflict' : ''}`}><header><h3>{field.label}</h3><div>{field.googleChanged && <span className="operations-status google-change">تعديل Google</span>}{field.merchantPending && <span className="operations-status pending">تعديلك قيد النشر</span>}{field.conflict && <span className="operations-status rejected">تداخل يحتاج مراجعة</span>}{field.valuesDiffer && !field.googleChanged && !field.merchantPending && <span className="operations-status unknown">اختلاف غير مصنّف</span>}</div></header><div className="operations-diff-values"><section><span>بياناتك المسجّلة حاليًا</span><p dir="auto">{displayValue(field.merchant, field.merchantPresent)}</p></section><section><span>الظاهر على Google</span><p dir="auto">{displayValue(field.google, field.googlePresent)}</p></section></div></article>)}</div> : <div className="operations-empty"><ShieldCheck size={28} /><h3>{result.diagnostics?.length || result.outsideReadMask.length ? 'لم تتوفر فروق مفصّلة ضمن هذه الحقول' : 'لم تظهر فروق ضمن الحقول المقروءة'}</h3><p>{result.diagnostics?.length || result.outsideReadMask.length ? 'توجد إشارات تحتاج استكمال القراءة؛ لا تعتبر هذه النتيجة تأكيدًا لعدم وجود تغييرات.' : 'النتيجة تخص هاتين القراءتين فقط؛ يمكنك عرض الحقول ومراجعة وقت المقارنة.'}</p></div>}
      <details className="operations-limitations"><summary><Info size={14} />الحقول وحدود المقارنة</summary><p>يشير diffMask إلى اختلافات Google، ويشير pendingMask إلى تعديلات التاجر التي لم تُنشر بعد. لا تعني القيمة غير المحددة تأكيد حذفها. قد تتغيّر البيانات بين وقتَي القراءة.</p><p><bdi>{result.readMask.join('، ')}</bdi></p><a href="https://developers.google.com/my-business/reference/businessinformation/rest/v1/locations/getGoogleUpdated" target="_blank" rel="noreferrer">توثيق Google للمقارنة<ArrowUpLeft size={13} /></a></details>
    </>}
  </section>;
}

export function GoogleOperations({ google, locationName, onSelect, onOpenProfile, drafts }: {
  google: GoogleWorkspace; locationName: string | null; onSelect: (name: string) => void;
  onOpenProfile: (name: string) => void; drafts: ReviewDraftStore;
}) {
  const [query, setQuery] = useState(''), [section, setSection] = useState<'reviews' | 'updates'>('reviews');
  const profiles = google.snapshot?.profiles || [];
  const profile = profiles.find(item => item.name === locationName);
  const available = useMemo(() => profiles.filter(item => !query.trim() || `${item.title} ${item.locality || ''} ${item.name}`.toLocaleLowerCase('ar').includes(query.trim().toLocaleLowerCase('ar'))), [profiles, query]);
  const visible = profile && !available.some(item => item.name === profile.name) ? [profile, ...available] : available;
  if (!google.session?.connected) return <section className="panel google-detail-panel"><div className="operations-empty"><LockKeyhole size={28} /><h2>اربط Google لقراءة العمليات</h2><p>الإتاحة تتأكد بطلب فعلي لكل ملف. صلاحية الحساب وحدها لا تكفي لإثبات وصول التقييمات أو التعديلات.</p><GoogleConnectionAction google={google} /></div></section>;
  return <div className="operations-workspace">
    <div className="operations-intro"><span className="operations-intro-icon"><ClipboardCheck size={24} /></span><div><strong>قراءة مباشرة، وردود جاهزة للمراجعة</strong><p>اختر النشاط لمراجعة تقييماته أو مقارنة بياناته. الإرسال وتعديل بيانات Google يحتاجان موافقتك الصريحة.</p></div><span className="operations-mode"><LockKeyhole size={13} />وضع التحضير</span></div>
    <section className="panel operations-selector"><div className="google-directory-tools"><label className="search google-search"><Search size={17} /><input aria-label="البحث عن نشاط لمركز العمليات" placeholder="ابحث باسم النشاط أو المدينة…" value={query} onChange={event => setQuery(event.target.value)} /></label><label>النشاط الذي تريد مراجعته<select value={profile?.name || ''} onChange={event => onSelect(event.target.value)}><option value="">اختر ملفًا تجاريًا</option>{visible.map(item => <option key={item.name} value={item.name}>{item.title}{item.locality ? ` — ${item.locality}` : ''}</option>)}</select></label></div><div className="operations-selector-meta"><span>{number(available.length)} ملفًا يطابق البحث{google.reading ? ' · جارٍ تحديث الدليل' : ''}</span>{drafts.count > 0 && <span><FilePenLine size={13} />{number(drafts.count)} مسودة مؤقتة داخل الصفحة</span>}</div>{google.snapshot && !google.snapshot.listComplete && <p className="google-notice">قائمة الملفات جزئية؛ تعذّرت قراءة بعض الحسابات.</p>}</section>
    {profile ? <section className="panel operations-content"><header className="operations-profile-heading"><BusinessLogo profile={profile} /><div><h2 dir="auto">{profile.title}</h2><p>{profile.category?.label || 'ملف تجاري'}{profile.locality ? ` · ${profile.locality}` : ''}</p></div><button type="button" className="text-link" onClick={() => onOpenProfile(profile.name)}>تفاصيل الملف<ArrowUpLeft size={14} /></button></header><nav className="google-profile-tabs operations-tabs" aria-label="أقسام مركز العمليات"><button type="button" aria-pressed={section === 'reviews'} onClick={() => setSection('reviews')}><MessageCircle size={17} />التقييمات والردود</button><button type="button" aria-pressed={section === 'updates'} onClick={() => setSection('updates')}><ArrowLeftRight size={17} />تعديلات Google</button></nav>{section === 'reviews' ? <ReviewsPanel key={`${profile.account.name}/${profile.name}`} profile={profile} google={google} drafts={drafts} /> : <UpdatesPanel key={profile.name} profile={profile} google={google} />}</section> : <section className="panel operations-empty"><Search size={30} /><h2>{locationName ? 'الملف المطلوب غير متاح في الدليل الحالي' : 'ابدأ بملف تجاري واحد'}</h2><p>اختر النشاط من الأعلى. تُقرأ بيانات الملف المحدّد فقط عند فتح قسمه.</p></section>}
    <p className="operations-privacy"><ShieldCheck size={14} />المسودات مؤقتة في ذاكرة الصفحة، ولا تُرسل إلى خدمة كتابة خارجية. تُمسح عند إغلاق الصفحة أو تغيير حساب Google.</p>
  </div>;
}

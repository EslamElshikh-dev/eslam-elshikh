import { createRoot } from 'react-dom/client';
import Casebook from '../../src/marsad/casebook';
import { blankCase } from '../../src/marsad/model';

declare const __MARSAD_PREVIEW_DATA__: any;
const data = __MARSAD_PREVIEW_DATA__;
const scenario = new URLSearchParams(location.search).get('scenario') || 'normal';
let expired = false;
const observed = { reads: 0, blockedWrites: 0 };
const answer = (value: unknown, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
const stamp = () => ({ checkedAt: data.checkedAt, writesEnabled: false, capability: { available: true, checkedAt: data.checkedAt, scope: 'business.manage' } });
const profiles = [
  { name: data.location, title: 'مؤسسة البيان للمقاولات — تجريبي', category: { id: 'gcid:general_contractor', label: 'مقاول عام' }, locality: 'الرياض', openStatus: 'OPEN', businessType: 'CUSTOMER_LOCATION_ONLY', businessRegion: 'SA' },
  { name: 'locations/preview-medical', title: 'مركز النخيل للأشعة — تجريبي', category: { id: 'gcid:radiologist', label: 'مركز أشعة' }, locality: 'الرياض', openStatus: 'OPEN', businessType: 'CUSTOMER_AND_BUSINESS_LOCATION', businessRegion: 'SA' },
];
const cases = [
  { ...blankCase(), id: 'preview-case-urgent', revision: 1, name: 'ورشة البيان — تجريبي', status: 'suspended',
    priority: 'urgent', nextStep: 'راجع إثبات العنوان قبل إرسال الاعتراض.', nextFollowup: '2026-12-08' },
  { ...blankCase(), id: 'preview-case-verification', revision: 1, name: 'مركز النخيل — تجريبي', status: 'verification',
    priority: 'high', nextStep: 'استكمل تصوير موقع النشاط والأدوات.' },
];

// All fetch calls are satisfied locally. There is deliberately no native fetch
// fallback. The preview deployment also sends connect-src 'none'.
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const request = input instanceof Request ? input : null;
  const url = new URL(request?.url || String(input), location.origin);
  const signal = init?.signal || request?.signal;
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const method = (init?.method || request?.method || 'GET').toUpperCase();
  if (method !== 'GET' || url.origin !== location.origin) {
    observed.blockedWrites++;
    document.body.dataset.previewBlockedWrites = String(observed.blockedWrites);
    return answer({ error: 'هذه المعاينة لا ترسل بيانات أو تغييرات.' }, 405);
  }
  observed.reads++;
  document.body.dataset.previewReads = String(observed.reads);
  if (url.pathname.replace(/\/$/, '') === '/marsad/api/cases') return answer({ cases });
  if (url.pathname.replace(/\/$/, '') === '/marsad/api/sync') return answer({ status: null, fetchedAt: data.checkedAt });
  if (url.pathname !== '/marsad/api/google/') return answer({ error: 'PREVIEW_ROUTE_UNAVAILABLE' }, 404);
  const action = url.searchParams.get('action');
  if (action === 'session') return answer({ configured: true, connected: !expired, email: expired ? null : 'preview@example.test',
    persistent: !expired, persistenceAvailable: true, linkedEmail: 'preview@example.test',
    csrf: expired ? null : 'synthetic-preview-no-write', expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    keywordCalendar: { months: ['2026-11'], selected: '2026-11', reportingMonth: '2026-12' } });
  if (action === 'accounts') return answer({ accounts: [{ name: data.account, accountName: 'حساب تجريبي للمعاينة' }], nextPageToken: null });
  if (action === 'locations') return answer({ locations: profiles, checkedAt: data.checkedAt, nextPageToken: null });
  if (action === 'directory-details') return answer({ cards: profiles.map(profile => ({ name: profile.name, status: 'active', logoUrl: null, logoSource: 'preview' })), mediaBlocked: false, checkedAt: data.checkedAt });
  if (action === 'status') return answer({ location: url.searchParams.get('location'), checkedAt: data.checkedAt, voice: { data: { hasVoiceOfMerchant: true, managementState: 'active' } }, history: { data: { verifications: [], nextPageToken: null } }, opening: { data: { status: 'OPEN' } } });
  if (!['reviews', 'google-updates', 'marsad-inbox'].includes(action || '')) return answer({ error: 'PREVIEW_ROUTE_UNAVAILABLE' }, 404);
  if (scenario === 'forbidden') return answer({ error: 'GOOGLE_API_ERROR', providerStatus: 403, reason: 'PERMISSION_DENIED' }, 502);
  if (scenario === 'disabled') return answer({ error: 'GOOGLE_API_ERROR', providerStatus: 403, reason: 'SERVICE_DISABLED' }, 502);
  if (scenario === 'quota') return answer({ error: 'GOOGLE_API_ERROR', providerStatus: 429, reason: 'RESOURCE_EXHAUSTED', retryAfter: 60 }, 429);
  if (scenario === 'expired') { expired = true; return answer({ error: 'GOOGLE_API_ERROR', providerStatus: 401 }, 502); }
  if (scenario === 'invalid') return answer({ error: action === 'reviews' ? 'GOOGLE_INVALID_REVIEWS_RESPONSE' : 'GOOGLE_INVALID_UPDATES_RESPONSE' }, 502);
  if (action === 'marsad-inbox') {
    const reviews = scenario === 'empty' ? [] : data.first.reviews
      .filter((row: any) => row.replyStatus === 'unanswered' && (row.createTime || row.updateTime))
      .map((row: any) => ({ location: data.location, reviewId: row.reviewId, createdAt: row.createTime || row.updateTime, starRating: row.starRating }))
      .sort((a: any, b: any) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return answer({ checkedAt: data.checkedAt, counts: { eligible: profiles.length, covered: profiles.length, unanswered: reviews.length }, partial: false, reviews });
  }
  const profile = url.searchParams.get('location') || data.location;
  if (action === 'google-updates') {
    const comparison = profile.includes('medical') ? scenario === 'empty' ? data.medicalEmptyUpdates : data.medicalUpdates : scenario === 'empty' ? data.emptyUpdates : data.updates;
    return answer({ ...structuredClone(comparison), location: profile, merchantReadAt: data.checkedAt, googleReadAt: data.checkedAt, ...stamp() });
  }
  const page = structuredClone(url.searchParams.get('pageToken') ? data.second : data.first);
  if (scenario === 'empty') Object.assign(page, { reviews: [], nextPageToken: null, totalReviewCount: 0, averageRating: null });
  if (scenario === 'repeat' && url.searchParams.get('pageToken')) page.nextPageToken = 'preview-page-two';
  if (profile.includes('medical')) {
    page.reviews = page.reviews.slice(0, 1).map((row: any) => ({ ...row, name: row.name.replace(data.location, profile), comment: 'الاستقبال كان محترمًا والتعامل راقي، شكرًا لكم.' }));
    page.nextPageToken = null; page.totalReviewCount = scenario === 'empty' ? 0 : 1;
  }
  return answer({ ...page, account: data.account, location: profile, ...stamp() });
};

// Keep preview navigation on the standalone artifact; it cannot enter the
// authenticated production application or inherit a production session.
const push = history.pushState.bind(history);
history.pushState = (state, unused, value) => {
  const next = new URL(String(value || location.href), location.origin);
  next.pathname = '/app.html'; next.searchParams.set('scenario', scenario);
  push(state, unused, next.href);
};
document.addEventListener('click', event => {
  const anchor = event.target instanceof Element ? event.target.closest('a') : null;
  if (anchor && !event.defaultPrevented) event.preventDefault();
});
const mount = document.getElementById('marsad-root');
if (mount) createRoot(mount).render(<Casebook />);

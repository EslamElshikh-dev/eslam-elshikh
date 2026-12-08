import test from 'node:test';
import assert from 'node:assert/strict';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { createHandler } from '../src/google-business/server.mjs';
import {
  compareGoogleUpdates, readReviewsPage, createOperationsLimiter, OPERATIONS_READ_MASK,
  retryAfterSeconds,
} from '../src/google-business/operations.mjs';

// Synthetic encrypted fixtures exercise the production session validation. No live Google tokens.
const origin = 'https://www.eslam-elshikh.com';
const instant = Date.parse('2026-12-08T10:00:00Z');
const env = {
  GBP_GOOGLE_CLIENT_ID: 'operations-synthetic-client.apps.googleusercontent.com',
  GBP_GOOGLE_CLIENT_SECRET: 'operations-synthetic-secret',
  GBP_SESSION_SECRET: 'operations-synthetic-session-secret-not-for-real-use-123456',
  GBP_ADMIN_EMAILS: 'owner@example.test', GBP_OAUTH_ENABLED: 'true', GBP_APP_ORIGIN: origin,
};
const account = 'accounts/synthetic-account', location = 'locations/synthetic-location';
const reviewsQuery = { account, location };
function sessionCookie(overrides = {}) {
  const iv = randomBytes(12), key = createHash('sha256').update(env.GBP_SESSION_SECRET).digest();
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(`${origin}:session`));
  const data = Buffer.concat([cipher.update(JSON.stringify({
    email: 'owner@example.test', sub: 'synthetic-owner', client: env.GBP_GOOGLE_CLIENT_ID,
    access: 'SECRET_SYNTHETIC_ACCESS', csrf: 'SYNTHETIC_CSRF', exp: instant + 3_600_000,
    ...overrides,
  })), cipher.final()]);
  return '__Host-eslam_gbp=' + [iv, data, cipher.getAuthTag()].map((entry) => entry.toString('base64url')).join('.');
}
function fixture(provider = () => Response.json({}), session = {}) {
  let now = instant;
  const calls = [];
  const handle = createHandler(env, async (url, init) => {
    calls.push({ url: new URL(url), init });
    return provider(new URL(url), init, calls.length);
  }, () => now);
  const cookie = sessionCookie(session);
  return {
    calls, advance: (ms) => { now += ms; }, handle,
    request(action, query = {}, options = {}) {
      const url = new URL('/api/google-business/', origin);
      url.searchParams.set('action', action);
      for (const [key, value] of Object.entries(query)) for (const item of Array.isArray(value) ? value : [value]) url.searchParams.append(key, item);
      return handle(new Request(url, { ...options, headers: { cookie, ...options.headers } }));
    },
  };
}
const review = (id = 'r1', extra = {}) => ({
  reviewId: id, name: `${account}/${location}/reviews/${id}`, starRating: 'FIVE',
  reviewer: { displayName: 'عميل تجريبي', profilePhotoUrl: 'https://private.example.test/photo' },
  comment: 'شغل مرتب وتعامل طيب', createTime: '2026-12-07T14:00:00Z', updateTime: '2026-12-08T09:00:00Z', ...extra,
});
const merchant = (extra = {}) => ({ name: location, title: 'نشاط تجريبي', phoneNumbers: { primaryPhone: '0500000001' }, ...extra });
const updated = (extra = {}) => ({ location: merchant({ title: 'اسم معدل تجريبي' }), diffMask: 'title', ...extra });
const errorResponse = (status, reason = 'PERMISSION_DENIED', headers = {}) => Response.json({ error: {
  status: reason, message: 'Do not leak SECRET_SYNTHETIC_ACCESS or private@example.test', details: [{ reason }],
} }, { status, headers });

for (const action of ['reviews', 'google-updates']) {
  test(`${action}: anonymous and expired sessions cannot reach Google`, async () => {
    const f = fixture();
    const anonymous = await f.handle(new Request(`${origin}/api/google-business/?action=${action}`));
    assert.equal(anonymous.status, 401);
    const expired = fixture(undefined, { exp: instant - 1 });
    assert.equal((await expired.request(action, reviewsQuery)).status, 401);
    assert.equal(f.calls.length, 0);
    assert.equal(expired.calls.length, 0);
  });
  test(`${action}: removed administrators, tampered sessions and foreign clients fail closed`, async () => {
    for (const session of [{ email: 'other@example.test' }, { client: 'another-client' }, { access: null }]) {
      const f = fixture(undefined, session);
      assert.equal((await f.request(action, reviewsQuery)).status, 401);
      assert.equal(f.calls.length, 0);
    }
    const f = fixture();
    const result = await f.request(action, reviewsQuery, { headers: { cookie: sessionCookie().slice(0, -4) + 'xxxx' } });
    assert.equal(result.status, 401);
    assert.equal(f.calls.length, 0);
  });
  test(`${action}: cross-origin and same-site sibling requests are rejected`, async () => {
    for (const headers of [{ origin: 'https://evil.example.test' }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }]) {
      const f = fixture();
      assert.equal((await f.request(action, reviewsQuery, { headers })).status, 403);
      assert.equal(f.calls.length, 0);
    }
  });
  test(`${action}: all mutation methods are denied before any provider call`, async () => {
    const f = fixture();
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']) {
      assert.equal((await f.request(action, reviewsQuery, { method })).status, 405);
    }
    assert.equal(f.calls.length, 0);
  });
}

test('reviews: exact read-only list request and normalized private response', async () => {
  const f = fixture(() => Response.json({ reviews: [review()], totalReviewCount: 1, averageRating: 5, secret: 'provider-private' }));
  const result = await f.request('reviews', reviewsQuery, { headers: { origin, 'sec-fetch-site': 'same-origin' } });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  assert.equal(result.headers.get('cdn-cache-control'), 'no-store');
  assert.match(result.headers.get('x-robots-tag'), /noindex/);
  const body = await result.json();
  assert.equal(f.calls.length, 1);
  const call = f.calls[0];
  assert.equal(call.url.origin + call.url.pathname, `https://mybusiness.googleapis.com/v4/${account}/${location}/reviews`);
  assert.equal(call.url.searchParams.get('pageSize'), '50');
  assert.equal(call.url.searchParams.get('orderBy'), 'updateTime desc');
  assert.equal(call.init.method ?? 'GET', 'GET');
  assert.equal(call.init.redirect, 'error');
  assert(call.init.signal instanceof AbortSignal);
  assert.equal(call.init.headers.Authorization, 'Bearer SECRET_SYNTHETIC_ACCESS');
  assert.equal(body.writesEnabled, false);
  assert.equal(body.reviews[0].replyStatus, 'unanswered');
  assert.deepEqual(body.capability, { available: true, checkedAt: new Date(instant).toISOString(), scope: 'business.manage' });
  assert.equal(body.totalReviewCount, 1);
  assert.doesNotMatch(JSON.stringify(body), /SECRET|SYNTHETIC_CSRF|profilePhotoUrl|provider-private/);
});

test('reviews: cursors are bounded opaque data and listing never claims a complete unanswered total', async () => {
  const token = 'page/2?x=one&y=two+three==';
  const f = fixture((url) => Response.json(url.searchParams.has('pageToken') ? { reviews: [review('r2')] } : { reviews: [review()], nextPageToken: token, totalReviewCount: 100 }));
  const first = await (await f.request('reviews', reviewsQuery)).json();
  const second = await (await f.request('reviews', { ...reviewsQuery, pageToken: first.nextPageToken })).json();
  assert.equal(f.calls[1].url.searchParams.get('pageToken'), token);
  assert.equal(f.calls[1].url.searchParams.size, 3);
  assert.equal(second.nextPageToken, null);
  assert.equal(second.totalReviewCount, null);
  assert(first.limitations.includes('PAGINATION_MAY_OMIT_REVIEWS'));
  assert(!Object.hasOwn(first, 'unansweredCount'));
  assert(!Object.hasOwn(first, 'complete'));
});

test('reviews: pending, rejected, approved, legacy, unknown and absent replies stay distinct', async () => {
  const rows = [
    review('none'),
    review('pending', { reviewReply: { comment: 'رد تجريبي', reviewReplyState: 'PENDING' } }),
    review('rejected', { reviewReply: { comment: 'رد تجريبي', reviewReplyState: 'REJECTED', policyViolation: 'LOCATION_SUSPENDED' } }),
    review('approved', { reviewReply: { comment: 'رد تجريبي', reviewReplyState: 'APPROVED' } }),
    review('legacy', { reviewReply: { comment: 'رد تجريبي' } }),
    review('unknown', { reviewReply: { comment: 'رد تجريبي', reviewReplyState: 'FUTURE_STATE' } }),
    review('empty', { reviewReply: {} }),
    review('anonymous', { reviewer: { isAnonymous: true, displayName: 'Must not expose this' } }),
  ];
  const data = readReviewsPage({ reviews: rows }, account, location);
  assert.deepEqual(data.reviews.map((row) => row.replyStatus), ['unanswered', 'pending', 'rejected', 'replied', 'replied', 'unknown', 'unknown', 'unanswered']);
  assert.equal(data.reviews.at(-1).reviewer.displayName, 'مستخدم Google');
  assert.equal(data.reviews[2].reviewReply.policyViolation, 'LOCATION_SUSPENDED');
});

test('reviews: omitted proto defaults differ from an explicitly reported zero count', async () => {
  assert.equal(readReviewsPage({}, account, location).totalReviewCount, null);
  assert.equal(readReviewsPage({ totalReviewCount: 0 }, account, location).totalReviewCount, 0);
  assert.deepEqual(readReviewsPage({}, account, location).reviews, []);
});

test('reviews: malformed, oversized, duplicate or mismatched provider data never becomes an empty list', async () => {
  const invalid = [
    [], null, { error: {} }, { reviews: null }, { reviews: [null] },
    { reviews: [review(), review()] }, { reviews: [review('a', { name: 'accounts/other/locations/other/reviews/a' })] },
    { reviews: [review('a/b')] }, { reviews: [review('r', { starRating: 'SIX' })] },
    { reviews: [review('r', { reviewReply: null })] }, { reviews: [review('r', { reviewer: [] })] },
    { reviews: [review('r', { createTime: 'not-a-date' })] }, { reviews: [review('r', { comment: 'x'.repeat(32769) })] },
    { totalReviewCount: -1 }, { totalReviewCount: '2' }, { totalReviewCount: 1.5 }, { averageRating: 6 },
    { nextPageToken: 'x'.repeat(2049) }, { nextPageToken: 'bad\nheader' },
    { reviews: Array.from({ length: 51 }, (_, n) => review('r' + n)) },
  ];
  for (const body of invalid) {
    const f = fixture(() => Response.json(body));
    const result = await f.request('reviews', reviewsQuery);
    assert.equal(result.status, 502, JSON.stringify(body).slice(0, 100));
    const response = await result.json();
    assert.equal(response.error, 'GOOGLE_INVALID_REVIEWS_RESPONSE');
    assert(!Object.hasOwn(response, 'reviews'));
  }
});

test('operations: invalid IDs, duplicate params, huge cursors and caller-selected masks are rejected before Google', async () => {
  const f = fixture();
  for (const query of [
    { ...reviewsQuery, location: 'locations/../../accounts' }, { ...reviewsQuery, account: 'accounts/id?bad=true' },
    { ...reviewsQuery, account: 'https://evil.example.test' }, { ...reviewsQuery, location: ['locations/one', 'locations/two'] },
    { ...reviewsQuery, pageToken: 'x'.repeat(2049) }, { ...reviewsQuery, pageToken: 'x\nheader' },
    { ...reviewsQuery, pageSize: '500' }, { ...reviewsQuery, orderBy: 'rating' }, { ...reviewsQuery, filter: 'unanswered=true' },
  ]) assert.equal((await f.request('reviews', query)).status, 400);
  assert.equal((await f.request('google-updates', { location, readMask: '*' })).status, 400);
  assert.equal((await f.request('google-updates', { location, account })).status, 400);
  assert.equal(f.calls.length, 0);
});

test('google-updates: reads current merchant then Google live values using the same explicit mask', async () => {
  const f = fixture((url) => Response.json(url.pathname.endsWith(':getGoogleUpdated') ? updated({ pendingMask: 'phoneNumbers.primaryPhone' }) : merchant({ metadata: { hasGoogleUpdated: true, hasPendingEdits: true } })));
  const result = await f.request('google-updates', { location });
  assert.equal(result.status, 200);
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[0].url.pathname, `/v1/${location}`);
  assert.equal(f.calls[1].url.pathname, `/v1/${location}:getGoogleUpdated`);
  for (const call of f.calls) {
    assert.equal(call.url.hostname, 'mybusinessbusinessinformation.googleapis.com');
    assert.equal(call.url.searchParams.get('readMask'), OPERATIONS_READ_MASK.join(','));
    assert.equal(call.init.method ?? 'GET', 'GET');
  }
  const body = await result.json();
  assert.equal(body.writesEnabled, false);
  assert.equal(body.comparisonBasis, 'CURRENT_MERCHANT_VS_GOOGLE_READS');
  assert.deepEqual(body.diffMask, ['title']);
  assert.deepEqual(body.pendingMask, ['phoneNumbers.primaryPhone']);
  assert(body.merchantReadAt && body.googleReadAt && body.checkedAt);
  assert.equal(body.fields.find((field) => field.path === 'title').googleChanged, true);
  assert.equal(body.fields.find((field) => field.path === 'phoneNumbers').merchantPending, true);
  assert.equal(body.fields.find((field) => field.path === 'phoneNumbers').googleChanged, false);
  assert.deepEqual(body.metadata, { hasGoogleUpdated: true, hasPendingEdits: true });
});

test('google-updates: nested/parent masks, overlap, removal and fields beyond the display remain explicit', () => {
  const body = compareGoogleUpdates(merchant({ websiteUri: 'https://synthetic.example.test', profile: { description: 'A' } }), updated({
    location: merchant({ profile: { description: 'B' } }),
    diffMask: 'phoneNumbers.primaryPhone,websiteUri,profile.description,newFutureField',
    pendingMask: 'phoneNumbers,profile.description',
  }), location);
  const phone = body.fields.find((field) => field.path === 'phoneNumbers');
  assert.equal(phone.conflict, true);
  assert.equal(phone.valuesDiffer, false);
  assert.equal(phone.googleChanged, true); // mask is Google's signal; exact comparison is independent
  const website = body.fields.find((field) => field.path === 'websiteUri');
  assert.equal(website.merchantPresent, true);
  assert.equal(website.googlePresent, false);
  assert.equal(website.google, null);
  assert.deepEqual(body.outsideReadMask, ['newFutureField']);
  const separate = compareGoogleUpdates(merchant(), updated({ diffMask: 'phoneNumbers.primaryPhone', pendingMask: 'phoneNumbers.additionalPhones' }), location);
  assert.equal(separate.fields.find((field) => field.path === 'phoneNumbers').conflict, false);
  const wildcard = compareGoogleUpdates(merchant(), updated({ diffMask: '*', pendingMask: 'title' }), location);
  assert(wildcard.fields.every((field) => field.googleChanged));
});

test('google-updates: omitted fields are marked absent and unknown masks are never interpreted as no changes', () => {
  const data = compareGoogleUpdates({ name: location, title: 'Synthetic business' }, { location: { name: location, title: 'Synthetic business' }, diffMask: 'futureField.nested' }, location);
  assert.equal(data.fields[1].merchantPresent, false);
  assert.equal(data.fields[1].googlePresent, false);
  assert.deepEqual(data.outsideReadMask, ['futureField.nested']);
  assert.deepEqual(data.diffMask, ['futureField.nested']);
});

test('google-updates: malformed masks, wrong profile identities and unsafe nested shapes fail closed', async () => {
  const cases = [
    {}, { location: {} }, { location: { name: location } }, { location: { name: 'locations/other' } },
    updated({ location: merchant({ title: '' }) }), updated({ location: merchant({ title: 17 }) }),
    updated({ location: merchant({ phoneNumbers: 'not-an-object' }) }), updated({ location: merchant({ serviceItems: {} }) }),
    updated({ diffMask: ['title'] }), updated({ diffMask: 'title,,profile' }), updated({ pendingMask: 'title,<script>' }),
    updated({ location: merchant({ profile: JSON.parse('{"__proto__":{"polluted":true}}') }) }),
  ];
  for (const invalid of cases) {
    const f = fixture((url) => Response.json(url.pathname.endsWith(':getGoogleUpdated') ? invalid : merchant()));
    const result = await f.request('google-updates', { location });
    assert.equal(result.status, 502);
    assert.equal((await result.json()).error, 'GOOGLE_INVALID_UPDATES_RESPONSE');
  }
  assert.equal({}.polluted, undefined);
});

for (const status of [401, 403, 404, 429, 503]) {
  test(`operations: provider ${status} is unavailable, retains safe diagnosis and never reports no work`, async () => {
    const f = fixture(() => errorResponse(status, status === 403 ? 'SERVICE_DISABLED' : 'PERMISSION_DENIED', { 'retry-after': '90' }));
    const result = await f.request('reviews', reviewsQuery);
    assert.equal(result.status, status === 429 ? 429 : 502);
    const body = await result.json();
    assert.equal(body.providerStatus, status);
    assert.equal(body.reason, status === 403 ? 'SERVICE_DISABLED' : 'PERMISSION_DENIED');
    assert(!Object.hasOwn(body, 'reviews'));
    assert.doesNotMatch(JSON.stringify(body), /SECRET_SYNTHETIC_ACCESS|private@example/);
    assert.equal(f.calls.length, 1);
  });
}

test('google-updates: a failed second read cannot produce an apparently complete comparison', async () => {
  const f = fixture((url) => url.pathname.endsWith(':getGoogleUpdated') ? errorResponse(403, 'SERVICE_DISABLED') : Response.json(merchant()));
  const result = await f.request('google-updates', { location });
  assert.equal(result.status, 502);
  const body = await result.json();
  assert.equal(body.reason, 'SERVICE_DISABLED');
  assert(!Object.hasOwn(body, 'fields'));
  assert(!Object.hasOwn(body, 'diffMask'));
  assert.equal(f.calls.length, 2);
});

test('operations: network failures and invalid success JSON do not trigger retries', async () => {
  for (const provider of [() => { throw new DOMException('private error', 'TimeoutError'); }, () => new Response('not-json')]) {
    const f = fixture(provider);
    const result = await f.request('reviews', reviewsQuery);
    assert.equal(result.status, 502);
    assert.equal(f.calls.length, 1);
    assert.doesNotMatch(await result.text(), /private error/);
  }
});

test('operations: Retry-After and a family cooldown prevent retry storms, including non-JSON 429 errors', async () => {
  const f = fixture((_url, _init, count) => count === 1 ? new Response('upstream overloaded', { status: 429, headers: { 'Retry-After': '90' } }) : Response.json({}));
  const first = await f.request('reviews', reviewsQuery);
  assert.equal(first.status, 429);
  assert.equal(first.headers.get('retry-after'), '90');
  assert.equal((await first.json()).retryAfter, 90);
  f.advance(30_000);
  const blocked = await f.request('reviews', reviewsQuery);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('retry-after'), '60');
  assert.equal((await blocked.json()).error, 'OPERATIONS_COOLDOWN');
  assert.equal(f.calls.length, 1);
  f.advance(60_000);
  assert.equal((await f.request('reviews', reviewsQuery)).status, 200);
  assert.equal(f.calls.length, 2);
});

test('operations: conservative local budget stops excess requests and resets without storing review content', async () => {
  const f = fixture();
  for (let n = 0; n < 30; n++) assert.equal((await f.request('reviews', reviewsQuery)).status, 200);
  const limited = await f.request('reviews', reviewsQuery);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal(f.calls.length, 30);
  f.advance(60_000);
  assert.equal((await f.request('reviews', reviewsQuery)).status, 200);
  assert.equal(f.calls.length, 31);
});

test('operations: concurrency guard releases capacity exactly once', () => {
  const limiter = createOperationsLimiter(() => instant);
  const releases = [1, 2, 3].map(() => limiter.reserve('synthetic-owner', 'reviews', 1));
  assert.throws(() => limiter.reserve('synthetic-owner', 'reviews', 1), /OPERATIONS_RATE_LIMITED/);
  releases[0](); releases[0]();
  const release = limiter.reserve('synthetic-owner', 'reviews', 1);
  assert.throws(() => limiter.reserve('synthetic-owner', 'reviews', 1), /OPERATIONS_RATE_LIMITED/);
  release(); releases.slice(1).forEach((finish) => finish());
});

test('operations: numeric and HTTP-date retry hints are bounded safely', () => {
  assert.equal(retryAfterSeconds('90', instant), 90);
  assert.equal(retryAfterSeconds(new Date(instant + 90_000).toUTCString(), instant), 90);
  assert.equal(retryAfterSeconds(null, instant), 60);
  assert.equal(retryAfterSeconds('invalid', instant), 60);
  assert.equal(retryAfterSeconds('999999999', instant), 3600);
  assert.equal(retryAfterSeconds('0', instant), 1);
});

test('operations: no reply, accept-update or location-write action exists', async () => {
  const f = fixture();
  for (const action of ['reply', 'updateReply', 'reply-review', 'accept-google-update', 'update-location', 'reject-google-update']) {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      const result = await f.request(action, reviewsQuery, { method });
      assert.equal(result.status, 405);
    }
  }
  assert.equal(f.calls.length, 0);
});


test('google-updates: missing required title or inconsistent flags never silently become no updates', () => {
  assert.throws(() => compareGoogleUpdates({ name: location }, { location: { name: location } }, location), /GOOGLE_INVALID_UPDATES_RESPONSE/);
  const body = compareGoogleUpdates(merchant({ metadata: { hasGoogleUpdated: true, hasPendingEdits: true } }), updated({ diffMask: '' }), location);
  assert.deepEqual(body.diagnostics, ['GOOGLE_UPDATE_FLAG_WITHOUT_DIFF_MASK', 'PENDING_EDIT_FLAG_WITHOUT_PENDING_MASK', 'UNCLASSIFIED_VALUE_DIFFERENCE']);
});

test('operations: oversized provider bodies are cancelled before parsing even without Content-Length', async () => {
  let cancelled = false;
  const f = fixture(() => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(2 * 1024 * 1024 + 1)); },
    cancel() { cancelled = true; },
  })));
  const result = await f.request('reviews', reviewsQuery);
  assert.equal(result.status, 502);
  assert.equal((await result.json()).error, 'GOOGLE_OPERATIONS_RESPONSE_TOO_LARGE');
  assert.equal(cancelled, true);
  const announced = fixture(() => new Response('{}', { headers: { 'content-length': String(2 * 1024 * 1024 + 1) } }));
  assert.equal((await announced.request('reviews', reviewsQuery)).status, 502);
  assert.equal(announced.calls.length, 1);
});

test('reviews: policy violation explanations are safe enum codes, never provider free text', () => {
  assert.throws(() => readReviewsPage({ reviews: [review('r', { reviewReply: {
    comment: 'Reply', reviewReplyState: 'REJECTED', policyViolation: 'private@example.test details',
  } })] }, account, location), /GOOGLE_INVALID_REVIEWS_RESPONSE/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createDecipheriv, generateKeyPairSync, sign } from 'node:crypto';
import { sealData } from 'iron-session';
import { createHandler } from '../src/google-business/server.mjs';
import { ConflictError } from '../src/marsad/private-store.mjs';
import {
  DAILY_METRICS,
  performanceRange,
  keywordCalendar,
  summarizePerformance,
  comparePerformance,
} from '../src/google-business/performance.mjs';

// Explicitly synthetic security fixtures. No Google accounts or live credentials.
const origin = 'https://www.eslam-elshikh.com';
const scope = 'https://www.googleapis.com/auth/business.manage';
const instant = Date.parse('2026-10-12T04:30:00Z');
const env = {
  GBP_GOOGLE_CLIENT_ID: 'synthetic-client.apps.googleusercontent.com',
  GBP_GOOGLE_CLIENT_SECRET: 'synthetic-client-secret',
  GBP_SESSION_SECRET: 'synthetic-session-secret-for-unit-testing-only-123456',
  GBP_ADMIN_EMAILS: 'admin@example.test',
  GBP_OAUTH_ENABLED: 'true',
  GBP_APP_ORIGIN: origin,
};
const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...pair.publicKey.export({ format: 'jwk' }), kid: 'synthetic-key', alg: 'RS256', use: 'sig' };

async function workspaceFixture() {
  const options = {
    ...env, GBP_ADMIN_EMAILS: 'admin@example.test,other@example.test',
    MARSAD_OWNER_EMAIL: 'admin@example.test',
    MARSAD_SESSION_SECRET: 'synthetic-marsad-owner-password-with-32-characters',
    MARSAD_DATA_ORIGIN: 'https://private-store.example.test', MARSAD_DATA_TOKEN: 'synthetic-store-token',
    VERCEL_ENV: 'production', CRON_SECRET: 'synthetic-cron-secret-with-32-characters',
  };
  const records = new Map();
  const store = {
    async read(key) { return structuredClone(records.get(key) ?? null); },
    async write(key, data, etag) {
      if (records.get(key)?.etag !== etag) throw new ConflictError();
      const next = { data: structuredClone(data), etag: String(Number(etag ?? 0) + 1) };
      records.set(key, next);
      return { etag: next.etag };
    },
  };
  const owner = 'marsad_owner=' + encodeURIComponent(await sealData({ owner: true }, { password: options.MARSAD_SESSION_SECRET, ttl: 43200 }));
  const calls = [];
  let clock = instant;
  let nonce = '';
  let email = 'admin@example.test';
  let revoked = false;
  const fetcher = async (destination, init = {}) => {
    const url = new URL(destination);
    calls.push({ url, method: init.method || 'GET', body: init.body?.toString() });
    if (url.hostname === 'oauth2.googleapis.com') {
      if (init.body.get('grant_type') === 'refresh_token') {
        assert.equal(init.body.get('refresh_token'), 'SYNTHETIC_REFRESH_TOKEN');
        if (revoked) return Response.json({ error: 'invalid_grant' }, { status: 400 });
        return Response.json({ access_token: 'SYNTHETIC_RENEWED_ACCESS', token_type: 'Bearer', expires_in: 3600 });
      }
      return Response.json({
        access_token: 'SYNTHETIC_ACCESS_TOKEN', refresh_token: 'SYNTHETIC_REFRESH_TOKEN',
        token_type: 'Bearer', expires_in: 3600, scope, id_token: jwt(nonce, { email }),
      });
    }
    if (url.hostname === 'www.googleapis.com') return Response.json({ keys: [jwk] });
    if (url.hostname === 'mybusinessaccountmanagement.googleapis.com') return Response.json({ accounts: [{ name: 'accounts/test-account' }] });
    if (url.hostname === 'mybusinessbusinessinformation.googleapis.com') return Response.json({ locations: [
      { name: 'locations/open', metadata: { hasVoiceOfMerchant: true } },
      { name: 'locations/unverified', metadata: { hasVoiceOfMerchant: false } },
    ] });
    if (url.pathname.endsWith('/locations:batchGetReviews')) {
      assert.deepEqual(JSON.parse(init.body).locationNames, ['accounts/test-account/locations/open']);
      assert.doesNotMatch(url.searchParams.get('fields'), /(?:comment|reviewer)/);
      const name = 'accounts/test-account/locations/open';
      return Response.json({ locationReviews: [
        { name, review: { reviewId: 'old-edited', createTime: '2026-10-04T04:30:00Z', updateTime: '2026-10-11T04:30:00Z', starRating: 'THREE' } },
        { name, review: { reviewId: 'new-review', createTime: '2026-10-10T04:30:00Z', updateTime: '2026-10-10T04:30:00Z', starRating: 'FIVE' } },
        { name, review: { reviewId: 'answered', createTime: '2026-10-12T04:30:00Z', reviewReply: { reviewReplyState: 'PENDING' } } },
        { name: 'accounts/foreign/locations/open', review: { reviewId: 'wrong-account', createTime: '2026-10-12T04:30:00Z' } },
      ] });
    }
    assert.fail('Unexpected request to ' + url.origin + url.pathname);
  };
  const create = () => createHandler(options, fetcher, () => clock, { store });
  let handler = create();
  function request(action, headers = { cookie: owner }, path = '/marsad/api/google/', method = 'GET') {
    return handler(new Request(origin + path + '?action=' + action, { method, headers }));
  }
  async function connect(as = email) {
    email = as;
    const response = await request('login');
    const auth = new URL(response.headers.get('location'));
    nonce = auth.searchParams.get('nonce');
    const callback = '/api/google-business/?action=callback&code=synthetic&state=' + auth.searchParams.get('state');
    return { auth, callback: await handler(new Request(origin + callback, { headers: { cookie: jarFrom(response) } })) };
  }
  return { records, calls, options, owner, request, connect, advance: ms => { clock += ms; }, restart: () => { handler = create(); },
    revoke: () => { revoked = true; } };
}

test('Marsad keeps an encrypted Google grant across owner sessions and refreshes without a Google cookie', async () => {
  const f = await workspaceFixture();
  assert.equal((await f.request('login', {})).status, 401);
  assert.equal((await f.request('login', { cookie: f.owner, 'sec-fetch-site': 'cross-site' })).status, 403);
  const { auth, callback } = await f.connect();
  assert.equal(auth.searchParams.get('access_type'), 'offline');
  assert.equal(auth.searchParams.get('prompt'), 'consent');
  assert.equal(auth.searchParams.get('login_hint'), 'admin@example.test');
  assert.match(await callback.text(), /\/marsad\//);
  assert.equal(f.records.size, 1);
  assert.doesNotMatch(JSON.stringify([...f.records]), /SYNTHETIC_|admin@example/);
  f.restart();
  const restored = await (await f.request('session')).json();
  assert.equal(restored.persistent, true);
  assert.equal(restored.email, 'admin@example.test');
  assert.equal((await (await f.request('session&marsad=1', { cookie: f.owner }, '/api/google-business/')).json()).persistent, true);
  assert.equal((await f.request('session', {})).status, 401);
  const standalone = await (await f.request('session', {}, '/api/google-business/')).json();
  assert.equal(standalone.connected, false);
  f.advance(3_700_000);
  assert.equal((await (await f.request('session')).json()).connected, true);
  assert.equal(f.calls.filter(call => call.body?.includes('grant_type=refresh_token')).length, 1);
  f.advance(3_700_000);
  f.revoke();
  const ended = await (await f.request('session')).json();
  assert.equal(ended.connected, false);
  assert.equal(ended.reconnectRequired, true);
  assert.equal(ended.linkedEmail, 'admin@example.test');
});

test('Marsad keeps its pinned email when Google returns a different allowed account', async () => {
  const f = await workspaceFixture();
  const { callback } = await f.connect('other@example.test');
  assert.match(await callback.text(), /auth=account-mismatch/);
  assert.equal(f.records.size, 0);
});

test('Marsad inbox and scheduled refresh use only authorized review reads and sort by creation date', async () => {
  const f = await workspaceFixture();
  await f.connect();
  const inbox = await f.request('marsad-inbox');
  assert.equal(inbox.status, 200);
  assert.equal(inbox.headers.get('cache-control'), 'private, no-store');
  const data = await inbox.json();
  assert.deepEqual(data.reviews.map(row => row.reviewId), ['new-review', 'old-edited']);
  assert.deepEqual(data.counts, { eligible: 1, covered: 1, unanswered: 2 });
  const calls = f.calls.length;
  assert.equal((await f.request('marsad-inbox', {})).status, 401);
  assert.equal((await f.request('marsad-sync', {}, '/api/marsad-google-sync/')).status, 401);
  assert.equal((await f.request('marsad-inbox')).status, 200);
  assert.equal(f.calls.length, calls);
  f.advance(300_001);
  const result = await f.request('marsad-sync', { authorization: 'Bearer ' + f.options.CRON_SECRET }, '/api/marsad-google-sync/');
  assert.equal(result.status, 200);
  assert.equal((await result.json()).synced, true);
  assert.doesNotMatch(JSON.stringify([...f.records]), /new-review|SYNTHETIC_|admin@example/);
  assert.deepEqual(f.calls.filter(call => call.method === 'POST').map(call => call.url.pathname), [
    '/token', '/v4/accounts/test-account/locations:batchGetReviews', '/v4/accounts/test-account/locations:batchGetReviews',
  ]);
  const session = await (await f.request('session')).json();
  const disconnected = await f.request('logout', { cookie: f.owner, origin, 'X-GBP-CSRF': session.csrf }, '/marsad/api/google/', 'POST');
  assert.equal(disconnected.status, 200);
  assert.equal((await f.request('marsad-inbox')).status, 401);
});
const jarFrom = (res) =>
  res.headers
    .getSetCookie()
    .map((x) => x.split(';')[0])
    .filter((x) => x.split('=')[1])
    .join('; ');
function flowFrom(jar) {
  const value = jar
    .split('; ')
    .find((x) => x.startsWith('__Host-eslam_gbp_flow='))
    .split('=')[1];
  const [iv, data, tag] = value.split('.').map((x) => Buffer.from(x, 'base64url'));
  const c = createDecipheriv('aes-256-gcm', createHash('sha256').update(env.GBP_SESSION_SECRET).digest(), iv);
  c.setAAD(Buffer.from(`${origin}:flow`));
  c.setAuthTag(tag);
  return JSON.parse(Buffer.concat([c.update(data), c.final()]));
}
function jwt(nonce, overrides = {}) {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'synthetic-key' })).toString('base64url');
  const claims = Buffer.from(
    JSON.stringify({
      iss: 'https://accounts.google.com',
      aud: env.GBP_GOOGLE_CLIENT_ID,
      iat: instant / 1000,
      exp: instant / 1000 + 3600,
      nonce,
      email: 'admin@example.test',
      email_verified: true,
      sub: 'synthetic-subject',
      ...overrides,
    }),
  ).toString('base64url');
  return `${header}.${claims}.${sign('RSA-SHA256', Buffer.from(`${header}.${claims}`), pair.privateKey).toString('base64url')}`;
}
function mockProvider(nonce, overrides = {}, failVoice = false, corruptSignature = false, behavior = {}) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body?.toString() });
    if (url === 'https://oauth2.googleapis.com/token') {
      let signed = jwt(nonce, overrides);
      if (corruptSignature) {
        const p = signed.split('.');
        p[2] = (p[2][0] === 'a' ? 'b' : 'a') + p[2].slice(1);
        signed = p.join('.');
      }
      return Response.json({
        access_token: 'SYNTHETIC_ACCESS_TOKEN',
        token_type: 'Bearer',
        expires_in: 3600,
        scope,
        id_token: signed,
      });
    }
    if (url === 'https://www.googleapis.com/oauth2/v3/certs') return Response.json({ keys: [jwk] });
    if (new URL(url).hostname === 'businessprofileperformance.googleapis.com') {
      const isPrevious = new URL(url).searchParams.get('dailyRange.end_date.day') === '4';
      const status = (isPrevious && behavior.previousError) || behavior.performanceError;
      if (status)
        return Response.json(
          {
            error: {
              message: 'Never echo SYNTHETIC_ACCESS_TOKEN',
              details: [{ reason: 'SERVICE_DISABLED' }],
            },
          },
          { status },
        );
      if (url.includes(':fetchMultiDailyMetricsTimeSeries'))
        return Response.json((isPrevious && behavior.previousResponse) || behavior.dailyResponse || dailyFixture());
      return Response.json(
        behavior.keywordResponse ?? {
          searchKeywordsCounts: [
            { searchKeyword: 'synthetic exact zero', insightsValue: { value: '0' } },
            { searchKeyword: 'synthetic bound', insightsValue: { threshold: '15' } },
          ],
          nextPageToken: 'synthetic-next',
        },
      );
    }
    if (url.includes('/accounts') && !url.includes('/locations'))
      return Response.json({
        accounts: [{ name: 'accounts/test-account', accountName: 'Synthetic test account' }],
      });
    if (url.startsWith('https://mybusinessbusinessinformation.googleapis.com/v1/locations/'))
      return Response.json({
        name: 'locations/test-location',
        openInfo: { status: 'CLOSED_TEMPORARILY' },
        serviceArea: {
          businessType: behavior.businessType ?? 'CUSTOMER_LOCATION_ONLY',
          regionCode: behavior.regionCode ?? 'SA',
        },
      });
    if (url.startsWith('https://mybusinessbusinessinformation.googleapis.com/v1/accounts/'))
      return Response.json({
        locations: [
          {
            name: 'locations/test-location',
            title: 'Synthetic service business',
            serviceArea: { businessType: 'CUSTOMER_LOCATION_ONLY', regionCode: 'SA' },
            categories: { primaryCategory: { name: 'categories/gcid:carpenter', displayName: 'Carpenter' } },
            openInfo: { status: 'CLOSED_TEMPORARILY' },
          },
        ],
      });
    if (url.startsWith('https://mybusinessbusinessinformation.googleapis.com/v1/categories:batchGet'))
      return Response.json({ categories: [{ name: 'gcid:carpenter', displayName: 'نجّار' }] });
    if (url.startsWith('https://mybusiness.googleapis.com/v4/')) {
      const mediaUrl = new URL(url);
      const name = mediaUrl.pathname.split('/')[5];
      if (behavior.mediaDisabled)
        return Response.json(
          { error: { message: 'Never echo private provider data', details: [{ reason: 'SERVICE_DISABLED' }] } },
          { status: 403 },
        );
      if (mediaUrl.pathname.endsWith('/media')) {
        const page = mediaUrl.searchParams.get('pageToken') ?? 'first';
        return Response.json(behavior.photoPages?.[name]?.[page] ?? { mediaItems: [] });
      }
      const photo = behavior.photos?.[name];
      return photo ? Response.json(photo) : Response.json({}, { status: 404 });
    }
    if (url.endsWith('/VoiceOfMerchantState'))
      return failVoice
        ? Response.json(
            {
              error: {
                message: 'Never echo SYNTHETIC_ACCESS_TOKEN',
                details: [{ reason: 'SERVICE_DISABLED' }],
              },
            },
            { status: 403 },
          )
        : Response.json(behavior.voices?.[new URL(url).pathname.split('/').at(-2)] ?? {
            hasBusinessAuthority: true,
            hasVoiceOfMerchant: false,
            waitForVoiceOfMerchant: {},
          });
    if (new URL(url).pathname.endsWith('/verifications')) {
      const token = new URL(url).searchParams.get('pageToken') ?? 'first';
      if (behavior.verificationPages) return Response.json(behavior.verificationPages[token] ?? {});
      return Response.json({
        verifications: [
          {
            name: 'locations/test-location/verifications/test-attempt',
            method: 'SMS',
            state: 'COMPLETED',
            createTime: '2026-10-11T04:00:00Z',
          },
        ],
      });
    }
    if (url.endsWith(':fetchVerificationOptions')) {
      const payload = JSON.parse(init.body);
      const forcedStatus = behavior.optionStatus?.[payload.languageCode];
      if (forcedStatus)
        return Response.json({ error: { status: 'INVALID_ARGUMENT', message: 'private Google details' } }, { status: forcedStatus });
      if (behavior.failEnglish && payload.languageCode === 'en')
        return Response.json(
          {
            error: { message: 'Never echo private request data', details: [{ reason: 'SERVICE_DISABLED' }] },
          },
          { status: 403 },
        );
      return Response.json({
        options: [
          {
            verificationMethod: payload.languageCode === 'en' ? 'EMAIL' : 'SMS',
            ...(payload.languageCode === 'en'
              ? { emailData: { user: 'synthetic', domain: 'example.test' } }
              : { phoneNumber: 'synthetic-mask' }),
          },
        ],
      });
    }
    throw new Error('Unexpected synthetic provider route');
  };
  return { fetcher, calls };
}
async function signedSession(overrides = {}, failVoice = false, corruptSignature = false, behavior = {}) {
  let provider;
  const handler = createHandler(
    env,
    (...a) => provider.fetcher(...a),
    () => instant,
  );
  const loginUrl = new URL('/api/google-business/?action=login', origin);
  if (behavior.section) loginUrl.searchParams.set('section', behavior.section);
  if (behavior.workspace) loginUrl.searchParams.set('workspace', behavior.workspace);
  const login = await handler(new Request(loginUrl));
  const jar = jarFrom(login),
    flow = flowFrom(jar);
  provider = mockProvider(flow.nonce, overrides, failVoice, corruptSignature, behavior);
  const callback = await handler(
    new Request(`${origin}/api/google-business/?action=callback&state=${flow.state}&code=synthetic-code`, {
      headers: { cookie: jar },
    }),
  );
  return { handler, provider, login, callback, jar: jarFrom(callback) };
}

test('unconfigured endpoint fails closed and sends no provider request', async () => {
  let calls = 0;
  const handler = createHandler({}, async () => {
    calls++;
    throw 0;
  });
  const session = await handler(new Request(`${origin}/api/google-business/`));
  assert.equal(session.status, 200);
  const data = await session.json();
  assert.equal(data.configured, false);
  assert.equal(data.connected, false);
  assert.equal(data.csrf, null);
  const privateData = await handler(new Request(`${origin}/api/google-business/?action=accounts`));
  assert.equal(privateData.status, 503);
  assert.equal(calls, 0);
});
test('the dashboard renders its private shell through the production rewrite', async () => {
  const handle = createHandler(
    env,
    () => assert.fail('A page view must not call Google'),
    () => instant,
  );
  const page = await handle(new Request(`${origin}/api/google-business/?route=dashboard`));
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /^text\/html/);
  assert.match(page.headers.get('x-robots-tag'), /noindex/);
  assert.equal(page.headers.get('cache-control'), 'private, no-store');
  assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const html = await page.text();
  assert.match(html, /مرصد إسلام الشيخ/);
  assert.match(html, /data-api="\/api\/google-business\/"/);
  assert.doesNotMatch(html, /admin@example\.test|synthetic-client|1310426400263731431/);
  const headersOnly = await handle(new Request(`${origin}/admin/google-business/`, { method: 'HEAD' }));
  assert.equal(await headersOnly.text(), '');
});

test('dashboard sections render on deep links and keep the private response headers', async () => {
  const handle = createHandler(
    env,
    () => assert.fail('Navigation must not call Google'),
    () => instant,
  );
  for (const section of ['profiles', 'verification', 'performance', 'keywords']) {
    for (const path of [
      `/admin/google-business/${section}/`,
      `/api/google-business/?route=dashboard&section=${section}`,
    ]) {
      const page = await handle(new Request(origin + path));
      assert.equal(page.status, 200);
      assert.equal(page.headers.get('cache-control'), 'private, no-store');
      assert.match(await page.text(), new RegExp(`data-initial-view="${section}"`));
    }
  }
  const unknown = await handle(new Request(`${origin}/admin/google-business/unknown/`));
  assert.equal(unknown.status, 404);
});

test('Google sign-in returns only to a recognized section on the dashboard', async () => {
  const keywords = await signedSession({}, false, false, { section: 'keywords' });
  assert.equal(keywords.callback.headers.get('location'), '/admin/google-business/keywords/');
  const external = await signedSession({}, false, false, { section: 'https://example.test/redirect' });
  assert.equal(external.callback.headers.get('location'), '/admin/google-business/');
});
test('anonymous requests cannot read business accounts or locations', async () => {
  let calls = 0;
  const handler = createHandler(
    env,
    async () => {
      calls++;
      throw 0;
    },
    () => instant,
  );
  for (const action of ['accounts', 'locations', 'directory-details', 'status', 'verification-history', 'options', 'performance', 'keywords']) {
    const r = await handler(new Request(`${origin}/api/google-business/?action=${action}`));
    assert.equal(r.status, 401);
    assert.equal((await r.json()).error, 'SIGN_IN_REQUIRED');
  }
  assert.equal(calls, 0);
});
test('login binds OAuth to an encrypted browser cookie and PKCE', async () => {
  const handler = createHandler(
    env,
    () => {
      throw 0;
    },
    () => instant,
  );
  const r = await handler(new Request(`${origin}/api/google-business/?action=login`));
  assert.equal(r.status, 302);
  const u = new URL(r.headers.get('location'));
  assert.equal(u.origin, 'https://accounts.google.com');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(u.searchParams.get('access_type'), 'online');
  assert(u.searchParams.get('scope').includes(scope));
  assert(!u.href.includes(env.GBP_GOOGLE_CLIENT_SECRET));
  const jar = jarFrom(r),
    flow = flowFrom(jar);
  assert.equal(u.searchParams.get('state'), flow.state);
  assert.equal(
    u.searchParams.get('code_challenge'),
    createHash('sha256').update(flow.verifier).digest('base64url'),
  );
  assert.match(r.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/);
  assert(!jar.includes(flow.state));
  assert.equal(u.searchParams.get('redirect_uri'), `${origin}/api/google-business/?action=callback`);
});
test('cross-site login and missing/tampered state are rejected before exchange', async () => {
  let calls = 0;
  const handler = createHandler(
    env,
    async () => {
      calls++;
      throw 0;
    },
    () => instant,
  );
  assert.equal(
    (
      await handler(
        new Request(`${origin}/api/google-business/?action=login`, {
          headers: { 'sec-fetch-site': 'cross-site' },
        }),
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await handler(
        new Request(`${origin}/api/google-business/?action=callback&state=bad&code=synthetic-code`),
      )
    ).status,
    403,
  );
  assert.equal(calls, 0);
});
test('the Marsad sign-in returns to the workspace with the existing private Google session', async () => {
  const x = await signedSession({}, false, false, { workspace: 'marsad' });
  assert.equal(x.callback.status, 200);
  assert.equal(x.callback.headers.get('cache-control'), 'private, no-store');
  assert.match(await x.callback.text(), /http-equiv="refresh" content="0;url=\/marsad\//);
  const response = await x.handler(new Request(`${origin}/api/google-business/?action=session`, { headers: { cookie: x.jar } }));
  assert.equal((await response.json()).connected, true);
  const other = await signedSession({}, false, false, { workspace: 'https://outside.example/marsad/' });
  assert.equal(other.callback.headers.get('location'), '/admin/google-business/');
});
test('a correctly signed allowed administrator receives a private session', async () => {
  const x = await signedSession();
  assert.equal(x.callback.status, 303);
  assert.equal(x.callback.headers.get('location'), '/admin/google-business/');
  assert(!x.jar.includes('SYNTHETIC_ACCESS_TOKEN'));
  const s = await x.handler(
    new Request(`${origin}/api/google-business/?action=session`, { headers: { cookie: x.jar } }),
  );
  const data = await s.json();
  assert.equal(data.connected, true);
  assert.equal(data.email, 'admin@example.test');
  assert(data.csrf);
  assert(!JSON.stringify(data).includes('SYNTHETIC_ACCESS_TOKEN'));
  assert.equal(s.headers.get('cache-control'), 'private, no-store');
  assert.equal(s.headers.get('vercel-cdn-cache-control'), 'no-store');
});
test('signed JWTs with wrong audience, issuer, nonce, expiry or unverified email fail', async () => {
  for (const claims of [
    { aud: 'wrong-client' },
    { iss: 'https://wrong.example' },
    { nonce: 'wrong-nonce' },
    { exp: instant / 1000 - 1 },
    { email_verified: false },
    { email: 'stranger@example.test' },
  ]) {
    const x = await signedSession(claims);
    assert.equal(x.callback.status, 403);
    assert(!x.jar);
    const body = await x.callback.text();
    assert(!body.includes('SYNTHETIC_ACCESS_TOKEN'));
  }
});
test('cookies cannot be replayed on another origin or accepted after tampering', async () => {
  const x = await signedSession();
  const r = await x.handler(
    new Request(`https://wrong.example/api/google-business/?action=accounts`, { headers: { cookie: x.jar } }),
  );
  assert.equal(r.status, 403);
  const key = x.jar.indexOf('=') + 1;
  const jar = x.jar.slice(0, key) + (x.jar[key] === 'a' ? 'b' : 'a') + x.jar.slice(key + 1);
  const denied = await x.handler(
    new Request(`${origin}/api/google-business/?action=accounts`, { headers: { cookie: jar } }),
  );
  assert.equal(denied.status, 401);
});
test('alternate deployment hosts cannot display even an otherwise valid administrator session', async () => {
  const { handler, jar } = await signedSession();
  const response = await handler(
    new Request('https://preview.example.test/api/google-business/?action=session', {
      headers: { cookie: jar },
    }),
  );
  assert.deepEqual(await response.json(), {
    configured: false,
    connected: false,
    email: null,
    csrf: null,
    expiresAt: null,
  });
});
test('forged identity signatures and expired authenticated sessions are rejected', async () => {
  const forged = await signedSession({}, false, true);
  assert.equal(forged.callback.status, 403);
  assert.equal((await forged.callback.json()).error, 'IDENTITY_REJECTED');
  const valid = await signedSession();
  let calls = 0;
  const expired = createHandler(
    env,
    async () => {
      calls++;
      throw 0;
    },
    () => instant + 3600001,
  );
  const r = await expired(
    new Request(`${origin}/api/google-business/?action=accounts`, { headers: { cookie: valid.jar } }),
  );
  assert.equal(r.status, 401);
  assert.equal(calls, 0);
});
test('state and completed verification history remain distinct; partial errors survive', async () => {
  for (const failVoice of [false, true]) {
    const x = await signedSession({}, failVoice);
    const r = await x.handler(
      new Request(`${origin}/api/google-business/?action=status&location=locations/test-location`, {
        headers: { cookie: x.jar },
      }),
    );
    assert.equal(r.status, 200);
    const data = await r.json();
    assert.equal(data.history.data.verifications[0].state, 'COMPLETED');
    assert.equal(data.opening.data.status, 'CLOSED_TEMPORARILY');
    if (failVoice) {
      assert.equal(data.voice.providerStatus, 403);
      assert.equal(data.voice.reason, 'SERVICE_DISABLED');
      assert(!JSON.stringify(data).includes('SYNTHETIC_ACCESS_TOKEN'));
    } else {
      assert.equal(data.voice.data.hasVoiceOfMerchant, false);
      assert.equal(data.voice.data.managementState, 'review');
      assert(data.voice.data.waitForVoiceOfMerchant);
    }
  }
});
test('verification history follows Google cursors for the selected location', async () => {
  const first = { name: 'locations/test-location/verifications/new', method: 'OFFLINE_VIDEO', state: 'PENDING' };
  const older = { name: 'locations/test-location/verifications/old', method: 'OFFLINE_VIDEO', state: 'FAILED' };
  const x = await signedSession({}, false, false, { verificationPages: {
    first: { verifications: [first], nextPageToken: 'older+cursor' },
    'older+cursor': { verifications: [older] },
  } });
  const read = (action, query = '') => x.handler(new Request(
    `${origin}/api/google-business/?action=${action}&location=locations/test-location${query}`,
    { headers: { cookie: x.jar } },
  ));
  const start = await (await read('status')).json();
  assert.deepEqual(start.history.data, { verifications: [first], nextPageToken: 'older+cursor' });
  const next = await (await read('verification-history', '&pageToken=older%2Bcursor')).json();
  assert.deepEqual(next, { location: 'locations/test-location', verifications: [older], nextPageToken: null });
  const request = new URL(x.provider.calls.at(-1).url);
  assert.equal(request.searchParams.get('pageSize'), '100');
  assert.equal(request.searchParams.get('pageToken'), 'older+cursor');
});
test('option retrieval requires same-origin CSRF and calls only the fetch-options endpoint', async () => {
  const x = await signedSession();
  const session = await (
    await x.handler(
      new Request(`${origin}/api/google-business/?action=session`, { headers: { cookie: x.jar } }),
    )
  ).json();
  const url = `${origin}/api/google-business/?action=options&location=locations/test-location`;
  const before = x.provider.calls.length;
  for (const headers of [
    { cookie: x.jar },
    { cookie: x.jar, origin: 'https://wrong.example', 'x-gbp-csrf': session.csrf },
  ])
    assert.equal((await x.handler(new Request(url, { method: 'POST', headers }))).status, 403);
  assert.equal(x.provider.calls.length, before);
  const r = await x.handler(
    new Request(url, { method: 'POST', headers: { cookie: x.jar, origin, 'x-gbp-csrf': session.csrf } }),
  );
  assert.equal(r.status, 200);
  const last = x.provider.calls.at(-1);
  assert.equal(last.method, 'POST');
  assert(last.url.endsWith(':fetchVerificationOptions'));
  assert.deepEqual(JSON.parse(last.body), { languageCode: 'ar' });
});
test('path injection and unsupported verification mutations are never forwarded', async () => {
  const x = await signedSession();
  const before = x.provider.calls.length;
  const bad = await x.handler(
    new Request(
      `${origin}/api/google-business/?action=status&location=locations%2Ftest-location%2F..%2Fother`,
      { headers: { cookie: x.jar } },
    ),
  );
  assert.equal(bad.status, 400);
  for (const action of ['verify', 'complete', 'delete', 'transfer'])
    assert.equal(
      (
        await x.handler(
          new Request(`${origin}/api/google-business/?action=${action}`, {
            method: 'POST',
            headers: { cookie: x.jar },
          }),
        )
      ).status,
      405,
    );
  assert.equal(x.provider.calls.length, before);
});
test('logout requires CSRF and clears the local session without a Google mutation', async () => {
  const x = await signedSession();
  const session = await (
    await x.handler(
      new Request(`${origin}/api/google-business/?action=session`, { headers: { cookie: x.jar } }),
    )
  ).json();
  const before = x.provider.calls.length;
  const r = await x.handler(
    new Request(`${origin}/api/google-business/?action=logout`, {
      method: 'POST',
      headers: { cookie: x.jar, origin, 'x-gbp-csrf': session.csrf },
    }),
  );
  assert.equal(r.status, 200);
  assert.match(r.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal(x.provider.calls.length, before);
});

const syntheticAddress = {
  regionCode: 'SA',
  administrativeArea: 'Synthetic region',
  locality: 'Synthetic city',
  postalCode: '12345',
  addressLines: ['SYNTHETIC_VERIFICATION_ADDRESS'],
};
async function optionRequest(x, payload, extraHeaders = {}) {
  const s = await (
    await x.handler(
      new Request(`${origin}/api/google-business/?action=session`, { headers: { cookie: x.jar } }),
    )
  ).json();
  return x.handler(
    new Request(`${origin}/api/google-business/?action=options&location=locations/test-location`, {
      method: 'POST',
      headers: {
        cookie: x.jar,
        origin,
        'x-gbp-csrf': s.csrf,
        'content-type': 'application/json',
        ...extraHeaders,
      },
      body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    }),
  );
}
test('language comparison preserves separate provider results and does not initiate verification', async () => {
  const x = await signedSession();
  const before = x.provider.calls.length;
  const r = await optionRequest(x, { languages: ['ar', 'en'] });
  assert.equal(r.status, 200);
  const data = await r.json();
  assert.equal(data.contextUsed, false);
  assert.equal(data.results.length, 2);
  assert.equal(data.results[0].options[0].verificationMethod, 'SMS');
  assert.equal(data.results[1].options[0].verificationMethod, 'EMAIL');
  assert(x.provider.calls.slice(before).every((call) => call.url.endsWith(':fetchVerificationOptions')));
  assert.deepEqual(
    x.provider.calls.slice(before).map((call) => JSON.parse(call.body)),
    [{ languageCode: 'ar' }, { languageCode: 'en' }],
  );
});
test('one failed language does not hide the successful language or provider error category', async () => {
  const x = await signedSession({}, false, false, { failEnglish: true });
  const r = await optionRequest(x, { languages: ['ar', 'en'] });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.results[0].options.length, 1);
  assert.equal(d.results[1].providerStatus, 403);
  assert.equal(d.results[1].reason, 'SERVICE_DISABLED');
  assert(!JSON.stringify(d).includes('SYNTHETIC_ACCESS_TOKEN'));
});
test('failed verification option reads keep each language error and never report empty eligibility', async () => {
  const x = await signedSession({}, false, false, { optionStatus: { ar: 400, en: 404 } });
  const response = await optionRequest(x, { languages: ['ar', 'en'] });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(data.results.map(({ languageCode, providerStatus }) => [languageCode, providerStatus]), [
    ['ar', 400],
    ['en', 404],
  ]);
  assert.equal(data.results[0].reason, 'INVALID_ARGUMENT');
  assert(data.results.every((result) => result.error && result.options === undefined));
  assert(!JSON.stringify(data).includes('private Google details'));
});
test('private address requires explicit confirmation and reaches only eligible Saudi service businesses', async () => {
  const x = await signedSession();
  const before = x.provider.calls.length;
  const denied = await optionRequest(x, { languages: ['ar'], verificationAddress: syntheticAddress });
  assert.equal(denied.status, 400);
  assert.equal((await denied.json()).error, 'ADDRESS_CONFIRMATION_REQUIRED');
  assert.equal(x.provider.calls.length, before);
  const r = await optionRequest(x, {
    languages: ['ar', 'en'],
    verificationAddress: syntheticAddress,
    addressConfirmed: true,
  });
  assert.equal(r.status, 200);
  const text = await r.text();
  assert(!text.includes('SYNTHETIC_VERIFICATION_ADDRESS'));
  const calls = x.provider.calls.slice(before);
  assert.equal(calls[0].method, 'GET');
  assert(calls[0].url.endsWith('?readMask=serviceArea'));
  assert(calls.every((call) => !call.url.includes('SYNTHETIC_VERIFICATION_ADDRESS')));
  for (const call of calls.slice(1)) {
    assert(call.url.endsWith(':fetchVerificationOptions'));
    assert.deepEqual(JSON.parse(call.body).context, { address: syntheticAddress });
  }
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
});
test('ineligible, unknown and foreign business types do not receive any verification address', async () => {
  for (const behavior of [
    { businessType: 'CUSTOMER_AND_BUSINESS_LOCATION' },
    { businessType: 'BUSINESS_TYPE_UNSPECIFIED' },
    { regionCode: 'EG' },
    { regionCode: '' },
  ]) {
    const x = await signedSession({}, false, false, behavior);
    const before = x.provider.calls.length;
    const r = await optionRequest(x, {
      languages: ['ar'],
      verificationAddress: syntheticAddress,
      addressConfirmed: true,
    });
    assert.equal(r.status, 400);
    assert.equal(x.provider.calls.length, before + 1);
    assert.equal(x.provider.calls.at(-1).method, 'GET');
    assert(!x.provider.calls.at(-1).body);
  }
});
test('invalid languages, malformed addresses, wrong MIME and oversized POST bodies fail before provider requests', async () => {
  const x = await signedSession();
  const before = x.provider.calls.length;
  const bad = [
    { languages: ['fr'] },
    { languages: [] },
    { languages: ['ar', 'en', 'ar'] },
    { languages: ['ar'], unexpected: 'value' },
    '{bad JSON}',
    {
      languages: ['ar'],
      verificationAddress: { ...syntheticAddress, addressLines: ['bad\nline'] },
      addressConfirmed: true,
    },
    {
      languages: ['ar'],
      verificationAddress: { ...syntheticAddress, regionCode: 'EG' },
      addressConfirmed: true,
    },
    {
      languages: ['ar'],
      verificationAddress: { ...syntheticAddress, postalCode: 'invalid' },
      addressConfirmed: true,
    },
  ];
  for (const payload of bad) assert.equal((await optionRequest(x, payload)).status, 400);
  assert.equal((await optionRequest(x, { languages: ['ar'] }, { 'content-type': 'text/plain' })).status, 400);
  assert.equal((await optionRequest(x, ' '.repeat(8193))).status, 413);
  assert.equal(x.provider.calls.length, before);
});
test('location lists expose the localized primary category and closure without returning private addresses', async () => {
  const x = await signedSession();
  const r = await x.handler(
    new Request(`${origin}/api/google-business/?action=locations&account=accounts/test-account`, {
      headers: { cookie: x.jar },
    }),
  );
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.locations[0].businessType, 'CUSTOMER_LOCATION_ONLY');
  assert.equal(d.locations[0].businessRegion, 'SA');
  assert.deepEqual(d.locations[0].category, { id: 'gcid:carpenter', label: 'نجّار' });
  assert.equal(d.locations[0].openStatus, 'CLOSED_TEMPORARILY');
  assert.equal(d.locations[0].serviceArea, undefined);
  assert.equal(d.locations[0].storefrontAddress, undefined);
});

function directoryRequest(x, ids, logos = '1', extraHeaders = {}) {
  const url = new URL(`${origin}/api/google-business/`);
  url.searchParams.set('action', 'directory-details');
  url.searchParams.set('account', 'accounts/test-account');
  url.searchParams.set('logos', logos);
  for (const id of ids) url.searchParams.append('location', id);
  return x.handler(new Request(url, { headers: { cookie: x.jar, ...extraHeaders } }));
}

test('directory details return authoritative states and only Google-hosted profile photos', async () => {
  const x = await signedSession({}, false, false, {
    voices: {
      first: { complyWithGuidelines: { recommendationReason: 'BUSINESS_LOCATION_SUSPENDED' } },
      second: { verify: { hasPendingVerification: true } },
      third: { hasVoiceOfMerchant: true },
    },
    photos: {
      first: {
        locationAssociation: { category: 'PROFILE' },
        mediaFormat: 'PHOTO',
        thumbnailUrl: 'https://lh3.googleusercontent.com/p/synthetic-photo',
        sourceUrl: 'https://example.test/ignored-photo',
      },
      second: {
        locationAssociation: { category: 'LOGO' },
        googleUrl: 'https://lh3.googleusercontent.com.invalid/p/wrong-origin',
      },
    },
  });
  const r = await directoryRequest(x, ['locations/first', 'locations/second', 'locations/third']);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
  const data = await r.json();
  assert.deepEqual(data.cards.map(({ status, logoUrl, logoState }) => [status, logoUrl, logoState]), [
    ['suspended', 'https://lh3.googleusercontent.com/p/synthetic-photo', 'found'],
    ['verification_started', null, 'missing'],
    ['active', null, 'missing'],
  ]);
  assert.equal(data.mediaBlocked, false);
  assert(x.provider.calls.some((call) => call.url.endsWith('/accounts/test-account/locations/first/media/profile')));
  assert(!x.provider.calls.some((call) => call.url.includes('/locations/first/media?')));
});

test('directory tries listed logos when the fixed profile photo is missing', async () => {
  const x = await signedSession({}, false, false, {
    photoPages: {
      listed: {
        first: {
          mediaItems: [
            { mediaFormat: 'PHOTO', locationAssociation: { category: 'COVER' }, googleUrl: 'https://lh3.googleusercontent.com/p/cover' },
            { mediaFormat: 'VIDEO', locationAssociation: { category: 'LOGO' }, thumbnailUrl: 'https://lh3.googleusercontent.com/p/video-thumb' },
          ],
          nextPageToken: 'second',
        },
        second: {
          mediaItems: [
            { mediaFormat: 'PHOTO', locationAssociation: { category: 'LOGO' }, googleUrl: 'https://lh3.googleusercontent.com/p/brand' },
          ],
        },
      },
    },
  });
  const data = await (await directoryRequest(x, ['locations/listed', 'locations/other'])).json();
  assert.equal(data.cards[0].logoSource, 'google');
  assert.equal(data.cards[0].logoUrl, 'https://lh3.googleusercontent.com/p/brand');
  assert.equal(data.cards[1].logoSource, 'marsad');
  assert.equal(data.cards[1].logoUrl, null);
  assert(x.provider.calls.some((call) => call.url.includes('/locations/listed/media?pageSize=100&pageToken=second')));
});

test('a blocked media service leaves directory statuses available and supports status-only reading', async () => {
  const x = await signedSession({}, false, false, { mediaDisabled: true });
  const r = await directoryRequest(x, ['locations/test-location']);
  assert.equal(r.status, 200);
  const data = await r.json();
  assert.equal(data.cards[0].status, 'review');
  assert.equal(data.cards[0].logoState, 'unavailable');
  assert.equal(data.mediaBlocked, true);
  assert(!JSON.stringify(data).includes('private provider data'));
  const before = x.provider.calls.length;
  const statusOnly = await directoryRequest(x, ['locations/test-location'], '0');
  assert.equal((await statusOnly.json()).cards[0].status, 'review');
  assert.equal(x.provider.calls.length, before + 1);
  assert(x.provider.calls.at(-1).url.endsWith('/VoiceOfMerchantState'));
});

test('invalid directory batches fail before any Google fan-out', async () => {
  const x = await signedSession();
  const before = x.provider.calls.length;
  for (const invalid of [
    [],
    ['locations/a', 'locations/a'],
    ['locations/../profiles'],
    Array.from({ length: 7 }, (_, index) => `locations/item-${index}`),
  ]) assert.equal((await directoryRequest(x, invalid)).status, 400);
  assert.equal((await directoryRequest(x, ['locations/a'], '1', { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal(x.provider.calls.length, before);
});

function dailyFixture() {
  return {
    multiDailyMetricTimeSeries: [
      {
        dailyMetricTimeSeries: DAILY_METRICS.map((dailyMetric, i) => ({
          dailyMetric,
          timeSeries: {
            datedValues: [
              {
                date: { year: 2026, month: 10, day: 11 },
                ...(dailyMetric === 'BUSINESS_BOOKINGS' ? {} : { value: String(i + 1) }),
              },
            ],
          },
        })),
      },
    ],
  };
}
const performanceRequest = (x, action = 'performance', params = '') =>
  x.handler(
    new Request(`${origin}/api/google-business/?action=${action}&location=locations/test-location${params}`, {
      headers: { cookie: x.jar },
    }),
  );
test('Performance uses the configured GET metrics and a server-owned 90-day Riyadh range', async () => {
  const x = await signedSession(),
    before = x.provider.calls.length,
    r = await performanceRequest(x, 'performance', '&days=90'),
    data = await r.json();
  assert.equal(r.status, 200);
  assert.equal(x.provider.calls.length, before + 1);
  const call = x.provider.calls.at(-1),
    url = new URL(call.url);
  assert.equal(call.method, 'GET');
  assert.equal(call.body, undefined);
  assert.equal(url.hostname, 'businessprofileperformance.googleapis.com');
  assert(url.pathname.endsWith(':fetchMultiDailyMetricsTimeSeries'));
  assert.deepEqual(url.searchParams.getAll('dailyMetrics'), DAILY_METRICS);
  assert.equal(data.rangeStart, '2026-07-14');
  assert.equal(data.rangeEnd, '2026-10-11');
  assert.equal(url.searchParams.get('dailyRange.start_date.year'), '2026');
  assert.equal(url.searchParams.get('dailyRange.start_date.month'), '7');
  assert.equal(url.searchParams.get('dailyRange.start_date.day'), '14');
  assert.equal(url.searchParams.get('dailyRange.end_date.day'), '11');
  assert.equal(data.syncedAt, new Date(instant).toISOString());
  assert.equal(data.observations.length, 1, 'absent days are not manufactured');
  assert.equal(
    data.observations[0].metrics.BUSINESS_BOOKINGS,
    0,
    'only an existing point with no value means zero',
  );
  assert.equal(data.observations[0].date, '2026-10-11');
  assert.equal(data.observations[0].metrics.MESSAGING_CLICKS, 6);
  assert(!JSON.stringify(data).includes('SYNTHETIC_ACCESS_TOKEN'));
  assert(!JSON.stringify(data).includes(env.GBP_GOOGLE_CLIENT_SECRET));
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
  assert.equal(r.headers.get('vercel-cdn-cache-control'), 'no-store');
});
test('Riyadh range handles midnight, year transitions and leap days', () => {
  assert.deepEqual(performanceRange(Date.parse('2025-12-31T21:30:00Z')), {
    rangeStart: '2025-10-03',
    rangeEnd: '2025-12-31',
  });
  assert.equal(performanceRange(Date.parse('2024-03-01T00:00:00Z')).rangeEnd, '2024-02-29');
});
test('keyword calendar uses the server clock and picks the latest fully closed month', async () => {
  const calendar = keywordCalendar(Date.parse('2026-11-30T21:00:00Z'));
  assert.deepEqual(calendar, {
    months: ['2026-11-01', '2026-10-01', '2026-09-01'],
    reportingMonth: '2026-12',
    selected: '2026-11-01',
  });
  const beforeMidnight = keywordCalendar(Date.parse('2026-11-30T20:59:59Z'));
  assert.equal(beforeMidnight.reportingMonth, '2026-11');
  assert.equal(beforeMidnight.selected, '2026-10-01');
  const x = await signedSession();
  const session = await x.handler(
    new Request(`${origin}/api/google-business/?action=session`, { headers: { cookie: x.jar } }),
  );
  assert.deepEqual((await session.json()).keywordCalendar, keywordCalendar(instant));
});
test('each daily period reads only closed dates in Riyadh', async () => {
  const fixture = await signedSession();
  for (const [days, start] of [
    [7, '2026-10-05'],
    [30, '2026-09-12'],
    [90, '2026-07-14'],
  ]) {
    const response = await performanceRequest(fixture, 'performance', `&days=${days}`);
    assert.equal(response.status, 200);
    const report = await response.json();
    assert.equal(report.rangeStart, start);
    assert.equal(report.rangeEnd, '2026-10-11');
  }
  const before = fixture.provider.calls.length;
  const bad = await performanceRequest(fixture, 'performance', '&days=31');
  assert.equal(bad.status, 400);
  assert.equal(fixture.provider.calls.length, before);
});
test('missing dates and metrics remain absent while reported omitted values remain zero', async () => {
  const dailyResponse = dailyFixture();
  const series = dailyResponse.multiDailyMetricTimeSeries[0].dailyMetricTimeSeries;
  series.find((row) => row.dailyMetric === 'CALL_CLICKS').timeSeries.datedValues = [];
  series.splice(
    series.findIndex((row) => row.dailyMetric === 'MESSAGING_CLICKS'),
    1,
  );
  const fixture = await signedSession({}, false, false, { dailyResponse });
  const response = await performanceRequest(fixture);
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.equal(report.observations.length, 1);
  assert.equal(report.observations[0].metrics.BUSINESS_BOOKINGS, 0);
  assert.equal(report.observations[0].metrics.CALL_CLICKS, undefined);
  assert.equal(report.observations[0].metrics.MESSAGING_CLICKS, undefined);
  assert.equal(report.coverage.expectedDays, 30);
  assert.equal(report.coverage.reportedDays, 1);
  assert.equal(report.coverage.latestDay, '2026-10-11');
  assert.deepEqual(report.coverage.metrics.CALL_CLICKS, { availableDays: 0, total: null, latestDay: null });
  assert.deepEqual(report.coverage.metrics.BUSINESS_BOOKINGS, {
    availableDays: 1, total: '0', latestDay: '2026-10-11',
  });
  assert.deepEqual(report.coverage.metrics.impressions, {
    availableDays: 1, total: '10', latestDay: '2026-10-11',
  });
});

test('totals retain integer precision and combined impressions require all four counts on the same day', () => {
  const dates = { rangeStart: '2026-10-10', rangeEnd: '2026-10-11' };
  const max = Number.MAX_SAFE_INTEGER;
  const observations = [
    { date: dates.rangeStart, metrics: {
      CALL_CLICKS: max,
      BUSINESS_IMPRESSIONS_DESKTOP_SEARCH: 3,
      BUSINESS_IMPRESSIONS_MOBILE_SEARCH: 2,
      BUSINESS_IMPRESSIONS_DESKTOP_MAPS: 1,
    } },
    { date: dates.rangeEnd, metrics: {
      CALL_CLICKS: max,
      BUSINESS_IMPRESSIONS_MOBILE_MAPS: 0,
    } },
  ];
  const coverage = summarizePerformance(observations, dates);
  assert.equal(coverage.metrics.CALL_CLICKS.total, '18014398509481982');
  assert.equal(coverage.metrics.BUSINESS_IMPRESSIONS_MOBILE_MAPS.total, '0');
  assert.equal(coverage.metrics.impressions.total, null);
  assert.deepEqual(comparePerformance(coverage, coverage).CALL_CLICKS, { delta: '0', percentage: '0.0' });
});

function weekFixture(range, calls, prior = false) {
  const series = Object.entries({
    CALL_CLICKS: calls,
    MESSAGING_CLICKS: 1,
    BUSINESS_DIRECTION_REQUESTS: prior ? 0 : 4,
  }).map(([dailyMetric, value]) => {
    const datedValues = Array.from({ length: 7 }, (_, day) => {
      const [year, month, date] = new Date(Date.parse(range.rangeStart) + day * 86_400_000)
        .toISOString().slice(0, 10).split('-').map(Number);
      return { date: { year, month, day: date }, value: String(value) };
    });
    if (prior && dailyMetric === 'MESSAGING_CLICKS') datedValues.pop();
    return { dailyMetric, timeSeries: { datedValues } };
  });
  return { multiDailyMetricTimeSeries: [{ dailyMetricTimeSeries: series }] };
}

test('comparison uses adjacent non-overlapping weeks and withholds changes in incomplete metrics', async () => {
  const current = performanceRange(instant, 7);
  const previous = performanceRange(instant, 7, 7);
  const x = await signedSession({}, false, false, {
    dailyResponse: weekFixture(current, 2),
    previousResponse: weekFixture(previous, 3, true),
  });
  const before = x.provider.calls.length;
  const r = await performanceRequest(x, 'performance', '&days=7&compare=1');
  assert.equal(r.status, 200);
  const data = await r.json();
  const { comparison } = data;
  assert.equal(data.rangeStart, '2026-10-05');
  assert.equal(data.rangeEnd, '2026-10-11');
  assert.equal(comparison.rangeStart, '2026-09-28');
  assert.equal(comparison.rangeEnd, '2026-10-04');
  assert.deepEqual(comparison.changes.CALL_CLICKS, { delta: '-7', percentage: '-33.3' });
  assert.equal(comparison.coverage.metrics.MESSAGING_CLICKS.availableDays, 6);
  assert.deepEqual(comparison.changes.MESSAGING_CLICKS, { delta: null, percentage: null });
  assert.deepEqual(comparison.changes.BUSINESS_DIRECTION_REQUESTS, { delta: '28', percentage: null });
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
  assert.equal(comparison.observations.length, 7);
  assert.equal(comparison.observations[0].date, '2026-09-28');
  assert.equal(comparison.observations.at(-1).date, '2026-10-04');
  assert.equal(comparison.observations.at(-1).metrics.CALL_CLICKS, 3);
  assert.equal(comparison.observations.at(-1).metrics.MESSAGING_CLICKS, undefined);
  const calls = x.provider.calls.slice(before);
  assert.equal(calls.length, 2);
  for (const call of calls) {
    assert.equal(call.method, 'GET');
    assert.equal(new URL(call.url).pathname, '/v1/locations/test-location:fetchMultiDailyMetricsTimeSeries');
  }
  assert.equal((await performanceRequest(x, 'performance', '&days=7&compare=bad')).status, 400);
  assert.equal(x.provider.calls.length, before + 2);
});

test('a failed comparison leaves the current report and marks the previous read as unavailable', async () => {
  const x = await signedSession({}, false, false, { previousError: 429 });
  const r = await performanceRequest(x, 'performance', '&days=7&compare=1');
  assert.equal(r.status, 200);
  const data = await r.json();
  assert.equal(data.coverage.metrics.CALL_CLICKS.total, '5');
  assert.equal(data.comparison.providerStatus, 429);
  assert.equal(data.comparison.observations, undefined);
  assert.equal(data.comparison.coverage, undefined);
  assert.equal(data.comparison.changes, undefined);
  assert(!JSON.stringify(data).includes('SYNTHETIC_ACCESS_TOKEN'));
});
test('monthly export preserves exact zero, threshold and page cursor without summing them', async () => {
  const x = await signedSession(),
    r = await performanceRequest(
      x,
      'keywords',
      '&reportMonth=2026-09-01&pageToken=' + encodeURIComponent('cursor/+=? &'),
    );
  assert.equal(r.status, 200);
  const data = await r.json(),
    call = x.provider.calls.at(-1),
    url = new URL(call.url);
  assert.equal(call.method, 'GET');
  assert.equal(url.searchParams.get('monthlyRange.start_month.year'), '2026');
  assert.equal(url.searchParams.get('monthlyRange.end_month.month'), '9');
  assert.equal(url.searchParams.get('pageSize'), '100');
  assert.equal(url.searchParams.get('pageToken'), 'cursor/+=? &');
  assert.equal(data.reportMonth, '2026-09-01');
  assert.equal(data.rows.length, 2);
  assert.equal(data.rows[0].impressions, 0);
  assert.equal(data.rows[1].below, 15);
  assert.equal(data.nextPageToken, 'synthetic-next');
  assert.equal(data.location, 'locations/test-location');
  assert(!JSON.stringify(data).includes('SYNTHETIC_ACCESS_TOKEN'));
});
test('invalid months, path injection, huge cursors and mutation methods never reach Google', async () => {
  const x = await signedSession(),
    before = x.provider.calls.length;
  for (const month of ['', '2026-13-01', '2026-06-01', '2026-11-01', '2026-09-02', 'https://evil.test'])
    assert.equal(
      (await performanceRequest(x, 'keywords', '&reportMonth=' + encodeURIComponent(month))).status,
      400,
    );
  assert.equal(
    (await performanceRequest(x, 'keywords', '&reportMonth=2026-09-01&pageToken=' + 'x'.repeat(2049))).status,
    400,
  );
  const bad = new Request(
    `${origin}/api/google-business/?action=performance&location=locations%2F123%2F..%2Fother`,
    { headers: { cookie: x.jar } },
  );
  assert.equal((await x.handler(bad)).status, 400);
  for (const action of ['performance', 'keywords'])
    assert.equal(
      (
        await x.handler(
          new Request(`${origin}/api/google-business/?action=${action}&location=locations/test-location`, {
            method: 'POST',
            headers: { cookie: x.jar },
          }),
        )
      ).status,
      405,
    );
  assert.equal(x.provider.calls.length, before);
});
test('duplicate, null and invalid daily observations fail instead of becoming zeros', async () => {
  const edits = [
    (s) => s.push(s[0]),
    (s) => (s[0].timeSeries.datedValues[0].value = null),
    (s) => (s[0].timeSeries.datedValues[0].value = '-1'),
    (s) => (s[0].timeSeries.datedValues[0].value = '9007199254740992'),
    (s) => (s[0].timeSeries.datedValues[0].date.day = 99),
    (s) => s[0].timeSeries.datedValues.push(s[0].timeSeries.datedValues[0]),
    (s) => (s[0].dailySubEntityType = { dayOfWeek: 'MONDAY' }),
  ];
  for (const edit of edits) {
    const dailyResponse = dailyFixture();
    edit(dailyResponse.multiDailyMetricTimeSeries[0].dailyMetricTimeSeries);
    const x = await signedSession({}, false, false, { dailyResponse });
    const r = await performanceRequest(x);
    assert.equal(r.status, 502);
    assert.equal((await r.json()).error, 'GOOGLE_INCOMPLETE_PERFORMANCE');
  }
});
test('provider failures retain status categories without leaking payloads or exporting zeros', async () => {
  for (const status of [401, 403, 429, 503]) {
    const x = await signedSession({}, false, false, { performanceError: status }),
      r = await performanceRequest(x),
      data = await r.json();
    assert.equal(r.status, 502);
    assert.equal(data.providerStatus, status);
    assert.equal(data.reason, 'SERVICE_DISABLED');
    assert.equal(data.observations, undefined);
    assert(!JSON.stringify(data).includes('SYNTHETIC_ACCESS_TOKEN'));
  }
});
test('empty keyword pages remain empty; ambiguous counts and error-shaped bodies are rejected', async () => {
  const x = await signedSession({}, false, false, { keywordResponse: {} }),
    r = await performanceRequest(x, 'keywords', '&reportMonth=2026-09-01');
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).rows, []);
  for (const keywordResponse of [
    { searchKeywordsCounts: null },
    { error: { code: 403 } },
    { searchKeywordsCounts: [{ searchKeyword: 'bad', insightsValue: { value: '0', threshold: '15' } }] },
    { searchKeywordsCounts: [{ searchKeyword: 'bad', insightsValue: { threshold: '0' } }] },
    { searchKeywordsCounts: [{ searchKeyword: 'bad', insightsValue: { value: null } }] },
  ]) {
    const y = await signedSession({}, false, false, { keywordResponse }),
      bad = await performanceRequest(y, 'keywords', '&reportMonth=2026-09-01');
    assert.equal(bad.status, 502);
    assert.equal((await bad.json()).error, 'GOOGLE_INCOMPLETE_PERFORMANCE');
  }
});

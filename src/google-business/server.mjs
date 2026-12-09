import {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
  createPublicKey,
  verify,
  timingSafeEqual,
} from 'node:crypto';
import {
  DAILY_METRICS,
  performanceRange,
  keywordCalendar,
  keywordMonth,
  readDaily,
  readKeywords,
  summarizePerformance,
  comparePerformance,
} from './performance.mjs';
import { apiPath, dashboardPath, dashboardSection, dashboardUrl } from './paths.mjs';
import { renderGoogleBusinessAdmin } from './page.mjs';
import { directoryCards, directoryCardDetails } from './directory.mjs';
import { VERIFICATIONS, businessOpenStatus, merchantStatus } from './verification.mjs';
import { createMarsadGoogleConnection, isMarsadOwner, MarsadGoogleError } from './marsad-connection.mjs';
import { createMarsadInbox } from './marsad-inbox.mjs';
import { ConflictError } from '../marsad/private-store.mjs';
import {
  REVIEWS_API, BUSINESS_INFORMATION_API, REVIEW_PAGE_SIZE, OPERATIONS_READ_MASK,
  OperationsError, readReviewsPage, compareGoogleUpdates, createOperationsLimiter, retryAfterSeconds, readOperationsJson,
} from './operations.mjs';

const SESSION = '__Host-eslam_gbp';
const FLOW = '__Host-eslam_gbp_flow';
const SCOPE = 'https://www.googleapis.com/auth/business.manage';
const ORIGIN = 'https://www.eslam-elshikh.com';
const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN = 'https://oauth2.googleapis.com/token';
const KEYS = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_HOSTS = new Set([
  'oauth2.googleapis.com',
  'www.googleapis.com',
  'mybusinessaccountmanagement.googleapis.com',
  'mybusinessbusinessinformation.googleapis.com',
  'mybusiness.googleapis.com',
  'mybusinessverifications.googleapis.com',
  'businessprofileperformance.googleapis.com',
]);
const required = [
  'GBP_GOOGLE_CLIENT_ID',
  'GBP_GOOGLE_CLIENT_SECRET',
  'GBP_SESSION_SECRET',
  'GBP_ADMIN_EMAILS',
  'GBP_OAUTH_ENABLED',
];
const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

class AppError extends Error {
  constructor(code, status = 400, providerStatus, reason) {
    super(code);
    Object.assign(this, { code, status, providerStatus, reason });
  }
}

function googleReadError(error) {
  return {
    error: error.code || 'GOOGLE_API_ERROR',
    providerStatus: error.providerStatus,
    reason: error.reason,
  };
}

async function dailyReport(get, location, range) {
  const endpoint = new URL(
    `https://businessprofileperformance.googleapis.com/v1/${location}:fetchMultiDailyMetricsTimeSeries`,
  );
  for (const metric of DAILY_METRICS) endpoint.searchParams.append('dailyMetrics', metric);
  for (const [name, iso] of [
    ['start_date', range.rangeStart],
    ['end_date', range.rangeEnd],
  ]) {
    const [year, month, day] = iso.split('-').map(Number);
    endpoint.searchParams.set(`dailyRange.${name}.year`, String(year));
    endpoint.searchParams.set(`dailyRange.${name}.month`, String(month));
    endpoint.searchParams.set(`dailyRange.${name}.day`, String(day));
  }
  const data = await get(endpoint.href);
  try {
    const observations = readDaily(data, range);
    return { ...range, observations, coverage: summarizePerformance(observations, range) };
  } catch {
    throw new AppError('GOOGLE_INCOMPLETE_PERFORMANCE', 502);
  }
}
const equal = (a, b) => {
  const x = Buffer.from(String(a ?? '')),
    y = Buffer.from(String(b ?? ''));
  return x.length === y.length && timingSafeEqual(x, y);
};
const random = () => randomBytes(32).toString('base64url');
const cookie = (name, value, ttl) =>
  `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ttl}`;
const clear = (name) => cookie(name, '', 0);
function cookies(request) {
  return Object.fromEntries(
    (request.headers.get('cookie') ?? '')
      .split(';')
      .filter((x) => x.includes('='))
      .map((x) => {
        const i = x.indexOf('=');
        return [x.slice(0, i).trim(), x.slice(i + 1).trim()];
      }),
  );
}
function seal(value, key, aad) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad));
  const data = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  const result = [iv, data, cipher.getAuthTag()].map((x) => x.toString('base64url')).join('.');
  if (result.length > 3500) throw new AppError('SESSION_TOO_LARGE', 502);
  return result;
}
function unseal(value, key, aad, now) {
  try {
    if (typeof value !== 'string' || value.length > 3500) return null;
    const parts = value.split('.');
    if (parts.length !== 3) return null;
    const [iv, data, tag] = parts.map((x) => Buffer.from(x, 'base64url'));
    if (iv.length !== 12 || tag.length !== 16) return null;
    const cipher = createDecipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from(aad));
    cipher.setAuthTag(tag);
    const decoded = JSON.parse(Buffer.concat([cipher.update(data), cipher.final()]).toString('utf8'));
    return Number.isFinite(decoded.exp) && decoded.exp > now ? decoded : null;
  } catch {
    return null;
  }
}
function settings(env) {
  const origin = env.GBP_APP_ORIGIN || ORIGIN;
  const emails = (env.GBP_ADMIN_EMAILS || '')
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
  const missing = required.filter((x) => !env[x]?.trim());
  if (!['1', 'true'].includes(env.GBP_OAUTH_ENABLED ?? '') && !missing.includes('GBP_OAUTH_ENABLED'))
    missing.push('GBP_OAUTH_ENABLED');
  if ((env.GBP_SESSION_SECRET?.length ?? 0) < 43 && !missing.includes('GBP_SESSION_SECRET'))
    missing.push('GBP_SESSION_SECRET');
  if (!emails.length && !missing.includes('GBP_ADMIN_EMAILS')) missing.push('GBP_ADMIN_EMAILS');
  try {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.origin !== origin) missing.push('GBP_APP_ORIGIN');
  } catch {
    missing.push('GBP_APP_ORIGIN');
  }
  return {
    origin,
    emails,
    missing,
    configured: !missing.length,
    client: env.GBP_GOOGLE_CLIENT_ID,
    secret: env.GBP_GOOGLE_CLIENT_SECRET,
    key: createHash('sha256')
      .update(env.GBP_SESSION_SECRET || 'disabled')
      .digest(),
  };
}
function response(body, status = 200, extra = {}) {
  const headers = new Headers({ ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8' });
  for (const [key, value] of Object.entries(extra)) {
    for (const item of Array.isArray(value) ? value : [value]) headers.append(key, item);
  }
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}

function returnToMarsad(cookies, outcome = '') {
  const path = outcome ? '/marsad/?auth=' + encodeURIComponent(outcome) : '/marsad/';
  const headers = new Headers({
    ...privateHeaders,
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  });
  for (const value of cookies) headers.append('Set-Cookie', value);
  // A same-site document starts a new navigation so Marsad can receive its Strict owner cookie.
  return new Response(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${path}"><title>العودة إلى مرصد</title><a href="${path}">العودة إلى مرصد</a></html>`, { headers });
}
function resource(value, prefix) {
  if (!new RegExp(`^${prefix}/[A-Za-z0-9_-]{1,150}$`).test(value ?? ''))
    throw new AppError('INVALID_RESOURCE', 400);
  return value;
}
function csrf(request, session, origin) {
  if (request.headers.get('origin') !== origin || !equal(request.headers.get('x-gbp-csrf'), session.csrf))
    throw new AppError('CSRF_REJECTED', 403);
}
function pageToken(url) {
  const token = url.searchParams.get('pageToken');
  if (token && token.length > 2048) throw new AppError('INVALID_PAGE_TOKEN');
  return token;
}

function verificationResponse(data, field) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.error ||
      (data[field] !== undefined && (!Array.isArray(data[field]) ||
        data[field].some((row) => !row || typeof row !== 'object' || Array.isArray(row))))) {
    throw new AppError('GOOGLE_INVALID_VERIFICATION_RESPONSE', 502);
  }
  return data[field] ?? [];
}

async function readVerificationPage(get, location, token) {
  const endpoint = new URL(`${VERIFICATIONS}/${location}/verifications`);
  endpoint.searchParams.set('pageSize', '100');
  if (token) endpoint.searchParams.set('pageToken', token);
  const data = await get(endpoint.href);
  return {
    verifications: verificationResponse(data, 'verifications'),
    nextPageToken: typeof data.nextPageToken === 'string' && data.nextPageToken.length <= 2048
      ? data.nextPageToken || null
      : null,
  };
}

async function optionInput(request) {
  // Addresses stay in a bounded POST body, never in URLs, sessions or logs.
  const limit = 8192;
  if (Number(request.headers.get('content-length')) > limit)
    throw new AppError('OPTION_REQUEST_TOO_LARGE', 413);
  let body = '';
  if (request.body) {
    const reader = request.body.getReader(),
      chunks = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) {
          await reader.cancel();
          throw new AppError('OPTION_REQUEST_TOO_LARGE', 413);
        }
        chunks.push(value);
      }
      body = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError('INVALID_OPTION_REQUEST');
    } finally {
      reader.releaseLock();
    }
  }
  if (!body) return { languages: ['ar'], address: null };
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    throw new AppError('INVALID_OPTION_REQUEST');
  let input;
  try {
    input = JSON.parse(body);
  } catch {
    throw new AppError('INVALID_OPTION_REQUEST');
  }
  if (
    !input ||
    Array.isArray(input) ||
    typeof input !== 'object' ||
    Object.keys(input).some((key) => !['languages', 'verificationAddress', 'addressConfirmed'].includes(key))
  )
    throw new AppError('INVALID_OPTION_REQUEST');
  const languages = input.languages ?? ['ar'];
  if (
    !Array.isArray(languages) ||
    !languages.length ||
    languages.length > 2 ||
    languages.some((code) => !['ar', 'en'].includes(code))
  )
    throw new AppError('UNSUPPORTED_LANGUAGE');
  let address = null;
  if (input.verificationAddress !== undefined) {
    if (input.addressConfirmed !== true) throw new AppError('ADDRESS_CONFIRMATION_REQUIRED');
    const a = input.verificationAddress;
    if (
      !a ||
      typeof a !== 'object' ||
      Array.isArray(a) ||
      Object.keys(a).some(
        (key) =>
          !['regionCode', 'administrativeArea', 'locality', 'postalCode', 'addressLines'].includes(key),
      )
    )
      throw new AppError('INVALID_VERIFICATION_ADDRESS');
    const text = (value, max = 120) =>
      typeof value === 'string' &&
      value.trim().length > 0 &&
      value.trim().length <= max &&
      !/[\u0000-\u001f\u007f-\u009f]/.test(value);
    if (
      a.regionCode !== 'SA' ||
      !text(a.administrativeArea) ||
      !text(a.locality) ||
      !Array.isArray(a.addressLines) ||
      !a.addressLines.length ||
      a.addressLines.length > 3 ||
      a.addressLines.some((line) => !text(line, 200)) ||
      (a.postalCode !== undefined && a.postalCode !== '' && !/^\d{5}$/.test(a.postalCode))
    )
      throw new AppError('INVALID_VERIFICATION_ADDRESS');
    address = {
      regionCode: 'SA',
      administrativeArea: a.administrativeArea.trim(),
      locality: a.locality.trim(),
      addressLines: a.addressLines.map((line) => line.trim()),
    };
    if (a.postalCode) address.postalCode = a.postalCode;
  }
  return { languages: [...new Set(languages)], address };
}

export function createHandler(env, fetcher = fetch, clock = () => Date.now(), { store } = {}) {
  const cfg = settings(env);
  const operationsLimiter = createOperationsLimiter(clock);
  const marsad = createMarsadGoogleConnection(env, cfg, fetcher, clock, store);
  const inbox = createMarsadInbox(marsad, clock);
  const redirectUri = `${cfg.origin}${apiPath}?action=callback`;
  const version = /^[a-f0-9]{7,64}$/.test(env.VERCEL_GIT_COMMIT_SHA ?? '')
    ? env.VERCEL_GIT_COMMIT_SHA.slice(0, 12)
    : '1';
  async function google(url, init = {}, bounded = false) {
    const target = new URL(url);
    if (target.protocol !== 'https:' || !GOOGLE_HOSTS.has(target.hostname))
      throw new AppError('INVALID_PROVIDER', 500);
    let result;
    try {
      const timeout = AbortSignal.timeout(12000);
      result = await fetcher(url, { ...init, redirect: 'error', signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
    } catch {
      throw new AppError('GOOGLE_UNREACHABLE', 502);
    }
    let data;
    try {
      data = bounded ? await readOperationsJson(result) : await result.json();
    } catch (error) {
      if (result.ok) throw error instanceof OperationsError ? error : new AppError('GOOGLE_INVALID_RESPONSE', 502);
      data = null;
    }
    if (!result.ok) {
      const details = data?.error?.details;
      const reason = Array.isArray(details)
        ? details.find((item) => typeof item?.reason === 'string')?.reason
        : undefined;
      const category = [reason, data?.error?.status].find((value) => /^[A-Z0-9_]{1,80}$/.test(value ?? ''));
      // Do not echo provider messages, tokens, authorization codes, or request URLs.
      const error = new AppError('GOOGLE_API_ERROR', 502, result.status, category);
      if (result.status === 429) error.retryAfter = retryAfterSeconds(result.headers.get('retry-after'), clock());
      throw error;
    }
    return data;
  }
  async function identity(idToken, nonce, now) {
    try {
      if (typeof idToken !== 'string' || idToken.length > 16000) throw 0;
      const parts = idToken.split('.');
      if (parts.length !== 3) throw 0;
      const header = JSON.parse(Buffer.from(parts[0], 'base64url'));
      const claims = JSON.parse(Buffer.from(parts[1], 'base64url'));
      if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw 0;
      const jwks = await google(KEYS);
      const jwk = jwks.keys?.find(
        (x) =>
          x.kid === header.kid &&
          x.kty === 'RSA' &&
          (!x.alg || x.alg === 'RS256') &&
          (!x.use || x.use === 'sig'),
      );
      if (
        !jwk ||
        !verify(
          'RSA-SHA256',
          Buffer.from(`${parts[0]}.${parts[1]}`),
          createPublicKey({ key: jwk, format: 'jwk' }),
          Buffer.from(parts[2], 'base64url'),
        )
      )
        throw 0;
      const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
      if (
        !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) ||
        !audience.includes(cfg.client)
      )
        throw 0;
      if ((claims.azp && claims.azp !== cfg.client) || (audience.length > 1 && claims.azp !== cfg.client))
        throw 0;
      if (
        !Number.isFinite(claims.exp) ||
        claims.exp * 1000 <= now ||
        !Number.isFinite(claims.iat) ||
        claims.iat * 1000 > now + 60000
      )
        throw 0;
      if (!equal(claims.nonce, nonce) || claims.email_verified !== true || typeof claims.sub !== 'string')
        throw 0;
      const email = String(claims.email ?? '').toLowerCase();
      if (!cfg.emails.includes(email)) throw new AppError('ADMIN_ACCOUNT_REQUIRED', 403);
      return { email, sub: claims.sub };
    } catch (e) {
      if (e instanceof AppError) throw e;
      throw new AppError('IDENTITY_REJECTED', 403);
    }
  }
  return async function handle(request) {
    const now = clock(),
      url = new URL(request.url);
    const dashboardRoute =
      url.pathname.startsWith(dashboardPath) || url.searchParams.get('route') === 'dashboard';
    const workspaceRequest = url.pathname.replace(/\/$/, '') === '/marsad/api/google' || url.searchParams.get('marsad') === '1';
    url.searchParams.delete('marsad');
    const action = dashboardRoute ? 'page'
      : url.pathname.replace(/\/$/, '') === '/api/marsad-google-sync' ? 'marsad-sync' : url.searchParams.get('action') || 'session';
    if (action === 'page' && ['GET', 'HEAD'].includes(request.method)) {
      const requestedSection = url.pathname.startsWith(dashboardPath)
        ? url.pathname.slice(dashboardPath.length).replace(/\/$/, '')
        : url.searchParams.get('section');
      const section = dashboardSection(requestedSection);
      if (!section) return response({ error: 'DASHBOARD_SECTION_NOT_FOUND' }, 404);
      return new Response(request.method === 'HEAD' ? null : renderGoogleBusinessAdmin(version, section), {
        headers: {
          ...privateHeaders,
          'Content-Type': 'text/html; charset=utf-8',
          'X-Frame-Options': 'DENY',
          'Content-Security-Policy':
            "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' https://*.googleusercontent.com https://*.ggpht.com",
        },
      });
    }
    const enabled = cfg.configured && url.origin === cfg.origin;
    const jar = cookies(request);
    let session = enabled ? unseal(jar[SESSION], cfg.key, `${cfg.origin}:session`, now) : null;
    if (
      session &&
      (!cfg.emails.includes(session.email) ||
        session.client !== cfg.client ||
        typeof session.access !== 'string' ||
        typeof session.csrf !== 'string')
    )
      session = null;
    const finish = (data, status = 200) => response(data, status);
    const loadInbox = (connection, manual = false) => {
      const signal = AbortSignal.timeout(18_000);
      const headers = { Authorization: 'Bearer ' + connection.access };
      return inbox.load(connection.id || null,
        endpoint => google(endpoint, { headers, signal }, true),
        (endpoint, query) => google(endpoint, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(query), signal }, true),
        manual);
    };
    let link = null;
    try {
      if (action === 'marsad-sync') {
        if (request.method !== 'GET') throw new AppError('METHOD_OR_ACTION_NOT_ALLOWED', 405);
        if (!marsad.enabled || env.VERCEL_ENV !== 'production' || (env.CRON_SECRET?.length ?? 0) < 32 ||
            !equal(request.headers.get('authorization'), 'Bearer ' + env.CRON_SECRET))
          throw new AppError('SIGN_IN_REQUIRED', 401);
        const saved = (await marsad.read()).data;
        await inbox.prune(saved?.refresh ? saved.id : null);
        const current = (await marsad.resolve()).data;
        if (!current?.refresh) return finish({ synced: false, reason: 'GOOGLE_RECONNECT_REQUIRED' });
        const loaded = await loadInbox(current);
        return finish({ synced: Boolean(loaded && !loaded.stale && !loaded.cacheUnavailable), checkedAt: loaded?.checkedAt ?? null });
      }
      if (workspaceRequest) {
        if (url.origin !== cfg.origin) throw new AppError('ORIGIN_REJECTED', 403);
        const site = request.headers.get('sec-fetch-site');
        if ((site && !['same-origin', 'none'].includes(site)) ||
            (request.headers.get('origin') && request.headers.get('origin') !== cfg.origin))
          throw new AppError('ORIGIN_REJECTED', 403);
        if (!(await isMarsadOwner(jar.marsad_owner, env.MARSAD_SESSION_SECRET)))
          throw new AppError('MARSAD_SIGN_IN_REQUIRED', 401);
        if (marsad.enabled) {
          link = (['login', 'logout'].includes(action) ? await marsad.read() : await marsad.resolve()).data;
          if (link) session = link.refresh ? link : null;
        }
      }
      if (action === 'session' && request.method === 'GET') {
        return finish({
          configured: enabled,
          connected: !!session,
          email: session?.email ?? null,
          csrf: session?.csrf ?? null,
          expiresAt: session ? new Date(session.exp).toISOString() : null,
          ...(workspaceRequest ? {
            persistent: Boolean(link?.refresh), persistenceAvailable: marsad.enabled,
            linkedEmail: link?.email ?? session?.email ?? marsad.preferredEmail,
            reconnectRequired: Boolean(link && !link.refresh),
          } : {}),
          ...(session ? { keywordCalendar: keywordCalendar(now) } : {}),
        });
      }
      if (!cfg.configured) throw new AppError('SETUP_REQUIRED', 503);
      if (url.origin !== cfg.origin) throw new AppError('ORIGIN_REJECTED', 403);
      if (action === 'login' && request.method === 'GET') {
        if (request.headers.get('sec-fetch-site') === 'cross-site') throw new AppError('CSRF_REJECTED', 403);
        const offline = workspaceRequest && marsad.enabled;
        const expectedEmail = offline ? (link?.email ?? session?.email ?? marsad.preferredEmail) : null;
        const flow = {
          state: random(),
          nonce: random(),
          verifier: random(),
          exp: now + 600000,
          section: dashboardSection(url.searchParams.get('section')),
          workspace: workspaceRequest || url.searchParams.get('workspace') === 'marsad' ? 'marsad' : undefined,
          offline,
          expectedEmail,
          expectedSubject: offline ? link?.sub ?? session?.sub : undefined,
        };
        const auth = new URL(AUTH);
        const params = {
          client_id: cfg.client,
          redirect_uri: redirectUri,
          response_type: 'code',
          scope: `openid email ${SCOPE}`,
          state: flow.state,
          nonce: flow.nonce,
          code_challenge: createHash('sha256').update(flow.verifier).digest('base64url'),
          code_challenge_method: 'S256',
          access_type: offline ? 'offline' : 'online',
          prompt: offline ? 'consent' : 'select_account',
          ...(expectedEmail ? { login_hint: expectedEmail } : {}),
        };
        for (const [k, v] of Object.entries(params)) auth.searchParams.set(k, v);
        return response(null, 302, {
          Location: auth.href,
          'Set-Cookie': cookie(FLOW, seal(flow, cfg.key, `${cfg.origin}:flow`), 600),
        });
      }
      if (action === 'callback' && request.method === 'GET') {
        const flow = unseal(jar[FLOW], cfg.key, `${cfg.origin}:flow`, now);
        if (!flow || !equal(url.searchParams.get('state'), flow.state))
          throw new AppError('OAUTH_STATE_REJECTED', 403);
        const workspace = flow.workspace === 'marsad';
        const returnPath = dashboardUrl(flow.section);
        if (url.searchParams.has('error')) {
          if (workspace) return returnToMarsad([clear(FLOW)], 'cancelled');
          return response(null, 303, {
            Location: `${returnPath}?auth=cancelled`,
            'Set-Cookie': clear(FLOW),
          });
        }
        const code = url.searchParams.get('code');
        if (!code || code.length > 4096) throw new AppError('OAUTH_CODE_MISSING', 400);
        const tokens = await google(TOKEN, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: cfg.client,
            client_secret: cfg.secret,
            code,
            code_verifier: flow.verifier,
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
          }),
        });
        const who = await identity(tokens.id_token, flow.nonce, now);
        if (flow.offline && ((flow.expectedEmail && flow.expectedEmail !== who.email) ||
            (flow.expectedSubject && flow.expectedSubject !== who.sub)))
          return returnToMarsad([clear(FLOW)], 'account-mismatch');
        if (
          typeof tokens.access_token !== 'string' ||
          tokens.token_type?.toLowerCase() !== 'bearer' ||
          !Number.isFinite(tokens.expires_in) ||
          tokens.expires_in < 60
        )
          throw new AppError('OAUTH_TOKEN_REJECTED', 403);
        if (typeof tokens.scope !== 'string' || !tokens.scope.split(' ').includes(SCOPE))
          throw new AppError('BUSINESS_SCOPE_REQUIRED', 403);
        const ttl = Math.min(3600, Math.floor(tokens.expires_in) - 30);
        const value = {
          ...who,
          client: cfg.client,
          access: tokens.access_token,
          csrf: random(),
          exp: now + ttl * 1000,
        };
        const cookies = [clear(FLOW), cookie(SESSION, seal(value, cfg.key, `${cfg.origin}:session`), ttl)];
        if (flow.offline && marsad.enabled) {
          try {
            const retained = await marsad.connect(who, value, tokens.refresh_token);
            return returnToMarsad(cookies, retained ? '' : 'offline-required');
          } catch (error) {
            if (error.code === 'MARSAD_GOOGLE_ACCOUNT_MISMATCH') return returnToMarsad([clear(FLOW)], 'account-mismatch');
            throw error;
          }
        }
        if (workspace) return returnToMarsad(cookies);
        return response(null, 303, { Location: returnPath, 'Set-Cookie': cookies });
      }
      if (!session) throw new AppError('SIGN_IN_REQUIRED', 401);
      const get = async (endpoint, bounded = false) => {
        const read = access => google(endpoint, { headers: { Authorization: 'Bearer ' + access } }, bounded);
        try {
          return await read(session.access);
        } catch (error) {
          if (!link?.refresh || error.providerStatus !== 401) throw error;
          const updated = (await marsad.resolve(session.access)).data;
          if (!updated?.refresh || updated.id !== link.id) throw new AppError('SIGN_IN_REQUIRED', 401);
          session = updated;
          return read(updated.access);
        }
      };
      if (action === 'logout' && request.method === 'POST') {
        csrf(request, session, cfg.origin);
        if (link?.refresh) {
          await marsad.disconnect(link.id);
          await inbox.prune(null);
        }
        return response({ connected: false }, 200, { 'Set-Cookie': clear(SESSION) });
      }
      if (action === 'marsad-inbox' && workspaceRequest && request.method === 'GET') {
        const data = await loadInbox(session, url.searchParams.get('refresh') === '1');
        if (!data) throw new AppError('SIGN_IN_REQUIRED', 401);
        return finish(data);
      }
      if (action === 'reviews' || action === 'google-updates') {
        if (request.method !== 'GET') throw new AppError('METHOD_OR_ACTION_NOT_ALLOWED', 405);
        // Lax cookies may accompany top-level navigation. Reject cross-origin initiators too.
        const origin = request.headers.get('origin');
        const site = request.headers.get('sec-fetch-site');
        if ((origin && origin !== cfg.origin) || (site && !['same-origin', 'none'].includes(site)))
          throw new AppError('ORIGIN_REJECTED', 403);
        const allowed = new Set(action === 'reviews' ? ['action', 'account', 'location', 'pageToken'] : ['action', 'location']);
        for (const key of url.searchParams.keys()) {
          if (!allowed.has(key) || url.searchParams.getAll(key).length !== 1)
            throw new AppError('INVALID_OPERATIONS_REQUEST');
        }
        const location = resource(url.searchParams.get('location'), 'locations');
        const account = action === 'reviews' ? resource(url.searchParams.get('account'), 'accounts') : null;
        const token = action === 'reviews' ? pageToken(url) : null;
        if (token && /[\u0000-\u001f\u007f]/.test(token)) throw new AppError('INVALID_PAGE_TOKEN');
        const release = operationsLimiter.reserve(session.sub || session.email, action, action === 'reviews' ? 1 : 2);
        const readOperation = (endpoint) => get(endpoint, true);
        try {
          let data;
          if (action === 'reviews') {
            const endpoint = new URL(`${REVIEWS_API}/${account}/${location}/reviews`);
            endpoint.searchParams.set('pageSize', String(REVIEW_PAGE_SIZE));
            endpoint.searchParams.set('orderBy', 'updateTime desc');
            if (token) endpoint.searchParams.set('pageToken', token);
            data = { account, ...readReviewsPage(await readOperation(endpoint.href), account, location) };
          } else {
            const merchantUrl = new URL(`${BUSINESS_INFORMATION_API}/${location}`);
            const updatedUrl = new URL(`${BUSINESS_INFORMATION_API}/${location}:getGoogleUpdated`);
            for (const endpoint of [merchantUrl, updatedUrl]) endpoint.searchParams.set('readMask', OPERATIONS_READ_MASK.join(','));
            // Both reads must succeed; a failed read is never an empty change set.
            const merchant = await readOperation(merchantUrl.href);
            const merchantReadAt = new Date(clock()).toISOString();
            const updated = await readOperation(updatedUrl.href);
            const googleReadAt = new Date(clock()).toISOString();
            data = { ...compareGoogleUpdates(merchant, updated, location), merchantReadAt, googleReadAt };
          }
          const checkedAt = new Date(clock()).toISOString();
          return finish({ ...data, location, checkedAt, writesEnabled: false,
            capability: { available: true, checkedAt, scope: 'business.manage' } });
        } catch (error) {
          if (error.providerStatus === 429) {
            operationsLimiter.pause(action, error.retryAfter);
            error.status = 429;
          }
          throw error;
        } finally { release(); }
      }
      if (action === 'accounts' && request.method === 'GET') {
        const endpoint = new URL('https://mybusinessaccountmanagement.googleapis.com/v1/accounts');
        endpoint.searchParams.set('pageSize', '20');
        const token = pageToken(url);
        if (token) endpoint.searchParams.set('pageToken', token);
        const data = await get(endpoint.href);
        return finish({
          accounts: (data.accounts ?? []).map((x) => ({
            name: x.name,
            accountName: x.accountName,
            type: x.type,
            role: x.role,
          })),
          nextPageToken: data.nextPageToken || null,
        });
      }
      if (action === 'locations' && request.method === 'GET') {
        const account = resource(url.searchParams.get('account'), 'accounts');
        const endpoint = new URL(
          `https://mybusinessbusinessinformation.googleapis.com/v1/${account}/locations`,
        );
        endpoint.searchParams.set('readMask', 'name,title,phoneNumbers,storefrontAddress,serviceArea,categories,openInfo');
        endpoint.searchParams.set('pageSize', '100');
        const token = pageToken(url);
        if (token) endpoint.searchParams.set('pageToken', token);
        const data = await get(endpoint.href);
        return finish({
          locations: await directoryCards(get, data.locations ?? []),
          nextPageToken: data.nextPageToken || null,
          checkedAt: new Date(clock()).toISOString(),
        });
      }
      if (action === 'directory-details' && request.method === 'GET') {
        if (request.headers.get('sec-fetch-site') === 'cross-site') throw new AppError('ORIGIN_REJECTED', 403);
        const account = resource(url.searchParams.get('account'), 'accounts');
        const names = url.searchParams.getAll('location');
        if (!names.length || names.length > 6 || new Set(names).size !== names.length)
          throw new AppError('INVALID_DIRECTORY_BATCH');
        const locations = names.map((name) => resource(name, 'locations'));
        const details = await directoryCardDetails(get, account, locations, url.searchParams.get('logos') !== '0');
        return finish({ ...details, checkedAt: new Date(clock()).toISOString() });
      }
      if (action === 'status' && request.method === 'GET') {
        const location = resource(url.searchParams.get('location'), 'locations');
        const [voice, history, opening] = await Promise.allSettled([
          get(`${VERIFICATIONS}/${location}/VoiceOfMerchantState`)
            .then((data) => ({ ...data, managementState: merchantStatus(data) })),
          readVerificationPage(get, location, null),
          get(`https://mybusinessbusinessinformation.googleapis.com/v1/${location}?readMask=openInfo`)
            .then((data) => ({ status: businessOpenStatus(data) })),
        ]);
        const expired = [voice, history, opening].find((result) =>
          result.status === 'rejected' && result.reason.providerStatus === 401);
        if (expired) throw expired.reason;
        const unpack = (r) => (r.status === 'fulfilled' ? { data: r.value } : googleReadError(r.reason));
        return finish({
          location,
          checkedAt: new Date(clock()).toISOString(),
          voice: unpack(voice),
          history: unpack(history),
          opening: unpack(opening),
        });
      }
      if (action === 'verification-history' && request.method === 'GET') {
        const location = resource(url.searchParams.get('location'), 'locations');
        return finish({ location, ...await readVerificationPage(get, location, pageToken(url)) });
      }
      if ((action === 'performance' || action === 'keywords') && request.method === 'GET') {
        const location = resource(url.searchParams.get('location'), 'locations');
        if (action === 'performance') {
          const days = url.searchParams.get('days') ?? '30';
          if (!['7', '30', '90'].includes(days)) throw new AppError('INVALID_PERFORMANCE_PERIOD');
          const period = Number(days);
          const range = performanceRange(now, period);
          const compare = url.searchParams.get('compare');
          if (compare === null) {
            const report = await dailyReport(get, location, range);
            return finish({ location, syncedAt: new Date(clock()).toISOString(), ...report });
          }
          if (compare !== '1') throw new AppError('INVALID_PERFORMANCE_COMPARISON');
          const previousRange = performanceRange(now, period, period);
          const [current, previous] = await Promise.allSettled([
            dailyReport(get, location, range),
            dailyReport(get, location, previousRange),
          ]);
          if (current.status === 'rejected') throw current.reason;
          const comparison =
            previous.status === 'fulfilled'
              ? {
                  ...previousRange,
                  observations: previous.value.observations,
                  coverage: previous.value.coverage,
                  changes: comparePerformance(current.value.coverage, previous.value.coverage),
                }
              : { ...previousRange, ...googleReadError(previous.reason) };
          return finish({ location, syncedAt: new Date(clock()).toISOString(), ...current.value, comparison });
        }
        let month;
        try {
          month = keywordMonth(url.searchParams.get('reportMonth'), performanceRange(now));
        } catch {
          throw new AppError('INVALID_PERFORMANCE_MONTH');
        }
        const token = pageToken(url),
          endpoint = new URL(
            `https://businessprofileperformance.googleapis.com/v1/${location}/searchkeywords/impressions/monthly`,
          );
        for (const name of ['start_month', 'end_month']) {
          endpoint.searchParams.set(`monthlyRange.${name}.year`, String(Number(month.slice(0, 4))));
          endpoint.searchParams.set(`monthlyRange.${name}.month`, String(Number(month.slice(5, 7))));
        }
        endpoint.searchParams.set('pageSize', '100');
        if (token) endpoint.searchParams.set('pageToken', token);
        const data = await get(endpoint.href);
        let rows;
        try {
          rows = readKeywords(data);
        } catch {
          throw new AppError('GOOGLE_INCOMPLETE_PERFORMANCE', 502);
        }
        return finish({
          location,
          syncedAt: new Date(clock()).toISOString(),
          reportMonth: month,
          rows,
          nextPageToken: data.nextPageToken ?? null,
        });
      }
      if (action === 'options' && request.method === 'POST') {
        csrf(request, session, cfg.origin);
        const location = resource(url.searchParams.get('location'), 'locations');
        const input = await optionInput(request);
        if (input.address) {
          const detail = await get(
            `https://mybusinessbusinessinformation.googleapis.com/v1/${location}?readMask=serviceArea`,
          );
          if (detail.serviceArea?.businessType !== 'CUSTOMER_LOCATION_ONLY')
            throw new AppError('CONTEXT_NOT_APPLICABLE');
          if (detail.serviceArea.regionCode !== 'SA') throw new AppError('CONTEXT_COUNTRY_NOT_SUPPORTED');
        }
        const settled = await Promise.allSettled(
          input.languages.map((languageCode) =>
            google(`${VERIFICATIONS}/${location}:fetchVerificationOptions`, {
              method: 'POST',
              headers: { Authorization: 'Bearer ' + session.access, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                languageCode,
                ...(input.address ? { context: { address: input.address } } : {}),
              }),
            }).then((data) => verificationResponse(data, 'options')),
          ),
        );
        const expired = settled.find((result) =>
          result.status === 'rejected' && result.reason.providerStatus === 401);
        if (expired) throw expired.reason;
        const results = settled.map((result, i) =>
          result.status === 'fulfilled'
            ? { languageCode: input.languages[i], options: result.value }
            : { languageCode: input.languages[i], ...googleReadError(result.reason) },
        );
        return finish({
          location,
          checkedAt: new Date(clock()).toISOString(),
          contextUsed: !!input.address,
          results,
          ...(results.length === 1 ? { options: results[0].options ?? [] } : {}),
        });
      }
      throw new AppError('METHOD_OR_ACTION_NOT_ALLOWED', 405);
    } catch (error) {
      const e = error instanceof AppError || error instanceof OperationsError || error instanceof MarsadGoogleError ? error
        : error instanceof ConflictError ? new AppError('MARSAD_GOOGLE_CONNECTION_CHANGED', 409) : new AppError('INTERNAL_ERROR', 500);
      // Log only operational categories, never authentication or provider payloads.
      if (e.status >= 500) console.error('GBP monitor:', e.code, e.providerStatus || '');
      return response(
        { error: e.code, providerStatus: e.providerStatus, reason: e.reason, ...(e.retryAfter ? { retryAfter: e.retryAfter } : {}) },
        e.status,
        { ...(action === 'callback' ? { 'Set-Cookie': [clear(FLOW), clear(SESSION)] } : {}), ...(e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {}) },
      );
    }
  };
}

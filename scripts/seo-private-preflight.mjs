import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { loadServiceAccount, getGoogleAccessToken } from './seo-control-center.mjs';
import { validateRegistry } from './seo-portfolio.mjs';

const READONLY = 'https://www.googleapis.com/auth/webmasters.readonly';
const TIMEOUT_MS = 8000;
const PROPERTY_ACCESS = new Set(['siteOwner', 'siteFullUser', 'siteRestrictedUser']);
const ALLOWED_SITES = new Map([
  ['eslam-elshikh', { origin: 'https://www.eslam-elshikh.com', property: 'sc-domain:eslam-elshikh.com' }],
  ['naqada-directory', { origin: 'https://naqada-directory.vercel.app', property: 'https://naqada-directory.vercel.app/' }],
]);

async function readRegistry() {
  const document = JSON.parse(await readFile(new URL('../ops/seo-control-center/sites.json', import.meta.url), 'utf8'));
  const sites = validateRegistry(document);
  if (sites.length !== ALLOWED_SITES.size || sites.some(site => {
    const allowed = ALLOWED_SITES.get(site.id);
    return !allowed || site.origin !== allowed.origin || site.property !== allowed.property;
  })) throw new Error('Unexpected preflight registry');
  return sites;
}

function authorized(header, secret) {
  if (typeof secret !== 'string' || secret.length < 32 || typeof header !== 'string' || header.length > 1024 || !header.startsWith('Bearer ')) return false;
  const digest = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(header.slice(7)), digest(secret));
}

function safeIdentity(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.iam\.gserviceaccount\.com$/.test(value) ? value : null;
}

function failure(error) {
  if (Number.isInteger(error?.status) && error.status >= 400 && error.status < 600) return { status: 'FAILED', httpStatus: error.status };
  return { status: error?.name === 'TimeoutError' ? 'TIMEOUT' : 'FAILED' };
}

const AUTHENTICATION_STAGES = Object.freeze({
  CREDENTIAL_FIELDS_INVALID: 'credentials',
  PRIVATE_KEY_PARSE_FAILED: 'key_parse',
  PRIVATE_KEY_TYPE_UNSUPPORTED: 'key_type',
  JWT_SIGNING_FAILED: 'signing',
  OAUTH_REJECTED: 'token_exchange',
  OAUTH_TRANSPORT_FAILED: 'token_transport',
  OAUTH_TIMEOUT: 'token_transport',
  OAUTH_RESPONSE_INVALID: 'token_response',
  OAUTH_TOKEN_INVALID: 'token_response',
});

function authenticationDiagnostic(error, account) {
  const code = typeof error?.authCode === 'string' && Object.hasOwn(AUTHENTICATION_STAGES, error.authCode) ? error.authCode : 'AUTHENTICATION_FAILED';
  const diagnostic = { ...failure(error), stage: AUTHENTICATION_STAGES[code] || 'unknown', code };
  if (code === 'PRIVATE_KEY_PARSE_FAILED' && typeof account?.private_key === 'string') {
    const key = account.private_key.trim();
    diagnostic.format = {
      hasPemBegin: /-----BEGIN (?:RSA )?PRIVATE KEY-----/.test(key),
      hasPemEnd: /-----END (?:RSA )?PRIVATE KEY-----/.test(key),
      hasLiteralNewlineEscape: key.includes('\\n'),
      hasOuterQuotes: (key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'")),
      startsWithObjectBrace: key.startsWith('{'),
    };
  }
  return diagnostic;
}

async function googleJson(fetcher, token, url, options = {}) {
  const response = await fetcher(url, {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  });
  if (!response.ok) { const error = new Error('Google request failed'); error.status = response.status; throw error; }
  const body = await response.json();
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid Google response');
  return body;
}

// This is a bounded read-only connection check, not a monitor run or indexing request.
export function createPreflightHandler({ env = process.env, fetcher = fetch, loadAccount = loadServiceAccount, exchangeToken = getGoogleAccessToken, registry = readRegistry } = {}) {
  return async function preflight(req, res) {
    const json = (status, body) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(body)); };
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('CDN-Cache-Control', 'no-store');
    res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Check access before touching the registry, credentials, network or storage.
    if (!authorized(req.headers?.authorization, env.SEO_MONITOR_TOKEN)) return json(401, { status: 'UNAUTHORIZED' });
    if (env.VERCEL_ENV !== 'production') return json(409, { status: 'PRODUCTION_REQUIRED' });
    if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return json(405, { status: 'METHOD_NOT_ALLOWED' }); }
    const url = new URL(req.url || '/', 'https://localhost');
    if ([...url.searchParams.keys()].some(key => key !== 'action') || url.searchParams.getAll('action').length > 1 || url.searchParams.get('action') !== 'preflight') return json(400, { status: 'PREFLIGHT_ONLY' });
    let account, sites;
    try { sites = await registry(); account = await loadAccount(env); }
    catch { return json(503, { status: 'CONFIGURATION_INVALID' }); }
    if (!account?.client_email || !account?.private_key) return json(503, { status: 'NOT_CONFIGURED' });
    const identity = safeIdentity(account.client_email);
    if (!identity) return json(503, { status: 'CONFIGURATION_INVALID' });
    let token;
    try { token = await exchangeToken(account, [READONLY], TIMEOUT_MS); }
    catch (error) { return json(502, { status: 'AUTH_FAILED', identity, authentication: authenticationDiagnostic(error, account) }); }
    const report = { status: 'READY', kind: 'connection_preflight', generatedAt: new Date().toISOString(), identity, scope: READONLY, inspectionLimitPerProperty: 1, indexingRequests: 0, sites: [] };
    let stop = false;
    for (const site of sites) {
      const item = { id: site.id, property: site.property, url: `${site.origin}/`, access: { status: 'NOT_ATTEMPTED' }, inspection: { status: 'NOT_ATTEMPTED' } };
      report.sites.push(item);
      if (stop) { report.status = 'INCOMPLETE'; continue; }
      try {
        const access = await googleJson(fetcher, token, `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site.property)}`);
        if (access.siteUrl !== site.property || !PROPERTY_ACCESS.has(access.permissionLevel)) throw new Error('Property access not confirmed');
        item.access = { status: 'CONFIRMED', permissionLevel: access.permissionLevel };
      } catch (error) {
        item.access = failure(error); report.status = 'INCOMPLETE';
        if ([401, 429].includes(error?.status)) stop = true;
        continue;
      }
      try {
        const body = await googleJson(fetcher, token, 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { method: 'POST', body: JSON.stringify({ inspectionUrl: item.url, siteUrl: site.property, languageCode: 'ar-SA' }) });
        const index = body.inspectionResult?.indexStatusResult;
        if (!index || !['VERDICT_UNSPECIFIED', 'PASS', 'PARTIAL', 'FAIL', 'NEUTRAL'].includes(index.verdict)) throw new Error('Inspection not confirmed');
        item.inspection = { status: 'READ', verdict: index.verdict };
      } catch (error) {
        item.inspection = failure(error); report.status = 'INCOMPLETE';
        if ([401, 429].includes(error?.status)) stop = true;
      }
    }
    return json(report.status === 'READY' ? 200 : 502, report);
  };
}

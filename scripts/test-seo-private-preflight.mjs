import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createPreflightHandler } from './seo-private-preflight.mjs';

const SECRET = 'fixture-monitor-bearer-only-for-unit-tests';
const IDENTITY = 'seo-monitor@fixture-project.iam.gserviceaccount.com';
const TOKEN = 'fixture-google-access-token-never-return';
const env = { SEO_MONITOR_TOKEN: SECRET, VERCEL_ENV: 'production' };
const sites = [
  { id: 'eslam-elshikh', origin: 'https://www.eslam-elshikh.com', property: 'sc-domain:eslam-elshikh.com' },
  { id: 'naqada-directory', origin: 'https://naqada-directory.vercel.app', property: 'https://naqada-directory.vercel.app/' },
];

async function invoke(handler, overrides = {}) {
  const req = { method: 'GET', url: '/api/seo-monitor/?action=preflight', headers: { authorization: `Bearer ${SECRET}` }, ...overrides };
  const result = { headers: {} };
  const res = { statusCode: 200, setHeader(key, value) { result.headers[key] = value; }, end(value) { result.status = this.statusCode; result.raw = value; result.body = JSON.parse(value); } };
  await handler(req, res);
  assert.equal(result.headers['Cache-Control'], 'private, no-store, max-age=0');
  assert.match(result.headers['X-Robots-Tag'], /noindex/);
  assert.ok(!result.raw.includes(SECRET));
  assert.ok(!result.raw.includes(TOKEN));
  assert.ok(!result.raw.includes('PRIVATE KEY'));
  return result;
}

function fixture(options = {}) {
  const calls = [], stages = [];
  const deps = {
    env: { ...env, ...options.env },
    registry: async () => { stages.push('registry'); return sites; },
    loadAccount: async () => { stages.push('account'); return { client_email: IDENTITY, private_key: 'PRIVATE KEY SHOULD NEVER ESCAPE' }; },
    exchangeToken: async (account, scopes, timeout) => {
      stages.push('token');
      assert.deepEqual(scopes, ['https://www.googleapis.com/auth/webmasters.readonly']);
      assert.equal(timeout, 8000);
      assert.equal(account.client_email, IDENTITY);
      if (options.authFailure) throw options.authFailure;
      return TOKEN;
    },
    fetcher: async (url, init = {}) => {
      const call = { url, init }; calls.push(call);
      assert.equal(init.redirect, 'error');
      assert.equal(init.headers.authorization, `Bearer ${TOKEN}`);
      if (options.intercept) { const response = options.intercept(call); if (response) return response; }
      if (url === 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect') return Response.json({ inspectionResult: { indexStatusResult: { verdict: 'NEUTRAL', coverageState: 'not indexed' } } });
      const site = sites.find(site => url === `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site.property)}`);
      assert.ok(site, 'No unrelated Google property or API may be requested');
      return Response.json({ siteUrl: site.property, permissionLevel: 'siteFullUser' });
    },
    ...options.deps,
  };
  return { handler: createPreflightHandler(deps), calls, stages };
}

test('unauthorized, missing-secret and preview requests make zero credential or network accesses', async () => {
  for (const config of [{ request: { headers: {} } }, { request: { headers: { authorization: 'Bearer wrong' } } }, { env: { SEO_MONITOR_TOKEN: '' } }, { env: { VERCEL_ENV: 'preview' } }]) {
    const f = fixture(config);
    const result = await invoke(f.handler, config.request);
    assert.equal(result.status, config.env?.VERCEL_ENV === 'preview' ? 409 : 401);
    assert.deepEqual(f.stages, []);
    assert.equal(f.calls.length, 0);
  }
});

test('preflight is explicit and refuses monitor runs, extra targets, duplicate actions, and writes', async () => {
  for (const request of [
    { url: '/api/seo-monitor/' },
    { url: '/api/seo-monitor/?action=run' },
    { url: '/api/seo-monitor/?action=preflight&property=https://attacker.invalid' },
    { url: '/api/seo-monitor/?action=preflight&action=preflight' },
    { method: 'POST' },
  ]) {
    const f = fixture();
    const result = await invoke(f.handler, request);
    assert.equal(result.status, request.method ? 405 : 400);
    assert.deepEqual(f.stages, []);
    assert.equal(f.calls.length, 0);
  }
});

test('two fixed properties are checked and inspected exactly once without equating read success to indexing', async () => {
  const f = fixture();
  const result = await invoke(f.handler);
  assert.equal(result.status, 200);
  assert.equal(result.body.status, 'READY');
  assert.equal(result.body.identity, IDENTITY);
  assert.equal(result.body.indexingRequests, 0);
  assert.equal(result.body.inspectionLimitPerProperty, 1);
  assert.equal(f.calls.length, 4);
  const inspections = f.calls.filter(call => call.init.method === 'POST');
  assert.deepEqual(inspections.map(call => JSON.parse(call.init.body)), sites.map(site => ({ inspectionUrl: `${site.origin}/`, siteUrl: site.property, languageCode: 'ar-SA' })));
  assert.ok(result.body.sites.every(site => site.access.status === 'CONFIRMED' && site.inspection.status === 'READ' && site.inspection.verdict === 'NEUTRAL'));
  assert.ok(!f.calls.some(call => call.init.method === 'PUT' || call.url.includes('indexing.googleapis.com')));
});

test('a property denial does not inspect that site or prevent the second permitted site', async () => {
  const f = fixture({ intercept: call => call.url.includes(encodeURIComponent(sites[0].property)) ? Response.json({ error: { message: `Do not expose ${TOKEN}` } }, { status: 403 }) : null });
  const result = await invoke(f.handler);
  assert.equal(result.status, 502);
  assert.equal(result.body.status, 'INCOMPLETE');
  assert.deepEqual(result.body.sites[0].access, { status: 'FAILED', httpStatus: 403 });
  assert.equal(result.body.sites[0].inspection.status, 'NOT_ATTEMPTED');
  assert.equal(result.body.sites[1].inspection.status, 'READ');
  assert.equal(f.calls.length, 3);
});

test('401 or 429 halts remaining Google checks and leaves truthful unattempted records', async () => {
  for (const status of [401, 429]) {
    const f = fixture({ intercept: () => Response.json({ error: 'private diagnostic' }, { status }) });
    const result = await invoke(f.handler);
    assert.equal(result.body.status, 'INCOMPLETE');
    assert.equal(result.body.sites[0].access.httpStatus, status);
    assert.equal(result.body.sites[1].access.status, 'NOT_ATTEMPTED');
    assert.equal(f.calls.length, 1);
  }
});

test('invalid Google responses and mismatched properties never produce successful coverage', async () => {
  for (const response of [() => new Response('not JSON'), () => Response.json([]), () => Response.json({ siteUrl: 'sc-domain:another.invalid', permissionLevel: 'siteOwner' })]) {
    const f = fixture({ intercept: response });
    const result = await invoke(f.handler);
    assert.equal(result.status, 502);
    assert.equal(result.body.status, 'INCOMPLETE');
    assert.ok(result.body.sites.every(site => site.inspection.status === 'NOT_ATTEMPTED'));
    assert.equal(f.calls.length, 2);
  }
  const f = fixture({ intercept: call => call.url.includes('urlInspection') ? Response.json({ inspectionResult: {} }) : null });
  const result = await invoke(f.handler);
  assert.ok(result.body.sites.every(site => site.inspection.status === 'FAILED'));
});

test('credential and OAuth failures expose only safe stage/status and service identity', async () => {
  const error = new Error(`PRIVATE KEY ${TOKEN}`); error.status = 400;
  const f = fixture({ authFailure: error });
  const result = await invoke(f.handler);
  assert.equal(result.status, 502);
  assert.equal(result.body.status, 'AUTH_FAILED');
  assert.equal(result.body.authentication.httpStatus, 400);
  assert.equal(f.calls.length, 0);
  for (const loadAccount of [async () => null, async () => { throw error; }, async () => ({ client_email: `bad\n${TOKEN}`, private_key: 'PRIVATE KEY' })]) {
    const g = fixture({ deps: { loadAccount } });
    const failed = await invoke(g.handler);
    assert.equal(failed.status, 503);
    assert.equal(g.calls.length, 0);
    assert.ok(!g.stages.includes('token'));
  }
});

test('authentication diagnostics allow only fixed codes and stages with bounded key-format booleans', async () => {
  const cases = [
    ['PRIVATE_KEY_PARSE_FAILED', 'key_parse'],
    ['PRIVATE_KEY_TYPE_UNSUPPORTED', 'key_type'],
    ['JWT_SIGNING_FAILED', 'signing'],
    ['OAUTH_TRANSPORT_FAILED', 'token_transport'],
    ['OAUTH_RESPONSE_INVALID', 'token_response'],
    ['OAUTH_REJECTED', 'token_exchange'],
  ];
  for (const [code, stage] of cases) {
    const error = new Error(`PRIVATE KEY ${TOKEN}`);
    error.authCode = code; error.cause = { message: TOKEN }; error.stack = TOKEN;
    const f = fixture({ authFailure: error });
    const result = await invoke(f.handler);
    assert.equal(result.body.authentication.code, code);
    assert.equal(result.body.authentication.stage, stage);
    assert.equal(f.calls.length, 0);
    if (code === 'PRIVATE_KEY_PARSE_FAILED') {
      const format = result.body.authentication.format;
      assert.deepEqual(Object.keys(format), ['hasPemBegin', 'hasPemEnd', 'hasLiteralNewlineEscape', 'hasOuterQuotes', 'startsWithObjectBrace']);
      assert.ok(Object.values(format).every(value => typeof value === 'boolean'));
    } else assert.equal(result.body.authentication.format, undefined);
  }
  const unknown = new Error(TOKEN); unknown.authCode = TOKEN;
  const f = fixture({ authFailure: unknown });
  const result = await invoke(f.handler);
  assert.equal(result.body.authentication.code, 'AUTHENTICATION_FAILED');
  assert.equal(result.body.authentication.stage, 'unknown');
});

test('the real signer classifies a locally invalid key before any Google request', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('No network allowed'); };
  try {
    const f = fixture({ deps: { exchangeToken: undefined } });
    const result = await invoke(f.handler);
    assert.equal(result.status, 502);
    assert.equal(result.body.authentication.code, 'PRIVATE_KEY_PARSE_FAILED');
    assert.equal(result.body.authentication.stage, 'key_parse');
    assert.equal(result.body.authentication.httpStatus, undefined);
    assert.equal(calls, 0);
    assert.equal(f.calls.length, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test('the shipped registry and Vercel configuration keep preflight isolated and unscheduled', async () => {
  const f = fixture({ deps: { registry: undefined } });
  const result = await invoke(f.handler);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.sites.map(site => site.property), sites.map(site => site.property));
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url)));
  assert.equal(config.functions['api/marsad.js'].maxDuration, 30);
  assert.equal(config.functions['api/seo-monitor.js'].maxDuration, 60);
  assert.equal(config.functions['api/seo-monitor.js'].includeFiles, 'ops/seo-control-center/sites.json');
  assert.ok(!(config.crons || []).some(cron => cron.path.includes('seo-monitor')));
});

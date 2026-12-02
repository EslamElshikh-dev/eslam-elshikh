import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyLinks, formatReport } from './check-link-results.mjs';
import { retryTransientLinks, validateRetryReport } from './retry-link-results.mjs';

const url = 'https://example.com/source';
const policy = { blocked403: [] };
const entry = (code, link = url) => ({ url: link, status: { code, text: code ? `${code} response` : 'Network error' } });
const fixture = entries => {
  const success = entries.filter(e => e.status.code >= 200 && e.status.code <= 299);
  const errors = entries.filter(e => !success.includes(e));
  return { total: entries.length, unique: new Set(entries.map(e => e.url)).size, successful: success.length, errors: errors.length, timeouts: 0, unknown: 0, unsupported: 0, excludes: 0, cached: 0, remaps: 0, detailed_stats: true, success_map: { inventory: success }, error_map: { inventory: errors }, timeout_map: {} };
};
const initial = (entries, p = policy) => classifyLinks(fixture([...entries, entry(200, 'https://example.com/healthy')]), p, 2);
const fresh = entries => ({ report: fixture(entries), exitCode: entries.every(e => e.status.code >= 200 && e.status.code <= 299) ? 0 : 2 });
const noWait = async () => {};

test('a transient failure recovers only after fresh 2xx evidence, with bounded backoff and source retention', async () => {
  const delays = [], rounds = [];
  const result = await retryTransientLinks(initial([entry(503), entry(503)]), {
    wait: async ms => delays.push(ms),
    check: async (urls, round) => { rounds.push({ urls, round }); return fresh([entry(round === 1 ? 503 : 200)]); }
  });
  assert.deepEqual(delays, [5000, 15000]);
  assert.deepEqual(rounds, [{ urls: [url], round: 1 }, { urls: [url], round: 2 }]);
  assert.equal(result.failed, false);
  assert.equal(result.failures.length, 0);
  assert.equal(result.recovered[0].occurrences, 2);
  assert.deepEqual([...result.recovered[0].sources], ['inventory']);
  assert.match(formatReport(fixture([entry(503)]), result), /503 → 503 → 200/);
});

test('persistent transient responses remain blocking after exactly two rounds', async () => {
  for (const code of [408, 429, 500, 502, 503, 504]) {
    let checks = 0;
    const result = await retryTransientLinks(initial([entry(code)]), { wait: noWait, check: async () => { checks++; return fresh([entry(code)]); } });
    assert.equal(checks, 2);
    assert.equal(result.failed, true);
    assert.equal(result.recovered.length, 0);
    assert.match(formatReport(fixture([entry(code)]), result), /Unresolved transient availability failures/);
  }
});

test('permanent and unclassified failures, reviewed blocks and non-HTTP URLs are never retried', async () => {
  let checks = 0;
  for (const code of [400, 401, 403, 404, 410, 501, 505, undefined]) {
    const result = await retryTransientLinks(initial([entry(code)]), { wait: noWait, check: async () => { checks++; } });
    assert.equal(result.failed, true);
  }
  const blocked = await retryTransientLinks(initial([entry(403)], { blocked403: [url] }), { wait: noWait, check: async () => { checks++; } });
  assert.equal(blocked.failed, false);
  assert.equal(blocked.blocked.length, 1);
  const file = await retryTransientLinks(initial([entry(503, 'file:///missing.html')]), { wait: noWait, check: async () => { checks++; } });
  assert.equal(file.failed, true);
  assert.equal(checks, 0);
});

test('a permanent response in mixed initial evidence cannot be overridden by a retry', async () => {
  let checks = 0;
  const result = await retryTransientLinks(initial([entry(503), entry(404)]), { wait: noWait, check: async () => { checks++; return fresh([entry(200)]); } });
  assert.equal(checks, 0);
  assert.equal(result.failed, true);
  assert.equal(result.failures.length, 2);
});

test('a retry that changes to 404, an authentication block or a network error stays blocking and stops', async () => {
  for (const code of [404, 410, 403, undefined]) {
    let checks = 0;
    const result = await retryTransientLinks(initial([entry(503)], { blocked403: [url] }), { wait: noWait, check: async () => { checks++; return fresh([entry(code)]); } });
    assert.equal(checks, 1);
    assert.equal(result.failed, true);
    assert.equal(result.failures[0].code, code);
    assert.equal(result.blocked.length, 0);
  }
});

test('a timeout in a retry cannot become a recovered link', async () => {
  const report = fixture([]);
  Object.assign(report, { total: 1, unique: 1, timeouts: 1, timeout_map: { inventory: [entry(undefined)] } });
  const result = await retryTransientLinks(initial([entry(503)]), { wait: noWait, check: async () => ({ report, exitCode: 2 }) });
  assert.equal(result.failed, true);
  assert.equal(result.recovered.length, 0);
});

test('initial timeout/unknown/unsupported counters remain blocking after HTTP recovery', async () => {
  for (const counter of ['timeouts', 'unknown', 'unsupported']) {
    const report = fixture([entry(503), entry(200, 'https://example.com/healthy')]);
    Object.assign(report, { [counter]: 1, total: 3, unique: 3 });
    const base = classifyLinks(report, policy, 2);
    const result = await retryTransientLinks(base, { wait: noWait, check: async () => fresh([entry(200)]) });
    assert.equal(result.failed, true, counter);
    assert.equal(result.unclassified, 1);
    assert.equal(result.recovered.length, 1);
  }
});

test('missing, stale, contradictory, substituted and truncated retry evidence fails closed', () => {
  const ok = fixture([entry(200)]);
  for (const report of [null, {}, { ...ok, total: 0 }, { ...ok, unique: 2 }, { ...ok, successful: 0 }, { ...ok, detailed_stats: false }, { ...ok, cached: 1 }, { ...ok, excludes: 1 }, { ...ok, remaps: 1 }, { ...ok, success_map: {} }, { ...ok, success_map: { x: null } }, { ...ok, success_map: { x: [entry(404)] } }, fixture([entry(200, `${url}?changed=1`)]), { ...ok, success_map: { x: [entry(200), entry(200)] } }]) {
    assert.throws(() => validateRetryReport(report, [url], 0));
  }
  assert.throws(() => validateRetryReport(ok, [url], 2));
  assert.throws(() => validateRetryReport(fixture([entry(503)]), [url], 0));
  for (const exit of [1, 3, '', null, undefined, false]) assert.throws(() => validateRetryReport(ok, [url], exit));
});

test('retry infrastructure errors never turn the gate green', async () => {
  const result = await retryTransientLinks(initial([entry(503)]), { wait: noWait, check: async () => { throw new Error('scanner unavailable'); } });
  assert.equal(result.failed, true);
  assert.equal(result.failures.length, 1);
  assert.match(result.retryError, /scanner unavailable/);
  assert.match(formatReport(fixture([entry(503)]), result), /quality gate remains failed/);
});

test('a wide outage has a bounded retry inventory and unselected failures stay visible', async () => {
  const entries = Array.from({ length: 51 }, (_, i) => entry(503, `https://example.com/${i}`));
  let checked = 0;
  const result = await retryTransientLinks(initial(entries), { wait: noWait, check: async urls => { checked += urls.length; return fresh(urls.map(u => entry(200, u))); } });
  assert.equal(checked, 50);
  assert.equal(result.retrySkipped, 1);
  assert.equal(result.failures.length, 1);
  assert.equal(result.recovered.length, 50);
  assert.equal(result.failed, true);
});

const h2 = (link = url) => ({ url: link, status: {
  text: `Network error: HTTP/2 protocol error. Server may not support HTTP/2 properly (error sending request for url (${link}))`,
  details: 'HTTP/2 protocol error. Server may not support HTTP/2 properly'
} });

test('explicit HTTP/2 errors use fresh HTTP/1.1 evidence on any host and retain source history', async () => {
  const calls = [];
  const result = await retryTransientLinks(initial([h2(), h2()]), {
    wait: noWait,
    check: async () => assert.fail('ordinary HTTP retry must not run'),
    checkHttp1: async (urls, round) => { calls.push({ urls, round }); return fresh([entry(200)]); }
  });
  assert.deepEqual(calls, [{ urls: [url], round: 1 }]);
  assert.equal(result.failed, false);
  assert.equal(result.recovered[0].occurrences, 2);
  assert.match(formatReport(fixture([h2()]), result), /HTTP\/1.1: 200/);
  assert.match(formatReport(fixture([h2()]), result), /HTTP\/2 protocol error/);
});

test('HTTP/2 fallback never masks terminal errors, TLS/DNS failures or reviewed blocks', async () => {
  for (const code of [403, 404, 410, 429, 503, undefined]) {
    let calls = 0;
    const result = await retryTransientLinks(initial([h2()], { blocked403: [url], blocked429: [url] }), {
      wait: noWait, checkHttp1: async () => { calls++; return fresh([entry(code)]); }
    });
    assert.equal(result.failed, true);
    assert.equal(result.recovered.length, 0);
    assert.equal(result.blocked.length, 0);
    assert.equal(calls, [429, 503].includes(code) ? 2 : 1);
  }
});

test('HTTP/2 to 503 to 200 shares the existing two-round budget', async () => {
  const rounds = [];
  const result = await retryTransientLinks(initial([h2()]), {
    wait: noWait, checkHttp1: async (_, round) => { rounds.push(round); return fresh([entry(round === 1 ? 503 : 200)]); }
  });
  assert.equal(result.failed, false);
  assert.deepEqual(rounds, [1, 2]);
});

test('503 changing to HTTP/2 switches transport in the next round only', async () => {
  const calls = [];
  const result = await retryTransientLinks(initial([entry(503)]), {
    wait: noWait,
    check: async (_, round) => { calls.push(['lychee', round]); return fresh([h2()]); },
    checkHttp1: async (_, round) => { calls.push(['http1', round]); return fresh([entry(200)]); }
  });
  assert.equal(result.failed, false);
  assert.deepEqual(calls, [['lychee', 1], ['http1', 2]]);
});

test('mixed HTTP/2 and other network diagnostics for the same URL remain blocking', async () => {
  for (const other of [entry(undefined), entry(404), entry(403), { url, status: { text: 'Network error: DNS failure' } }]) {
    const base = initial([h2(), other]);
    assert.equal(base.failures.length, 2);
    const result = await retryTransientLinks(base, { wait: noWait, check: async () => assert.fail('mixed evidence'), checkHttp1: async () => assert.fail('mixed evidence') });
    assert.equal(result.failed, true);
  }
});

test('generic network errors, URL text and incomplete HTTP/2 diagnostics do not qualify', async () => {
  for (const status of [
    { text: h2().status.text },
    { text: 'Network error: DNS failure', details: h2().status.details },
    { ...h2().status, code: 404 },
    { text: `Network error for https://example.com/HTTP/2 protocol error` }
  ]) {
    const result = await retryTransientLinks(initial([{ url, status }]), { wait: noWait, checkHttp1: async () => assert.fail('overbroad fallback') });
    assert.equal(result.failed, true);
  }
});

test('HTTP/2 and HTTP statuses share one 50-URL budget', async () => {
  const entries = Array.from({ length: 51 }, (_, i) => i % 2 ? entry(503, `https://example.com/${i}`) : h2(`https://example.com/${i}`));
  const checked = [];
  const check = async urls => { checked.push(...urls); return fresh(urls.map(u => entry(200, u))); };
  const result = await retryTransientLinks(initial(entries), { wait: noWait, check, checkHttp1: check });
  assert.equal(checked.length, 50);
  assert.equal(new Set(checked).size, 50);
  assert.equal(result.retrySkipped, 1);
  assert.equal(result.failed, true);
});

test('missing or malformed HTTP/1.1 evidence fails closed', async () => {
  for (const checkHttp1 of [async () => { throw new Error('curl unavailable'); }, async () => fresh([entry(200, url + '?substituted=1')])]) {
    const result = await retryTransientLinks(initial([h2()]), { wait: noWait, checkHttp1 });
    assert.equal(result.failed, true);
    assert.equal(result.recovered.length, 0);
    assert.ok(result.retryError);
  }
});

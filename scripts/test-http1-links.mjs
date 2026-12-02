import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createServer as createTlsServer } from 'node:tls';
import { promisify } from 'node:util';
import { checkWithHttp1, validateHttp1Response } from './retry-http1-links.mjs';
import { retryTransientLinks, validateRetryReport } from './retry-link-results.mjs';
import { classifyLinks } from './check-link-results.mjs';

const url = 'https://example.com/original';
const raw = { url, url_effective: url, exitcode: 0, http_code: 200, http_version: '1.1', num_redirects: 0, ssl_verify_result: 0 };

test('HTTP/1.1 success requires complete terminal evidence for the requested URL', () => {
  assert.equal(validateHttp1Response(raw, url, 0).code, 200);
  for (const change of [
    { url: url + '?changed=1' }, { exitcode: 1 }, { http_version: '2' },
    { ssl_verify_result: 60 }, { url_effective: 'http://example.com/' },
    { url_effective: 'file:///tmp/substituted' }, { num_redirects: 11 },
    { http_code: 0 }, { http_code: '200' }, { http_code: undefined }
  ]) assert.throws(() => validateHttp1Response({ ...raw, ...change }, url, 0));
  assert.throws(() => validateHttp1Response(null, url, 0));
});

test('curl zero exit is not an HTTP success; partial transfers and TLS errors cannot inherit 200', () => {
  for (const code of [403, 404, 410, 429, 503]) assert.equal(validateHttp1Response({ ...raw, http_code: code }, url, 0).code, code);
  for (const exitcode of [6, 18, 28, 35, 60]) {
    const result = validateHttp1Response({ ...raw, exitcode, errormsg: 'transfer failure' }, url, exitcode);
    assert.equal(result.code, undefined);
    assert.match(result.text, /verification failed/);
  }
});

test('real curl: GET, HTTP/1.1, redirects, terminal failures, partial 200 and two-worker concurrency', async () => {
  let active = 0, peak = 0;
  const paths = [];
  const server = createServer((req, res) => {
    paths.push(req.url);
    active++; peak = Math.max(peak, active);
    res.on('close', () => active--);
    assert.equal(req.method, 'GET');
    assert.equal(req.httpVersion, '1.1');
    assert.equal(req.headers['cache-control'], 'no-cache');
    if (req.url === '/partial') { res.writeHead(200, { 'Content-Length': 100 }); res.end('short'); return; }
    if (req.url === '/loop') { res.writeHead(302, { Location: '/loop' }); res.end(); return; }
    if (req.url === '/ftp') { res.writeHead(302, { Location: 'ftp://127.0.0.1/test' }); res.end(); return; }
    if (req.url === '/redirect') { res.writeHead(302, { Location: '/404' }); res.end(); return; }
    setTimeout(() => { res.writeHead(Number(req.url.slice(1))); res.end('fixture'); }, 15);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const directory = await mkdtemp(join(tmpdir(), 'http1-integration-'));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const urls = ['/200', '/204', '/403', '/404', '/410', '/429', '/503', '/redirect', '/partial', '/loop', '/ftp'].map(path => base + path);
    const scan = await checkWithHttp1(urls, 1, { directory });
    const responses = validateRetryReport(scan.report, urls, scan.exitCode);
    assert.equal(scan.report.successful, 2);
    for (const code of [403, 404, 410, 429, 503]) assert.equal(responses.get(base + '/' + code).code, code);
    assert.equal(responses.get(base + '/redirect').code, 404);
    for (const path of ['/partial', '/loop', '/ftp']) assert.equal(responses.get(base + path).success, false);
    assert.equal(peak, 2);
    assert.equal(paths.filter(path => path === '/loop').length, 11);
    const log = JSON.parse(await readFile(join(directory, 'http1-retry-1-1.log'), 'utf8'));
    assert.equal(JSON.parse(log.stdout).http_version, '1.1');
    assert.ok(JSON.parse(await readFile(join(directory, 'http1-retry-1.json'), 'utf8')));
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});

test('HTTP/1.1 startup failures remove stale reports and retain raw diagnostics', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'http1-startup-'));
  try {
    await writeFile(join(directory, 'http1-retry-1.json'), '{"stale":true}');
    await assert.rejects(checkWithHttp1([url], 1, { directory, executable: join(directory, 'missing-curl') }), /failed to run/);
    await assert.rejects(readFile(join(directory, 'http1-retry-1.json')), { code: 'ENOENT' });
    assert.equal(JSON.parse(await readFile(join(directory, 'http1-retry-1-1.log'), 'utf8')).exitCode, 'ENOENT');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('real TLS/ALPN: malformed HTTP/2 fails, HTTP/1.1 recovers with certificate validation', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'http2-alpn-'));
  const certPath = join(directory, 'cert.pem'), keyPath = join(directory, 'key.pem');
  await promisify(execFile)('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-keyout', keyPath, '-out', certPath, '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1']);
  const negotiated = [];
  // Count application traffic, not TLS handshakes: some TLS/curl versions
  // complete the server handshake before the client rejects its certificate.
  const http = createServer((_, res) => { negotiated.push('http/1.1'); res.writeHead(200); res.end('verified fixture'); });
  const sockets = new Set();
  const server = createTlsServer({ key: await readFile(keyPath), cert: await readFile(certPath), ALPNProtocols: ['h2', 'http/1.1'] }, socket => {
    if (socket.alpnProtocol === 'h2') {
      // A SETTINGS frame on stream 1 violates HTTP/2 (SETTINGS must use 0).
      socket.once('data', () => { negotiated.push('h2'); socket.end(Buffer.from('000000040000000001', 'hex')); });
    } else http.emit('connection', socket);
  });
  server.on('connection', socket => { sockets.add(socket); socket.once('close', () => sockets.delete(socket)); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const saved = { CURL_CA_BUNDLE: process.env.CURL_CA_BUNDLE };
  try {
    const link = `https://127.0.0.1:${server.address().port}/`;
    // The certificate is untrusted before adding this test's CA explicitly.
    const untrusted = await checkWithHttp1([link], 'untrusted', { directory });
    assert.equal(untrusted.report.successful, 0);
    assert.match(untrusted.report.error_map.inventory[0].status.text, /curl 60/);
    assert.deepEqual(negotiated, []);
    process.env.CURL_CA_BUNDLE = certPath;
    await assert.rejects(promisify(execFile)('curl', ['--disable', '--http2', '--silent', '--show-error', '--max-time', '5', link]), error => [16, 92].includes(error.code));
    // Replay the exact structured Lychee diagnostic retained from the real CI
    // incident; no TLS bypass is needed to exercise the protocol fixture.
    const report = { total: 2, unique: 2, successful: 1, errors: 1, timeouts: 0, unknown: 0, unsupported: 0,
      error_map: { inventory: [{ url: link, status: {
        text: `Network error: HTTP/2 protocol error. Server may not support HTTP/2 properly (error sending request for url (${link}))`,
        details: 'HTTP/2 protocol error. Server may not support HTTP/2 properly'
      } }] } };
    const initial = classifyLinks(report, { blocked403: [] }, 2);
    const result = await retryTransientLinks(initial, { wait: async () => {}, checkHttp1: (urls, round) => checkWithHttp1(urls, round, { directory }) });
    assert.equal(result.failed, false);
    assert.equal(result.recovered[0].code, 200);
    assert.deepEqual(negotiated, ['h2', 'http/1.1']);
  } finally {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    for (const socket of sockets) socket.destroy();
    await new Promise(resolve => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});

import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { classifyLinks } from './check-link-results.mjs';
import { checkWithLychee, retryTransientLinks } from './retry-link-results.mjs';

test('installed Lychee: actual HTTP recovery, persistent 503, permanent 404, changed response and redirects', async () => {
  const counts = new Map();
  const server = createServer((req, res) => {
    const count = (counts.get(req.url) ?? 0) + 1;
    counts.set(req.url, count);
    let code = 503;
    if (req.url === '/ok' || (req.url === '/recover' && count >= 3)) code = 200;
    if (req.url === '/missing' || req.url === '/redirect-target' || (req.url === '/changed' && count >= 2)) code = 404;
    if (req.url === '/blocked') code = 403;
    if (req.url === '/redirect' && count >= 2) { code = 302; res.setHeader('Location', '/redirect-target'); }
    res.writeHead(code, { 'Content-Type': 'text/html' });
    res.end('fixture response');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const directory = await mkdtemp(join(tmpdir(), 'link-retry-integration-'));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const urls = ['/ok', '/recover', '/persistent', '/missing', '/changed', '/redirect', '/blocked'].map(path => base + path);
    const check = (links, round) => checkWithLychee(links, round, { directory, executable: process.env.LYCHEE_BIN || 'lychee' });
    const scan = await check(urls, 0);
    const initial = classifyLinks(scan.report, { blocked403: [base + '/blocked'] }, scan.exitCode);
    const result = await retryTransientLinks(initial, { check, wait: async () => {} });
    assert.equal(result.retryError, undefined);
    assert.equal(result.failed, true);
    assert.equal(result.recovered.length, 1);
    assert.equal(result.recovered[0].url, base + '/recover');
    assert.equal(result.recovered[0].code, 200);
    assert.equal(result.failures.find(item => item.url === base + '/persistent').code, 503);
    for (const path of ['/missing', '/changed', '/redirect']) assert.equal(result.failures.find(item => item.url === base + path).code, 404);
    assert.equal(result.blocked.length, 1);
    assert.deepEqual(Object.fromEntries(counts), { '/ok': 1, '/recover': 3, '/persistent': 3, '/missing': 1, '/changed': 2, '/redirect': 2, '/blocked': 1, '/redirect-target': 1 });
    for (const round of [0, 1, 2]) {
      assert.ok(JSON.parse(await readFile(join(directory, `retry-${round}.json`), 'utf8')));
      assert.ok(JSON.parse(await readFile(join(directory, `retry-${round}.log`), 'utf8')));
    }
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});

test('a scanner startup failure removes stale retry evidence and retains diagnostics', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'link-retry-startup-'));
  try {
    await writeFile(join(directory, 'retry-1.json'), '{"stale":true}');
    await assert.rejects(checkWithLychee(['https://example.com/'], 1, { directory, executable: join(directory, 'missing-scanner') }), /failed to run/);
    await assert.rejects(readFile(join(directory, 'retry-1.json')), { code: 'ENOENT' });
    const log = JSON.parse(await readFile(join(directory, 'retry-1.log'), 'utf8'));
    assert.equal(log.exitCode, 'ENOENT');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

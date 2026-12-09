import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { renderGoogleBusinessAdmin } from '../src/google-business/page.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'validation-dist');
const run = (environment, args = [], ref = 'codex/marsad-operations-live-test') => spawnSync(process.execPath, ['scripts/build-google-business-validation.mjs', ...args], {
  cwd: root, env: { ...process.env, VERCEL_ENV: environment, VERCEL_GIT_COMMIT_REF: ref }, encoding: 'utf8',
});
async function files(directory, prefix = '') {
  const result = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const path = `${prefix}${item.name}`;
    if (item.isDirectory()) result.push(...await files(resolve(directory, item.name), `${path}/`));
    else result.push(path);
  }
  return result.sort();
}
const digest = content => createHash('sha256').update(content).digest('hex');

test('dedicated preview build produces only an informational index and required Google admin assets', async () => {
  const build = run('preview');
  assert.equal(build.status, 0, build.stderr);
  const inventory = await files(output);
  assert.equal(inventory.length, 19);
  assert.deepEqual(inventory.filter(path => !path.startsWith('assets/')), ['index.html', 'robots.txt', 'validation.css']);
  assert.equal(inventory.some(path => /(?:^|\/)(?:api|marsad|ops|src|\.env)(?:\/|$)|preview|fixture|sitemap/.test(path)), false);
  assert.equal(await stat(resolve(root, 'dist')).then(() => true, () => false), false);
  const html = renderGoogleBusinessAdmin('validation', 'profiles');
  for (const [, asset] of html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)(?:[?#][^"]*)?"/g)) {
    assert.ok(inventory.includes(asset.slice(1)), `Missing referenced asset: ${asset}`);
  }
  for (const path of inventory.filter(path => path.startsWith('assets/'))) {
    assert.equal(digest(await readFile(resolve(root, path))), digest(await readFile(resolve(output, path))), `Changed original asset: ${path}`);
  }
  const landing = await readFile(resolve(output, 'index.html'), 'utf8');
  assert.match(landing, /lang="ar-SA" dir="rtl"/);
  assert.match(landing, /للقراءة فقط/);
  assert.match(landing, /href="\/admin\/google-business\/profiles\/"/);
  assert.match(landing, /noindex,nofollow,noarchive/);
  assert.doesNotMatch(landing, /<script|access_token|client_secret|__Host-eslam_gbp|MARSAD_DATA_TOKEN|fetch\(/);
  assert.equal(await readFile(resolve(output, 'robots.txt'), 'utf8'), 'User-agent: *\nDisallow: /\n');
});

test('production, foreign Git refs and alternative output directories are rejected before touching output', async () => {
  const before = digest(await readFile(resolve(output, 'index.html')));
  const production = run('production');
  assert.notEqual(production.status, 0);
  assert.match(production.stderr, /cannot be built for production/);
  const foreignRef = run('preview', [], 'main');
  assert.notEqual(foreignRef.status, 0);
  assert.match(foreignRef.stderr, /may be built only from codex\/marsad-operations-live-test/);
  const override = run('preview', ['--out=dist']);
  assert.notEqual(override.status, 0);
  assert.match(override.stderr, /accepts no output overrides/);
  assert.equal(digest(await readFile(resolve(output, 'index.html'))), before);
  assert.equal(await stat(resolve(root, 'dist')).then(() => true, () => false), false);
});

test('route inventory exposes no Marsad, SEO monitor or audit endpoint', async () => {
  const config = JSON.parse(await readFile(resolve(root, 'vercel.json'), 'utf8'));
  assert.equal(config.buildCommand, 'node scripts/build-google-business-validation.mjs');
  assert.equal(config.outputDirectory, 'validation-dist');
  assert.deepEqual(config.git, {deploymentEnabled:false});
  assert.deepEqual(await files(resolve(root, 'api')), ['google-business.js']);
  assert.deepEqual(config.functions, { 'api/google-business.js': { maxDuration: 30 } });
  assert.deepEqual(config.rewrites, [
    { source: '/admin/google-business/', destination: '/api/google-business/?route=dashboard' },
    { source: '/admin/google-business/:section/', destination: '/api/google-business/?route=dashboard&section=:section' },
  ]);
  assert.equal(config.routes, undefined);
  assert.equal(config.redirects, undefined);
  const inventory = await files(output);
  for (const removed of ['api/marsad', 'api/seo-monitor', 'api/google-place-audit', 'marsad']) {
    assert.equal(inventory.some(path => path === removed || path.startsWith(`${removed}.`) || path.startsWith(`${removed}/`)), false);
    assert.equal(config.rewrites.some(route => route.source.startsWith(`/${removed}`)), false);
  }
  // With no filesystem route, API function or catch-all rewrite, these paths are
  // absent from the deployment surface and resolve to platform 404s.
  const headers = Object.fromEntries(config.headers.find(rule => rule.source === '/(.*)').headers.map(({ key, value }) => [key.toLowerCase(), value]));
  assert.match(headers['cache-control'], /private, no-store/);
  assert.equal(headers['cdn-cache-control'], 'no-store');
  assert.equal(headers['vercel-cdn-cache-control'], 'no-store');
  assert.equal(headers['x-robots-tag'], 'noindex, nofollow, noarchive');
  assert.equal(headers['x-frame-options'], 'DENY');
  assert.match(headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.match(headers['content-security-policy'], /connect-src 'self'/);
});

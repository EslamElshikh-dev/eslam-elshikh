import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildOperationsPreview } from './build-marsad-operations-preview.mjs';

test('standalone preview never exports a runtime API, private data, or a network-enabled fixture', async () => {
  const output = await mkdtemp(join(tmpdir(), 'marsad-operations-preview-'));
  try {
    await buildOperationsPreview(output, {});
    const files = await readdir(output, { recursive: true });
    assert.equal(files.some(file => file.startsWith('api/') || file.endsWith('.env')), false);
    const app = await readFile(join(output, 'app.html'), 'utf8');
    assert.match(app, /أمثلة تجريبية/);
    assert.match(app, /noindex,nofollow,noarchive/);
    const config = JSON.parse(await readFile(join(output, 'vercel.json'), 'utf8'));
    const csp = config.headers[0].headers.find(header => header.key === 'Content-Security-Policy').value;
    assert.match(csp, /connect-src 'none'/);
    assert.equal(config.buildCommand, null);
    const bundle = await readFile(join(output, 'preview-app.js'), 'utf8');
    assert.match(bundle, /preview@example\.test/);
    assert.doesNotMatch(bundle, /GBP_GOOGLE_CLIENT_SECRET|GBP_SESSION_SECRET|MARSAD_DATA_TOKEN|oauth2\.googleapis\.com\/token/);
    assert.match(bundle, /PREVIEW_ROUTE_UNAVAILABLE/);
  } finally { await rm(output, { recursive: true, force: true }); }
});

test('production build and the ordinary site output cannot contain the synthetic preview', async () => {
  await assert.rejects(buildOperationsPreview(join(tmpdir(), 'not-created-preview'), { VERCEL_ENV: 'production' }), /forbidden in production/);
  await assert.rejects(buildOperationsPreview(new URL('../dist', import.meta.url).pathname, {}), /separate preview output/);
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.doesNotMatch(manifest.scripts['build:vercel'], /build-marsad-operations-preview/);
});

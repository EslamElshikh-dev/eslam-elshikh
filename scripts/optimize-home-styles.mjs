import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { transform } from 'esbuild';

// Bundle only the two home pages, in their final cascade order. Other templates
// retain their existing stylesheets. Relative asset URLs stay in assets/css/.
const directory = resolve(process.argv[2] || 'dist');
const script = await readFile(resolve(directory, 'assets/js/home-magic.js'));
const scriptVersion = createHash('sha256').update(script).digest('hex').slice(0, 12);
for (const route of ['index.html', 'en/index.html']) {
  const file = resolve(directory, route);
  let html = await readFile(file, 'utf8');
  const links = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="(\/assets\/css\/[^"?]+)(?:\?[^"]*)?"[^>]*>/g)];
  if (!links.length) throw new Error(`No home stylesheets found: ${route}`);
  const sources = await Promise.all(links.map(async ([, path]) => {
    const css = await readFile(resolve(directory, `.${path}`), 'utf8');
    if (/@import\b/.test(css)) throw new Error(`Resolve CSS imports before bundling ${path}`);
    return css;
  }));
  const { code, warnings } = await transform(sources.join('\n'), {
    loader: 'css', minify: true, legalComments: 'none', charset: 'utf8'
  });
  if (warnings.length) throw new Error(warnings.map(warning => warning.text).join('\n'));
  const digest = createHash('sha256').update(code).digest('hex').slice(0, 12);
  const asset = `/assets/css/home-${digest}.css`;
  await writeFile(resolve(directory, `.${asset}`), code);
  html = html.replace(links[0][0], `<link rel="stylesheet" href="${asset}">`);
  html = html.replace(/src="\/assets\/js\/home-magic\.js(?:\?[^"]*)?"/, `src="/assets/js/home-magic.js?v=${scriptVersion}"`);
  for (const [tag] of links.slice(1)) html = html.replace(tag, '');
  await writeFile(file, html);
  const before = Buffer.byteLength(sources.join('\n'));
  console.log(`${route}: ${links.length} CSS requests → 1; ${before} → ${Buffer.byteLength(code)} uncompressed bytes; cascade preserved.`);
}

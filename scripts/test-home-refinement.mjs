import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { responsiveImages } from '../src/responsive-images.mjs';
import { verifiedCaseResults } from '../src/verified-case-results.mjs';
import { readImageMetadata } from './lib/image-metadata.mjs';

for (const route of ['index.html', 'en/index.html']) {
  test(`${route}: the method explains all four handovers and links to the localized project and resources`, async () => {
    const html = await readFile(join('dist', route), 'utf8');
    const en = route.startsWith('en/');
    const prefix = en ? '/en' : '';
    const section = html.split('class="section-pad home-method-section"')[1].split('</section>')[0];
    const method = en ? 'about' : 'home-method';
    const contact = en ? 'contact' : 'home-contact';
    assert.ok(section.includes(`id="${method}"`) && html.includes(`href="#${method}"`));
    assert.ok(section.includes(`href="#${contact}"`) && html.includes(`id="${contact}"`));
    const stages = ['discover', 'design', 'build', 'launch'];
    assert.equal((section.match(/role="tab"/g) || []).length, stages.length);
    assert.equal((section.match(/role="tabpanel"/g) || []).length, stages.length);
    for (const [index, stage] of stages.entries()) {
      const id = 'delivery-panel-' + stage;
      assert.ok(section.includes(`aria-controls="${id}"`));
      const panel = section.split(`id="${id}"`)[1].split('class="home-stage-panel"')[0];
      assert.ok(panel.includes(`aria-labelledby="delivery-tab-${stage}"`));
      assert.ok(!panel.split('>')[0].includes('hidden'), 'The stage must remain readable without scripts');
      assert.ok(panel.includes(en ? 'What you receive' : 'ما تستلمه'));
      assert.match(panel, /<figcaption>\s*<span>[^<]+<\/span>\s*<a class="method-case-link"/);
      assert.ok(panel.includes(`href="${prefix}/projects/tawod-contracting/#experience"`));
      assert.equal(panel.includes('data-method-prev='), index > 0);
      if (index) assert.ok(panel.includes(`data-method-prev="${stages[index - 1]}" hidden aria-label="`));
      if (index + 1 < stages.length) assert.ok(panel.includes(`data-method-next="${stages[index + 1]}" hidden`));
    }
    const destinations = new Set([...section.matchAll(/href="(\/[^"]+)"/g)].map(m => m[1]));
    for (const path of ['/about/', '/projects/tawod-contracting/#experience', '/google-maps-projects/', '/google-business-profile-audit/', '/blog/technical-seo-saudi-businesses/', '/blog/']) {
      assert.ok(destinations.has(prefix + path), path);
      const [file, anchor] = path.split('#');
      const target = await readFile(join('dist', prefix, file, 'index.html'), 'utf8');
      if (anchor) assert.ok(target.includes(`id="${anchor}"`));
    }
  });

  test(`${route}: the local SEO credential opens the actual issuer document once`, async () => {
    const html = await readFile(join('dist', route.startsWith('en/') ? 'en' : '', 'credentials', 'index.html'), 'utf8');
    const card = html.split('data-record="b201dcae31"')[1].split('</article>')[0];
    const pdf = 'https://static.semrush.com/academy/certificates/b201dcae31/eslam-elshikh_25.pdf';
    assert.ok(card.includes(`data-verify href="${pdf}"`));
    assert.equal(card.split(pdf).length, 2);
    assert.ok(!html.includes('www.semrush.com/academy/certificates/id/'));
  });

  test(`${route}: the gallery and comparisons remain available before scripting`, async () => {
    const html = await readFile(join('dist', route), 'utf8');
    const work = html.split('class="section-pad home-work-section"')[1].split('</section>')[0];
    const english = route.startsWith('en/');
    const prefix = english ? '/en' : '';
    for (const key of ['websites', 'systems', 'results']) {
      const panel = 'home-work-panel-' + key;
      assert.ok(work.includes(`aria-controls="${panel}"`) && work.includes(`id="${panel}"`), key);
    }
    const previews = [...work.matchAll(/href="([^"]+)" data-home-preview/g)].map(match => match[1]);
    assert.equal(new Set(previews).size, 6);
    for (const src of previews) assert.ok((await stat(join('dist', src))).isFile(), src);
    assert.equal((work.match(/<details class="result-comparison">/g) || []).length, 2);
    for (const [slug, key] of [['tawod-contracting', 'sessions'], ['sama-scan', 'profile-call-clicks']]) {
      const source = verifiedCaseResults[slug];
      const card = work.split(`data-result="${slug}"`)[1].split('</article>')[0];
      const main = source.metrics.find(metric => metric.key === key);
      const signed = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero' });
      assert.ok(card.includes(`<strong dir="ltr">${signed.format(main.after - main.before)}</strong>`));
      assert.ok(card.includes(source.sourceSystem[Number(english)]));
      for (const period of [source.before, source.after]) assert.ok(card.includes(period.label[Number(english)]));
      const widths = [...card.matchAll(/<rect [^>]*width="([\d.]+)%"/g)].map(m => Number(m[1]));
      assert.deepEqual(widths, [main.before, main.after].map(n => Number((n * 100 / Math.max(main.before, main.after, 1)).toFixed(2))));
      const rows = card.split('<tbody>')[1].split('</tbody>')[0].match(/<tr>.*?<\/tr>/g);
      assert.equal(rows.length, source.metrics.length);
      source.metrics.forEach(({ before, after, type, label }, index) => {
        const row = rows[index];
        assert.ok(row.includes(label[Number(english)]));
        for (const value of [before, after]) {
          assert.ok(row.includes(`>${value.toLocaleString('en-US')}${type === 'rate' ? '%' : ''}</bdi>`));
        }
        if (type === 'rate') {
          assert.ok(row.includes((after - before).toFixed(2)) && row.includes(english ? 'percentage points' : 'نقطة مئوية'));
        } else if (before) {
          assert.ok(row.includes(((after - before) / before).toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 1 })));
        }
      });
      assert.ok(card.includes(`href="${prefix}/projects/${slug}/#results"`));
      const study = await readFile(join('dist', prefix, 'projects', slug, 'index.html'), 'utf8');
      assert.ok(study.includes('id="results"'));
    }
  });

  test(`${route}: the four totals and the section bar have working, localized destinations`, async () => {
    const html = await readFile(join('dist', route), 'utf8');
    const prefix = route.startsWith('en/') ? '/en' : '';
    assert.ok(html.includes('id="partner-seo-notice"'));
    assert.ok(!/stats-note|لكل شهادة رابط تحقق|Each credential links to its issuer/.test(html));
    const stats = html.split('id="portfolio-stats"')[1].split('</div>')[0];
    const links = [...stats.matchAll(/<a href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(links, ['/credentials/', '/credentials/#selected-evidence', '/google-maps-projects/', '/projects/#work-gallery'].map(path => prefix + path));
    for (const link of links) {
      const [path, fragment] = link.split('#');
      const destination = await readFile(join('dist', path, 'index.html'), 'utf8');
      if (fragment) assert.ok(destination.includes(`id="${fragment}"`), link);
    }
    const nav = html.split('data-home-journey')[1].split('</nav>')[0];
    assert.ok(nav.includes('href="#portfolio-stats"'));
    const sections = [...nav.matchAll(/href="#([^"]+)" data-home-section="\1"/g)].map(match => match[1]);
    assert.equal(new Set(sections).size, 5);
    for (const id of ['home-opening', ...sections]) assert.ok(html.includes(`id="${id}"`), id);
    assert.ok(nav.includes(`href="${prefix}/book/"`));
  });

  test(`${route}: the opening keeps its identity, work preview and two clear actions`, async () => {
    const html = await readFile(join('dist', route), 'utf8');
    const opening = html.split('<div class="hero-copy reveal">')[1].split('data-home-ticker')[0];
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.ok(opening.includes('home-hero-promise'));
    assert.doesNotMatch(opening, /home-quick-routes|home-trial-link/);
    const actions = opening.match(/<div class="hero-actions">([\s\S]*?)<\/div>/)[1];
    const links = [...actions.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]);
    assert.equal(links.length, 2);
    assert.equal(new URL(links[0].replaceAll('&amp;', '&')).hostname, 'wa.me');
    assert.ok(links[1].endsWith('/projects/'));
    assert.ok(html.indexOf('home-trial-link') > html.indexOf('id="services"'));
    for (const view of ['website', 'operations', 'catalog']) {
      assert.ok(html.includes(`data-signature-panel="${view}"`));
    }
    assert.match(html, /class="menu-toggle"[^>]*aria-controls="mobile-menu"/);
    const imageTags = [...html.matchAll(/<img\b[^>]*srcset="[^"]+"[^>]*>/g)];
    assert.equal(imageTags.length, 9, 'all three previews and six work cards stay responsive');
    for (const [tag] of imageTags) assert.match(tag, /\bsizes="[^"]+"/);
    assert.match(imageTags[0][0], /loading="eager" fetchpriority="high"/);
    for (const [tag] of imageTags.slice(1)) assert.match(tag, /loading="lazy"/);
  });

  test(`${route}: the final home serves one versioned CSS bundle`, async () => {
    const html = await readFile(join('dist', route), 'utf8');
    const sheets = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)];
    assert.equal(sheets.length, 1);
    assert.match(sheets[0][1], /^\/assets\/css\/home-[a-f0-9]{12}\.css$/);
    assert.ok(/src="\/assets\/js\/home-magic\.js\?v=[a-f0-9]{12}"/.test(html));
    const css = await readFile(join('dist', sheets[0][1]), 'utf8');
    for (const selector of ['.site-header', '.mobile-menu', '.home-signature', '.signature-tabs', '.floating-action']) {
      assert.ok(css.includes(selector), selector);
    }
    assert.ok(css.includes('prefers-reduced-motion'));
    assert.doesNotMatch(css, /home-quick-routes/);
  });
}

test('responsive screenshots preserve the original aspect ratio and reduce bytes', async () => {
  for (const [source, variants] of Object.entries(responsiveImages)) {
    const original = await readImageMetadata(join('dist', source));
    const originalSize = (await stat(join('dist', source))).size;
    for (const variant of variants.slice(0, -1)) {
      const file = join('dist', variant.src);
      const metadata = await readImageMetadata(file);
      assert.equal(metadata.type, 'image/webp');
      assert.equal(metadata.width, variant.width);
      assert.ok(Math.abs(metadata.height - original.height * variant.width / original.width) <= 0.5);
      assert.ok((await stat(file)).size < originalSize, variant.src);
    }
  }
});

test('final processing never adds service coverage back to Person entities', async () => {
  async function inspect(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) await inspect(path);
      else if (entry.name.endsWith('.html') && !path.includes('/assets/')) {
        const html = await readFile(path, 'utf8');
        for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
          function walk(value) {
            if (!value || typeof value !== 'object') return;
            const types = [].concat(value['@type'] || []);
            if (types.includes('Person')) assert.ok(!('areaServed' in value), path);
            if (types.includes('ProfessionalService')) {
              assert.ok(value.areaServed, path);
              assert.ok(value.founder?.['@id']?.endsWith('/#person'), path);
            }
            Object.values(value).forEach(walk);
          }
          walk(JSON.parse(match[1]));
        }
      }
    }
  }
  await inspect('dist');
});

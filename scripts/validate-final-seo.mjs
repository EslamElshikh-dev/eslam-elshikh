import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { serviceStudioRevision } from '../src/service-studio.mjs';
import { crmStudioRevision } from '../src/crm-studio.mjs';
import { profileSummaryRevision } from '../src/profile-summary.mjs';
import { professionalCredentials } from '../src/professional-identity.mjs';
import { portfolioResultsRevision } from '../src/portfolio-results.mjs';
import { readImageMetadata } from './lib/image-metadata.mjs';

// Validate the actual published output after all HTML and sitemap transforms.
const directory = resolve(process.argv.find(arg => arg.startsWith('--dir='))?.slice(6) || 'dist');
const origin = 'https://www.eslam-elshikh.com';
const errors = [];
const pages = new Map();
const imageMetadata = new Map();
let schemaCount = 0;
function checkCredentialRecords(records, location) {
  for (const item of professionalCredentials) {
    const record = records?.find(entry => entry.identifier === item.id);
    if (!record || record.url !== item.url || record.name !== item.name ||
        record.creator?.name !== item.issuer.name || record.creator?.url !== item.issuer.url ||
        record.recognizedBy?.name !== item.issuer.name || record.recognizedBy?.url !== item.issuer.url ||
        record.datePublished !== item.issued || record.expires !== item.expires) {
      errors.push(`${location}: incorrect credential record for ${item.id}`);
    }
  }
}

const profile = JSON.parse(await readFile(join(directory, 'profile.json'), 'utf8'));
checkCredentialRecords(profile.hasCredential, 'profile.json');

const entries = await readdir(directory, { recursive: true });
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, 'i'))?.[1];
for (const file of entries.filter(file => file.endsWith('.html'))) {
  const html = await readFile(join(directory, file), 'utf8');
  const route = file === 'index.html' ? '/' : file.endsWith('/index.html') ? `/${file.slice(0, -10)}` : null;
  const schemas = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const [, json] of schemas) {
    try { JSON.parse(json); schemaCount++; }
    catch (error) { errors.push(`${file}: invalid final JSON-LD (${error.message})`); }
  }
  if (!route) continue;
  // The deployed style-src policy blocks style attributes and inline stylesheets.
  // Downloadable HTML under assets is intentionally outside the page-route check.
  const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  if (/<style\b/i.test(markup) || /<[a-z][^>]*\sstyle\s*=/i.test(markup)) {
    errors.push(`${route}: inline styles conflict with the deployed Content-Security-Policy`);
  }
  const metaTags = [...html.matchAll(/<meta\b[^>]*>/gi)].map(match => match[0]);
  const socialProperties = ['og:image', 'og:image:width', 'og:image:height', 'og:image:type'];
  const social = {};
  for (const key of socialProperties) {
    const matches = metaTags.filter(tag => attr(tag, 'property') === key);
    if (matches.length !== 1) errors.push(`${route}: expected exactly one ${key}`);
    social[key] = attr(matches[0] || '', 'content');
  }
  try {
    const imageUrl = new URL(social['og:image']);
    if (imageUrl.origin !== origin) throw new Error('expected a local social image');
    const imageFile = join(directory, decodeURIComponent(imageUrl.pathname));
    if (!imageMetadata.has(imageFile)) imageMetadata.set(imageFile, await readImageMetadata(imageFile));
    const actual = imageMetadata.get(imageFile);
    for (const key of ['width', 'height', 'type']) {
      if (social[`og:image:${key}`] !== String(actual[key])) {
        errors.push(`${route}: og:image:${key} differs from the image file (${actual[key]})`);
      }
    }
  } catch (error) {
    errors.push(`${route}: cannot validate the final social image (${error.message})`);
  }
  if (!schemas.length) errors.push(`${route}: no final JSON-LD`);
  const pageDates = [];
  let person;
  for (const [, json] of schemas) {
    try {
      const data = JSON.parse(json);
      for (const node of data['@graph'] || [data]) {
        if (node['@id'] === origin + '/#person' && node['@type'] === 'Person') person = node;
        const pageId = ['', '#webpage', '#article', '#profile'].some(suffix => node['@id'] === origin + route + suffix);
        if (pageId && ['WebPage', 'CollectionPage', 'BlogPosting', 'Article', 'ProfilePage'].includes(node['@type']) && node.url === origin + route && node.dateModified) pageDates.push(node.dateModified.slice(0, 10));
      }
    } catch {} // Invalid JSON is already reported above.
  }
  const modified = [...new Set(pageDates)];
  if (modified.length !== 1) errors.push(`${route}: expected one consistent page revision date`);
  // A page cannot predate the shipped main-content components it renders.
  // Fixed source revisions preserve real history across later builds.
  const routeWithoutLanguage = route.replace(/^\/en\//, '/');
  if (routeWithoutLanguage === '/credentials/') {
    checkCredentialRecords(person?.hasCredential, route);
    const cards = [...html.matchAll(/<article class="id-credential">([\s\S]*?)<\/article>/g)].map(match => match[1]);
    if (cards.length !== professionalCredentials.length) errors.push(`${route}: incorrect number of credential cards`);
    for (const item of professionalCredentials) {
      const card = cards.find(content => content.includes(`data-identity-item="${item.id}"`));
      if (!card || !card.includes(`>${item.issuer.name}</span>`) || !card.includes(`href="${item.url}"`) ||
          (item.pdfUrl && !card.includes(`href="${item.pdfUrl}"`))) {
        errors.push(`${route}: missing issuer or evidence link on the card for ${item.id}`);
      }
    }
  }
  const minimumRevision = /^\/services\//.test(routeWithoutLanguage) ? serviceStudioRevision : '';
  const crmRevision = routeWithoutLanguage === '/services/crm-systems/' || routeWithoutLanguage === '/projects/' || /^\/products\/[^/]+\/$/.test(routeWithoutLanguage) ? crmStudioRevision : '';
  const profileRevision = routeWithoutLanguage === '/about/' ? profileSummaryRevision : '';
  const resultRevision = ['/projects/', '/google-maps-projects/'].includes(routeWithoutLanguage) ? portfolioResultsRevision : '';
  const requiredRevision = [minimumRevision, crmRevision, profileRevision, resultRevision].sort().at(-1);
  if (requiredRevision && (!modified[0] || modified[0] < requiredRevision)) errors.push(`${route}: page revision predates shipped content (${requiredRevision})`);
  const canonicals = [...html.matchAll(/<link\b[^>]*>/gi)].map(match => match[0]).filter(tag => attr(tag, 'rel') === 'canonical');
  if (canonicals.length !== 1 || attr(canonicals[0] || '', 'href') !== origin + route) errors.push(`${route}: final canonical is not unique and self-referencing`);
  const robots = metaTags.find(tag => attr(tag, 'name') === 'robots');
  if (!robots) errors.push(`${route}: missing final robots directive`);
  pages.set(origin + route, { html, modified: modified[0], noindex: /\bnoindex\b/i.test(attr(robots || '', 'content') || '') });
}

const locations = async name => [...(await readFile(join(directory, name), 'utf8')).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
const sitemap = await locations('sitemap.xml');
const indexed = new Set(sitemap);
if (!sitemap.length || sitemap.length !== indexed.size) errors.push('Final sitemap is empty or contains duplicates');
for (const url of sitemap) {
  if (!pages.has(url)) errors.push(`Final sitemap URL has no matching canonical HTML: ${url}`);
  else if (pages.get(url).noindex) errors.push(`Final sitemap includes a noindex page: ${url}`);
}
const today = new Date().toISOString().slice(0, 10);
for (const name of ['sitemap.xml', 'sitemap-core.xml']) {
  const xml = await readFile(join(directory, name), 'utf8');
  for (const [, entry] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const url = entry.match(/<loc>([^<]+)<\/loc>/)?.[1];
    const lastmod = entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(lastmod || '') && !Number.isNaN(Date.parse(lastmod)) && new Date(lastmod).toISOString().slice(0, 10) === lastmod;
    if (!validDate || lastmod > today) errors.push(`${name}: invalid or future lastmod for ${url}`);
    if (lastmod !== pages.get(url)?.modified) errors.push(`${name}: lastmod differs from page revision for ${url}`);
  }
}
for (const [url, { html, noindex }] of pages) {
  if (!noindex && !indexed.has(url)) errors.push(`Final indexable page missing from sitemap: ${url}`);
  const alternates = [...html.matchAll(/<link\b[^>]*>/gi)].map(match => match[0]).filter(tag => attr(tag, 'rel') === 'alternate' && attr(tag, 'hreflang'));
  const route = url.slice(origin.length);
  const arabic = origin + (route.startsWith('/en/') ? route.slice(3) : route);
  const english = origin + (route.startsWith('/en/') ? route : `/en${route}`);
  const expected = new Map([['ar', arabic], ['ar-SA', arabic], ['en', english], ['x-default', arabic]]);
  if (alternates.length !== expected.size) errors.push(`${url}: expected exactly four final language alternates`);
  for (const [language, target] of expected) {
    if (!alternates.some(tag => attr(tag, 'hreflang') === language && attr(tag, 'href') === target)) errors.push(`${url}: missing final ${language} alternate ${target}`);
    const targetPage = pages.get(target);
    if (!targetPage) { errors.push(`${url}: missing final hreflang target ${target}`); continue; }
  }
}
const core = await locations('sitemap-core.xml');
if (!core.length || new Set(core).size !== core.length) errors.push('Core sitemap is empty or contains duplicates');
for (const url of core) if (!indexed.has(url)) errors.push(`Core sitemap URL absent from main sitemap: ${url}`);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else console.log(`Final SEO passed: ${pages.size} HTML routes, ${sitemap.length} sitemap URLs, ${core.length} core URLs and ${schemaCount} valid JSON-LD blocks.`);

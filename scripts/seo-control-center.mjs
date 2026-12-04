import { createPrivateKey, createSign } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_ORIGIN = "https://www.eslam-elshikh.com";
const DEFAULT_PROPERTY = "sc-domain:eslam-elshikh.com";
const DEFAULT_FETCH_TIMEOUT_MS = 30000;
const WEBMASTERS_READONLY = "https://www.googleapis.com/auth/webmasters.readonly";
const WEBMASTERS_WRITE = "https://www.googleapis.com/auth/webmasters";
const PRIORITY_URLS = [
  `${DEFAULT_ORIGIN}/`,
  `${DEFAULT_ORIGIN}/about/`,
  `${DEFAULT_ORIGIN}/credentials/`,
  `${DEFAULT_ORIGIN}/notes/`,
  `${DEFAULT_ORIGIN}/en/about/`,
  `${DEFAULT_ORIGIN}/google-expert/`,
  `${DEFAULT_ORIGIN}/local-seo/riyadh/`,
  `${DEFAULT_ORIGIN}/services/google-business-profile/`,
  `${DEFAULT_ORIGIN}/services/web-development/`,
  `${DEFAULT_ORIGIN}/services/seo/`,
  `${DEFAULT_ORIGIN}/google-business-profile-audit/`,
  `${DEFAULT_ORIGIN}/google-maps-projects/`
];

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
const clean = (value = "") => value.replace(/\s+/g, " ").trim();
const base64url = (value) => Buffer.from(value).toString("base64url");
const todayIso = () => new Date().toISOString();

function boundedInteger(value, fallback, minimum, maximum, name) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) throw new Error(`${name} must be an integer from ${minimum} to ${maximum}`);
  return number;
}

function siteUrl(value, origin, name) {
  const url = new URL(value, origin);
  if (url.protocol !== "https:" || url.origin !== origin || url.username || url.password) throw new Error(`${name} must be an HTTPS URL on the configured origin`);
  return url.href;
}

function propertyContains(property, value) {
  const url = new URL(value);
  if (property.startsWith("sc-domain:")) {
    const domain = property.slice("sc-domain:".length).toLowerCase();
    return Boolean(domain) && (url.hostname === domain || url.hostname.endsWith(`.${domain}`));
  }
  const prefix = new URL(property);
  return prefix.protocol === "https:" && prefix.origin === url.origin && !prefix.username && !prefix.password && url.href.startsWith(prefix.href);
}

function monitorOptions(options) {
  const sitemapInput = options.sitemapUrl ?? process.env.SEO_SITEMAP_URL;
  const originInput = options.origin ?? process.env.SEO_ORIGIN ?? (sitemapInput ? new URL(sitemapInput).origin : DEFAULT_ORIGIN);
  const parsedOrigin = new URL(originInput);
  if (parsedOrigin.protocol !== "https:" || parsedOrigin.username || parsedOrigin.password || parsedOrigin.pathname !== "/" || parsedOrigin.search || parsedOrigin.hash) throw new Error("origin must be an HTTPS origin without a path or credentials");
  const origin = parsedOrigin.origin;
  const sitemapUrl = siteUrl(sitemapInput ?? `${origin}/sitemap.xml`, origin, "sitemapUrl");
  const requestedMode = options.mode ?? process.env.SEO_MODE ?? "auto";
  if (!["auto", "public_only", "require_gsc"].includes(requestedMode)) throw new Error("mode must be auto, public_only, or require_gsc");
  const credentialsDeclared = Boolean(process.env.GSC_SERVICE_ACCOUNT_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.GOOGLE_CLIENT_EMAIL || process.env.GOOGLE_PRIVATE_KEY);
  const mode = requestedMode === "auto" ? (credentialsDeclared ? "require_gsc" : "public_only") : requestedMode;
  const property = options.property ?? process.env.GSC_SITE_PROPERTY ?? (origin === DEFAULT_ORIGIN ? DEFAULT_PROPERTY : null);
  if (mode === "require_gsc" && !property) throw new Error("property is required for require_gsc on a custom origin");
  if (property && !propertyContains(property, origin)) throw new Error("property must contain the configured origin");
  const priorityInput = options.priorityUrls ?? (process.env.SEO_PRIORITY_URLS ? process.env.SEO_PRIORITY_URLS.split(",").map((item) => item.trim()).filter(Boolean) : (origin === DEFAULT_ORIGIN ? PRIORITY_URLS : [`${origin}/`]));
  if (!Array.isArray(priorityInput)) throw new Error("priorityUrls must be an array");
  const priorityUrls = [...new Set(priorityInput.map((url) => siteUrl(url, origin, "priorityUrls")))];
  const now = new Date(typeof options.now === "function" ? options.now() : (options.now ?? Date.now()));
  if (Number.isNaN(now.getTime())) throw new Error("now must resolve to a valid date");
  const samplingDate = options.samplingDate ?? now.toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(samplingDate) || new Date(`${samplingDate}T00:00:00Z`).toISOString().slice(0, 10) !== samplingDate) throw new Error("samplingDate must be a valid YYYY-MM-DD UTC date");
  const submitSitemap = options.submitSitemap === true;
  if (submitSitemap && mode === "public_only") throw new Error("Sitemap submission requires require_gsc mode");
  return {
    origin, sitemapUrl, property, priorityUrls, requestedMode, mode, now, samplingDate, submitSitemap,
    inspectionLimit: boundedInteger(options.inspectionLimit ?? process.env.SEO_INSPECTION_LIMIT, 100, 0, 2000, "inspectionLimit"),
    inspectionDelayMs: boundedInteger(options.inspectionDelayMs ?? process.env.SEO_INSPECTION_DELAY_MS, 250, 150, 60000, "inspectionDelayMs"),
    fetchTimeoutMs: boundedInteger(options.fetchTimeoutMs ?? process.env.SEO_FETCH_TIMEOUT_MS, DEFAULT_FETCH_TIMEOUT_MS, 1, 120000, "fetchTimeoutMs"),
    httpConcurrency: boundedInteger(process.env.SEO_HTTP_CONCURRENCY, 6, 1, 32, "SEO_HTTP_CONCURRENCY")
  };
}

function selectInspectionSample(entries, options) {
  const byUrl = new Map(entries.map((entry) => [entry.url, entry]));
  const available = byUrl.size;
  const limit = Math.min(options.inspectionLimit, available);
  const priorities = options.priorityUrls.filter((url) => byUrl.has(url));
  // Reserve at least half the sample for rotation when the full set does not fit.
  const pinned = priorities.slice(0, available > limit ? Math.floor(limit / 2) : limit);
  const pinnedSet = new Set(pinned);
  const remaining = [...byUrl.keys()].filter((url) => !pinnedSet.has(url)).sort();
  const slots = limit - pinned.length;
  const day = Math.floor(Date.parse(`${options.samplingDate}T00:00:00Z`) / 86400000);
  const offset = remaining.length ? ((day * slots) % remaining.length + remaining.length) % remaining.length : 0;
  const rotated = Array.from({ length: slots }, (_, index) => remaining[(offset + index) % remaining.length]);
  const selected = [...pinned, ...rotated].map((url) => byUrl.get(url));
  return { selected, sampling: { date: options.samplingDate, strategy: "priority_then_daily_rotation", limit: options.inspectionLimit, priorityCount: pinned.length, rotationOffset: offset }, counts: { available, requested: selected.length, attempted: 0, succeeded: 0, failed: 0, unattempted: selected.length, deferred: available - selected.length } };
}

const timedFetch = (url, options = {}, timeoutMs = DEFAULT_FETCH_TIMEOUT_MS) => fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
const googleError = (error) => error?.code === "INVALID_RESPONSE" ? "Google returned an unreadable response" : (error?.status ? `Google request returned HTTP ${error.status}` : (error?.name === "TimeoutError" ? "Google request timed out" : "Google request failed"));

function invalidGoogleResponse() {
  const error = new Error("Google returned an unreadable response");
  error.code = "INVALID_RESPONSE";
  return error;
}

async function fetchOnOrigin(url, origin, options, timeoutMs) {
  let current = siteUrl(url, origin, "Public request");
  for (let redirects = 0; redirects <= 5; redirects++) {
    const response = await timedFetch(current, { ...options, redirect: "manual" }, timeoutMs);
    if (![301, 302, 303, 307, 308].includes(response.status) || !response.headers.get("location")) return response;
    current = siteUrl(new URL(response.headers.get("location"), current).href, origin, "Redirect target");
    await response.body?.cancel();
  }
  throw new Error("Public request exceeded five redirects");
}

function parseArgs(argv) {
  const result = {};
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const [key, ...rest] = arg.slice(2).split("=");
    result[key] = rest.length ? rest.join("=") : true;
  }
  return result;
}

function decodeXmlEntities(value) {
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  return value.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);/g, (_, entity) => {
    if (named[entity]) return named[entity];
    const codePoint = entity.startsWith("#x") ? Number.parseInt(entity.slice(2), 16) : Number.parseInt(entity.slice(1), 10);
    if (!codePoint || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) throw new Error("Invalid XML character reference");
    return String.fromCodePoint(codePoint);
  });
}

export function parseSitemap(xml) {
  return [...xml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url\s*>/gi)].map((entry) => {
    const body = entry[1];
    const rawLocation = body.match(/<loc\b[^>]*>([\s\S]*?)<\/loc\s*>/i)?.[1]?.trim();
    if (!rawLocation) throw new Error("Sitemap <url> entry lacks a readable <loc>");
    const cdata = rawLocation.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
    if (!cdata && (rawLocation.includes("<") || /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/.test(rawLocation))) throw new Error("Unsupported XML content in sitemap <loc>");
    const url = (cdata ? cdata[1] : decodeXmlEntities(rawLocation)).trim();
    if (!url) throw new Error("Sitemap <url> entry has an empty <loc>");
    return {
      url,
      lastmod: body.match(/<lastmod>([^<]+)<\/lastmod>/i)?.[1]?.trim() || null
    };
  });
}

export function extractHtmlSignals(html, responseUrl) {
  // Ignore examples in comments/scripts; collect restrictive directives from every matching meta.
  html = html.replace(/<!--[\s\S]*?(?:-->|$)/g, " ").replace(/<script\b[^>]*>[\s\S]*?(?:<\/script\s*>|$)/gi, " ");
  const canonical = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i)?.[1]
    || html.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i)?.[1]
    || null;
  const robotDirectives = [];
  for (const tag of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attributes = {};
    for (const attribute of tag[0].matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)) attributes[attribute[1].toLowerCase()] = attribute[2] ?? attribute[3] ?? attribute[4];
    if (["robots", "googlebot"].includes(attributes.name?.toLowerCase()) && attributes.content) robotDirectives.push(attributes.content);
  }
  const robots = robotDirectives.length ? robotDirectives.join(", ") : null;
  const title = clean(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "");
  const description = html.match(/<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i)?.[1] || null;
  const h1Count = (html.match(/<h1\b/gi) || []).length;
  const text = clean(html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-zA-Z#0-9]+;/g, " "));
  const wordCount = text ? text.split(/\s+/).length : 0;
  let canonicalAbsolute = canonical;
  try { if (canonical) canonicalAbsolute = new URL(decodeXmlEntities(canonical), responseUrl).href; } catch {}
  return { canonical: canonicalAbsolute, robots, title, description, h1Count, wordCount };
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      try { results[index] = await fn(items[index], index); }
      catch (error) { results[index] = { error: error.message }; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length || 1) }, () => worker()));
  return results;
}

async function fetchJson(url, options = {}, timeoutMs = DEFAULT_FETCH_TIMEOUT_MS) {
  const response = await timedFetch(url, options, timeoutMs);
  const text = await response.text();
  let body = null;
  try { body = JSON.parse(text); }
  catch { if (response.ok) throw invalidGoogleResponse(); }
  if (!response.ok) {
    const endpoint = new URL(url);
    const error = new Error(`HTTP ${response.status} for ${endpoint.origin}${endpoint.pathname}`);
    error.status = response.status;
    throw error;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalidGoogleResponse();
  return body;
}

async function fetchSitemap(url, origin, timeoutMs) {
  const response = await fetchOnOrigin(url, origin, { headers: { "user-agent": "EslamElshikh-SEO-Control-Center/1.0" } }, timeoutMs);
  if (!response.ok) throw new Error(`Sitemap returned HTTP ${response.status}`);
  const xml = await response.text();
  const entries = parseSitemap(xml);
  if (!entries.length) throw new Error("Sitemap contains no <url> entries");
  const unique = [...new Map(entries.map((entry) => [entry.url, entry])).values()];
  return { entries: unique, duplicateEntries: entries.length - unique.length, contentType: response.headers.get("content-type") };
}

async function auditPublicUrl(entry, { origin, fetchTimeoutMs }) {
  const started = Date.now();
  const response = await fetchOnOrigin(entry.url, origin, {
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; EslamElshikhSEOAudit/1.0; +https://www.eslam-elshikh.com/)"
    }
  }, fetchTimeoutMs);
  const contentType = response.headers.get("content-type") || "";
  const xRobotsTag = response.headers.get("x-robots-tag");
  const html = contentType.includes("text/html") ? await response.text() : "";
  const signals = html ? extractHtmlSignals(html, response.url) : {};
  return {
    url: entry.url,
    lastmod: entry.lastmod,
    status: response.status,
    ok: response.ok,
    finalUrl: response.url,
    redirected: response.url !== entry.url,
    contentType,
    xRobotsTag,
    durationMs: Date.now() - started,
    ...signals
  };
}

export async function loadServiceAccount(env = process.env) {
  if (env.GSC_SERVICE_ACCOUNT_JSON) {
    try { return JSON.parse(env.GSC_SERVICE_ACCOUNT_JSON); }
    catch { throw new Error("GSC_SERVICE_ACCOUNT_JSON is not valid JSON"); }
  }
  if (env.GOOGLE_APPLICATION_CREDENTIALS) {
    const raw = await readFile(resolve(env.GOOGLE_APPLICATION_CREDENTIALS), "utf8");
    return JSON.parse(raw);
  }
  if (env.GOOGLE_CLIENT_EMAIL || env.GOOGLE_PRIVATE_KEY) {
    if (typeof env.GOOGLE_CLIENT_EMAIL !== "string" || !env.GOOGLE_CLIENT_EMAIL.trim() || typeof env.GOOGLE_PRIVATE_KEY !== "string" || !env.GOOGLE_PRIVATE_KEY.trim()) throw new Error("Google service-account environment pair is incomplete");
    return { client_email: env.GOOGLE_CLIENT_EMAIL.trim(), private_key: env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n") };
  }
  return null;
}

function authenticationFailure(authCode, source) {
  const error = new Error("Google authentication failed");
  error.authCode = authCode;
  if (Number.isInteger(source?.status) && source.status >= 400 && source.status < 600) error.status = source.status;
  if (source?.code === "INVALID_RESPONSE") error.code = "INVALID_RESPONSE";
  if (source?.name === "TimeoutError") error.name = "TimeoutError";
  return error;
}

export function normalizePrivateKeyPem(value) {
  if (typeof value !== "string") return value;
  const match = value.trim().match(/^-----BEGIN (PRIVATE KEY|RSA PRIVATE KEY)-----([\s\S]*?)-----END \1-----$/);
  if (!match) return value;
  // Only formatting whitespace and a residual backslash before a real line break
  // may be removed. Never discard arbitrary characters or infer missing key data.
  const body = match[2].replace(/\\(?=\r?\n)/g, "").replace(/[ \t\r\n\f\v]/g, "");
  if (!body || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(body) || Buffer.from(body, "base64").toString("base64") !== body) return value;
  return `-----BEGIN ${match[1]}-----\n${body.match(/.{1,64}/g).join("\n")}\n-----END ${match[1]}-----\n`;
}

export async function getGoogleAccessToken(serviceAccount, scopes, timeoutMs) {
  if (typeof serviceAccount?.client_email !== "string" || !serviceAccount.client_email.trim() || typeof serviceAccount?.private_key !== "string" || !serviceAccount.private_key.trim()) throw authenticationFailure("CREDENTIAL_FIELDS_INVALID");
  let privateKey;
  try { privateKey = createPrivateKey(serviceAccount.private_key); }
  catch {
    const normalized = normalizePrivateKeyPem(serviceAccount.private_key);
    if (normalized === serviceAccount.private_key) throw authenticationFailure("PRIVATE_KEY_PARSE_FAILED");
    try { privateKey = createPrivateKey(normalized); }
    catch { throw authenticationFailure("PRIVATE_KEY_PARSE_FAILED"); }
  }
  if (privateKey.asymmetricKeyType !== "rsa") throw authenticationFailure("PRIVATE_KEY_TYPE_UNSUPPORTED");
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const claim = {
    iss: serviceAccount.client_email,
    scope: scopes.join(" "),
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600
  };
  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claim))}`;
  let assertion;
  try {
    const signer = createSign("RSA-SHA256");
    signer.update(unsigned);
    signer.end();
    assertion = `${unsigned}.${signer.sign(privateKey).toString("base64url")}`;
  } catch { throw authenticationFailure("JWT_SIGNING_FAILED"); }
  let response;
  try {
    response = await fetchJson("https://oauth2.googleapis.com/token", {
      method: "POST",
      redirect: "error",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion
      })
    }, timeoutMs);
  } catch (error) {
    const code = error?.status ? "OAUTH_REJECTED" : error?.code === "INVALID_RESPONSE" ? "OAUTH_RESPONSE_INVALID" : error?.name === "TimeoutError" ? "OAUTH_TIMEOUT" : "OAUTH_TRANSPORT_FAILED";
    throw authenticationFailure(code, error);
  }
  if (typeof response.access_token !== "string" || !response.access_token.trim()) throw authenticationFailure("OAUTH_TOKEN_INVALID");
  return response.access_token;
}

const googleHeaders = (accessToken) => ({
  authorization: `Bearer ${accessToken}`,
  "content-type": "application/json"
});

async function inspectUrl(accessToken, property, url, timeoutMs) {
  const body = await fetchJson("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
    method: "POST",
    headers: googleHeaders(accessToken),
    body: JSON.stringify({ inspectionUrl: url, siteUrl: property, languageCode: "ar-SA" })
  }, timeoutMs);
  const result = body.inspectionResult || {};
  const index = result.indexStatusResult || {};
  if (!index.verdict) throw new Error("URL Inspection did not return an index verdict");
  return {
    url,
    verdict: index.verdict || null,
    coverageState: index.coverageState || null,
    robotsTxtState: index.robotsTxtState || null,
    indexingState: index.indexingState || null,
    pageFetchState: index.pageFetchState || null,
    googleCanonical: index.googleCanonical || null,
    userCanonical: index.userCanonical || null,
    lastCrawlTime: index.lastCrawlTime || null,
    crawledAs: index.crawledAs || null,
    sitemap: index.sitemap || [],
    referringUrls: index.referringUrls || []
  };
}

async function listSearchConsoleSitemaps(accessToken, property, timeoutMs) {
  const site = encodeURIComponent(property);
  const body = await fetchJson(`https://www.googleapis.com/webmasters/v3/sites/${site}/sitemaps`, {
    headers: googleHeaders(accessToken)
  }, timeoutMs);
  if (body.sitemap !== undefined && !Array.isArray(body.sitemap)) throw invalidGoogleResponse();
  return (body.sitemap || []).map((item) => ({
    path: item.path,
    lastSubmitted: item.lastSubmitted || null,
    lastDownloaded: item.lastDownloaded || null,
    isPending: Boolean(item.isPending),
    isSitemapsIndex: Boolean(item.isSitemapsIndex),
    errors: item.errors || 0,
    warnings: item.warnings || 0
  }));
}

async function submitSearchConsoleSitemap(accessToken, property, sitemapUrl, timeoutMs) {
  const site = encodeURIComponent(property);
  const feedpath = encodeURIComponent(sitemapUrl);
  const response = await timedFetch(`https://www.googleapis.com/webmasters/v3/sites/${site}/sitemaps/${feedpath}`, {
    method: "PUT",
    headers: googleHeaders(accessToken)
  }, timeoutMs);
  if (!response.ok) {
    const error = new Error(`Sitemap submission failed with HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return true;
}

function dateDaysAgo(days, now = new Date()) {
  const date = new Date(now.getTime() - days * 86400000);
  return date.toISOString().slice(0, 10);
}

async function querySearchAnalytics(accessToken, property, dimensions, timeoutMs, now) {
  const site = encodeURIComponent(property);
  return fetchJson(`https://www.googleapis.com/webmasters/v3/sites/${site}/searchAnalytics/query`, {
    method: "POST",
    headers: googleHeaders(accessToken),
    body: JSON.stringify({
      startDate: dateDaysAgo(29, now),
      endDate: dateDaysAgo(1, now),
      dimensions,
      type: "web",
      rowLimit: 25000,
      dataState: "all"
    })
  }, timeoutMs);
}

function normalizeAnalytics(rows = [], dimensions = []) {
  return rows.map((row) => {
    const mapped = {};
    dimensions.forEach((dimension, index) => { mapped[dimension] = row.keys?.[index] || null; });
    return {
      ...mapped,
      clicks: row.clicks || 0,
      impressions: row.impressions || 0,
      ctr: row.ctr || 0,
      position: row.position || 0
    };
  });
}

async function runSearchConsole(entries, options) {
  const { property, submitSitemap, sitemapUrl, fetchTimeoutMs, now } = options;
  const { selected, sampling, counts } = selectInspectionSample(entries, options);
  const report = {
    configured: false, status: "NOT_CONFIGURED", property,
    scope: counts.deferred ? "sample" : "all", sampling, counts,
    inspected: 0, inspection: [], errors: [], sitemaps: [], sitemapSubmitted: false,
    analytics: { scope: "property", property, period: { startDate: dateDaysAgo(29, now), endDate: dateDaysAgo(1, now), dataState: "all" }, pages: [], queries: [], opportunities: [] }
  };
  let serviceAccount;
  try { serviceAccount = await loadServiceAccount(); }
  catch {
    report.status = "INCOMPLETE";
    report.errors.push({ stage: "credentials", message: "Unable to load Google service-account credentials" });
    return report;
  }
  if (!serviceAccount) {
    report.skippedReason = "No Google service-account credentials configured";
    return report;
  }
  report.configured = true;
  report.status = "INCOMPLETE";
  let accessToken;
  try { accessToken = await getGoogleAccessToken(serviceAccount, [submitSitemap ? WEBMASTERS_WRITE : WEBMASTERS_READONLY], fetchTimeoutMs); }
  catch (error) {
    report.errors.push({ stage: "authentication", message: googleError(error) });
    return report;
  }
  // A per-run ceiling and serial pacing, not a stored daily quota or project-wide limiter.
  for (const entry of selected) {
    if (report.inspection.length) await sleep(options.inspectionDelayMs);
    counts.attempted += 1;
    counts.unattempted -= 1;
    try {
      report.inspection.push(await inspectUrl(accessToken, property, entry.url, fetchTimeoutMs));
      counts.succeeded += 1;
    } catch (error) {
      counts.failed += 1;
      report.inspection.push({ url: entry.url, error: googleError(error), status: error.status || null });
      if ([429, 401, 403].includes(error.status)) {
        report.stopReason = { status: error.status, url: entry.url, reason: error.status === 429 ? "quota_or_rate_limit" : "authorization" };
        report.errors.push({ stage: "inspection_stopped", message: `Further inspections were not attempted after HTTP ${error.status}` });
        break;
      }
    }
  }
  report.inspected = report.inspection.length;
  if (!selected.length) report.errors.push({ stage: "inspection", message: "No URLs were selected for the required inspection" });
  const stages = ["page_analytics", "query_analytics", "sitemaps"];
  const results = await Promise.allSettled([
    querySearchAnalytics(accessToken, property, ["page"], fetchTimeoutMs, now),
    querySearchAnalytics(accessToken, property, ["query"], fetchTimeoutMs, now),
    listSearchConsoleSitemaps(accessToken, property, fetchTimeoutMs)
  ]);
  for (let index = 0; index < results.length; index++) {
    const result = results[index];
    if (result.status === "rejected") {
      report.errors.push({ stage: stages[index], message: googleError(result.reason) });
      continue;
    }
    try {
      if (index === 0) report.analytics.pages = normalizeAnalytics(result.value.rows, ["page"]);
      if (index === 1) report.analytics.queries = normalizeAnalytics(result.value.rows, ["query"]).slice(0, 250);
      if (index === 2) report.sitemaps = result.value;
    } catch {
      report.errors.push({ stage: stages[index], message: "Google response could not be read" });
    }
  }
  report.analytics.opportunities = report.analytics.pages
    .filter((row) => row.impressions >= 10 && row.position >= 4 && row.position <= 20 && row.ctr < 0.08)
    .sort((a, b) => b.impressions - a.impressions).slice(0, 30);
  if (submitSitemap) {
    try { report.sitemapSubmitted = await submitSearchConsoleSitemap(accessToken, property, sitemapUrl, fetchTimeoutMs); }
    catch (error) { report.errors.push({ stage: "sitemap_submission", message: googleError(error) }); }
  }
  report.status = counts.failed || counts.unattempted || report.errors.length ? "INCOMPLETE" : (counts.deferred ? "SAMPLED" : "COMPLETE");
  return report;
}

async function runPageSpeed(priorityUrls, timeoutMs) {
  const key = process.env.PAGESPEED_API_KEY;
  if (!key) return { configured: false, skippedReason: "PAGESPEED_API_KEY is not configured" };
  const results = await mapLimit(priorityUrls, 2, async (url) => {
    const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
    endpoint.searchParams.set("url", url);
    endpoint.searchParams.set("strategy", "mobile");
    endpoint.searchParams.append("category", "performance");
    endpoint.searchParams.append("category", "seo");
    endpoint.searchParams.set("key", key);
    try {
      const body = await fetchJson(endpoint, {}, timeoutMs);
      const audits = body.lighthouseResult?.audits || {};
      const categories = body.lighthouseResult?.categories || {};
      return {
        url,
        performance: categories.performance?.score != null ? Math.round(categories.performance.score * 100) : null,
        seo: categories.seo?.score != null ? Math.round(categories.seo.score * 100) : null,
        lcpMs: audits["largest-contentful-paint"]?.numericValue || null,
        cls: audits["cumulative-layout-shift"]?.numericValue || null,
        tbtMs: audits["total-blocking-time"]?.numericValue || null,
        speedIndexMs: audits["speed-index"]?.numericValue || null,
        fetchedAt: body.analysisUTCTimestamp || null
      };
    } catch (error) {
      return { url, error: googleError(error), status: error.status || null };
    }
  });
  return { configured: true, strategy: "mobile", results };
}

async function runCrux(origin, priorityUrls, timeoutMs) {
  const key = process.env.CRUX_API_KEY || process.env.PAGESPEED_API_KEY;
  if (!key) return { configured: false, skippedReason: "CRUX_API_KEY (or PAGESPEED_API_KEY) is not configured" };
  const metrics = [
    "largest_contentful_paint",
    "interaction_to_next_paint",
    "cumulative_layout_shift",
    "experimental_time_to_first_byte"
  ];
  const targets = [{ origin }, ...priorityUrls.slice(0, 3).map((url) => ({ url }))];
  const results = await mapLimit(targets, 2, async (target) => {
    try {
      const body = await fetchJson(`https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=${encodeURIComponent(key)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...target, formFactor: "PHONE", metrics })
      }, timeoutMs);
      const record = body.record || {};
      const p75 = {};
      for (const metric of metrics) p75[metric] = record.metrics?.[metric]?.percentiles?.p75 ?? null;
      return { target, formFactor: "PHONE", p75, collectionPeriod: record.collectionPeriod || null };
    } catch (error) {
      return { target, error: googleError(error), status: error.status || null };
    }
  });
  return { configured: true, results };
}

function deriveIssues(publicAudit, searchConsole) {
  const issues = [];
  for (const page of publicAudit) {
    if (!page || page.error) {
      issues.push({ severity: "high", type: page?.type || "fetch_error", url: page?.url || null, detail: page?.error || "Unknown fetch error" });
      continue;
    }
    if (page.status !== 200) issues.push({ severity: "high", type: "http_status", url: page.url, detail: `HTTP ${page.status}` });
    if (page.redirected) issues.push({ severity: "medium", type: "sitemap_redirect", url: page.url, detail: `Final URL: ${page.finalUrl}` });
    if (/\b(?:noindex|none)\b/i.test(`${page.robots || ""} ${page.xRobotsTag || ""}`)) issues.push({ severity: "high", type: "noindex", url: page.url, detail: `${page.robots || ""} ${page.xRobotsTag || ""}`.trim() });
    if (page.canonical && page.canonical !== page.url) issues.push({ severity: "high", type: "canonical_mismatch", url: page.url, detail: page.canonical });
    if (page.h1Count !== 1) issues.push({ severity: "medium", type: "h1_count", url: page.url, detail: `Found ${page.h1Count}` });
  }
  if (searchConsole?.status === "NOT_CONFIGURED") issues.push({ severity: "high", type: "gsc_not_configured", url: null, detail: searchConsole.skippedReason });
  for (const error of searchConsole?.errors || []) issues.push({ severity: "high", type: `gsc_${error.stage}`, url: null, detail: error.message });
  if (searchConsole?.configured) {
    for (const item of searchConsole.inspection || []) {
      if (item.error) {
        issues.push({ severity: "high", type: "gsc_inspection_error", url: item.url, detail: item.error });
        continue;
      }
      if (item.verdict && item.verdict !== "PASS") issues.push({ severity: "high", type: "gsc_verdict", url: item.url, detail: item.coverageState || item.verdict });
      if (item.googleCanonical && item.userCanonical && item.googleCanonical !== item.userCanonical) {
        issues.push({ severity: "high", type: "google_canonical_differs", url: item.url, detail: `Google: ${item.googleCanonical} | User: ${item.userCanonical}` });
      }
    }
  }
  return issues;
}

export function buildMarkdown(report) {
  const gsc = report.searchConsole;
  const passVerdicts = gsc?.configured ? gsc.inspection.filter((item) => item.verdict === "PASS").length : null;
  const lines = [
    "# SEO Control Center Report",
    "",
    `Generated: ${report.generatedAt}`,
    `Run status: ${report.status || "UNSPECIFIED"}`,
    `Effective mode: ${report.summary.mode || "unspecified"}`,
    `Sitemap URLs: ${report.summary.sitemapUrls}`,
    `Public HTTP 200: ${report.summary.public200}/${report.summary.sitemapUrls}`,
    `Critical/high issues: ${report.summary.highIssues}`,
    `Total issues: ${report.issues.length}`,
    ""
  ];
  if (report.summary.mode === "public_only") {
    lines.push("This public audit does not establish Google indexing status.");
    lines.push(report.summary.requestedMode === "public_only" ? "Explicit public_only mode: no Google APIs were called." : "Auto mode: Search Console was not inspected; configured PageSpeed/CrUX checks may run.", "");
  }
  lines.push(`Search Console status: ${gsc?.status || "NOT_CONFIGURED"}`);
  if (gsc?.counts) {
    const counts = gsc.counts;
    lines.push(`Inspection scope: ${gsc.scope}; available ${counts.available}, requested ${counts.requested}, attempted ${counts.attempted}, succeeded ${counts.succeeded}, failed ${counts.failed}, unattempted ${counts.unattempted}, deferred ${counts.deferred}`);
  }
  if (gsc?.sampling) lines.push(`Sample: ${gsc.sampling.date}; ${gsc.sampling.strategy}; per-run limit ${gsc.sampling.limit} (not a stored daily quota)`, "");
  if (gsc?.configured) {
    lines.push(`Search Console inspected: ${gsc.inspected}`, `PASS verdicts: ${passVerdicts}/${gsc.inspected}`, `SEO opportunities: ${gsc.analytics.opportunities.length}`, "");
  } else {
    lines.push(`Search Console: SKIPPED — ${gsc?.skippedReason || "not configured"}`, "");
  }
  if (gsc?.analytics) lines.push(`Search Analytics scope: property (${gsc.analytics.property}); includes the whole Search Console property and may include other subdomains.`, "");
  lines.push(`PageSpeed: ${report.pageSpeed.configured ? "enabled" : `SKIPPED — ${report.pageSpeed.skippedReason}`}`);
  lines.push(`CrUX: ${report.crux.configured ? "enabled" : `SKIPPED — ${report.crux.skippedReason}`}`, "");
  if (report.issues.length) {
    lines.push("## Issues", "");
    for (const issue of report.issues.slice(0, 100)) lines.push(`- [${issue.severity.toUpperCase()}] ${issue.type}: ${issue.url || "site"} — ${issue.detail}`);
    lines.push("");
  }
  if (gsc?.configured && gsc.analytics.opportunities.length) {
    lines.push("## Search opportunities", "");
    for (const row of gsc.analytics.opportunities.slice(0, 20)) {
      lines.push(`- ${row.page} — ${Math.round(row.impressions)} impressions, position ${row.position.toFixed(1)}, CTR ${(row.ctr * 100).toFixed(1)}%`);
    }
    lines.push("");
  }
  return `${lines.join("\n")}\n`;
}

export async function runSeoControlCenter(options = {}) {
  const config = monitorOptions(options);
  const { origin, sitemapUrl, property, priorityUrls, mode, fetchTimeoutMs } = config;
  const sitemap = await fetchSitemap(sitemapUrl, origin, fetchTimeoutMs);
  const outOfScope = new Map();
  for (const entry of sitemap.entries) {
    try {
      const absolute = new URL(entry.url).href;
      siteUrl(absolute, origin, "Sitemap entry");
      if (property && !propertyContains(property, absolute)) throw new Error("Sitemap entry is outside the configured property");
    } catch {
      outOfScope.set(entry.url, "Sitemap entry must be an absolute HTTPS URL on the configured origin and property");
    }
  }
  const publicAudit = await mapLimit(sitemap.entries, config.httpConcurrency, async (entry) => {
    if (outOfScope.has(entry.url)) return { url: entry.url, lastmod: entry.lastmod, type: "out_of_scope_url", error: outOfScope.get(entry.url) };
    try { return await auditPublicUrl(entry, config); }
    catch (error) { return { url: entry.url, lastmod: entry.lastmod, error: error.message }; }
  });
  const blocked = outOfScope.size > 0;
  const explicitPublicOnly = config.requestedMode === "public_only";
  const skipped = { configured: false, status: "NOT_REQUESTED", skippedReason: blocked ? "Sitemap scope validation failed; Google APIs were not called" : "Explicit public_only mode disables all Google APIs" };
  const idleCounts = { available: sitemap.entries.length, requested: 0, attempted: 0, succeeded: 0, failed: 0, unattempted: 0, deferred: sitemap.entries.length };
  const searchConsole = mode === "public_only" ? { ...skipped, skippedReason: explicitPublicOnly ? skipped.skippedReason : "No Google service-account credentials configured; Search Console was not inspected", scope: "none", inspected: 0, inspection: [], counts: { ...idleCounts } }
    : blocked ? { configured: false, status: "INCOMPLETE", scope: "none", inspected: 0, inspection: [], counts: { ...idleCounts }, errors: [{ stage: "scope", message: "Inspection was not attempted because the sitemap contains out-of-scope URLs" }] }
    : await runSearchConsole(sitemap.entries, config);
  const [pageSpeed, crux] = explicitPublicOnly || blocked ? [{ ...skipped }, { ...skipped }] : await Promise.all([
    runPageSpeed(priorityUrls, fetchTimeoutMs),
    runCrux(origin, priorityUrls, fetchTimeoutMs)
  ]);
  const issues = deriveIssues(publicAudit, searchConsole);
  const report = {
    version: 2,
    generatedAt: config.now.toISOString(),
    status: publicAudit.some((page) => page.error) ? "INCOMPLETE" : (mode === "public_only" ? "PUBLIC_ONLY" : searchConsole.status),
    origin,
    sitemapUrl,
    property,
    priorityUrls,
    summary: {
      mode,
      requestedMode: config.requestedMode,
      gscStatus: searchConsole.status,
      sitemapUrls: sitemap.entries.length,
      public200: publicAudit.filter((page) => page?.status === 200).length,
      highIssues: issues.filter((issue) => issue.severity === "high").length,
      gscConfigured: Boolean(searchConsole.configured),
      pageSpeedConfigured: Boolean(pageSpeed.configured),
      cruxConfigured: Boolean(crux.configured)
    },
    sitemap: { contentType: sitemap.contentType, entries: sitemap.entries, duplicateEntries: sitemap.duplicateEntries },
    publicAudit,
    searchConsole,
    pageSpeed,
    crux,
    issues
  };
  return report;
}

export function reportExitCode(report) {
  if (!["PUBLIC_ONLY", "COMPLETE", "SAMPLED"].includes(report.status)) return 2;
  return report.summary.public200 !== report.summary.sitemapUrls || report.summary.highIssues > 0 ? 2 : 0;
}

async function writeReport(report, output, summary) {
  if (output) {
    const path = resolve(output);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, `${JSON.stringify(report, null, 2)}\n`);
  }
  if (summary) {
    const path = resolve(summary);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, buildMarkdown(report));
  }
}

async function selfTest() {
  const fixture = `<?xml version="1.0"?><urlset><url><loc>https://example.com/</loc><lastmod>2026-08-30</lastmod></url><url><loc>https://example.com/a/</loc></url></urlset>`;
  const entries = parseSitemap(fixture);
  if (entries.length !== 2 || entries[0].lastmod !== "2026-08-30") throw new Error("Sitemap parser self-test failed");
  const signals = extractHtmlSignals('<html><head><title>Test page</title><link rel="canonical" href="/a/"><meta name="robots" content="index, follow"><meta name="description" content="Description"></head><body><h1>Hello</h1><p>Useful text here</p></body></html>', "https://example.com/a/");
  if (signals.canonical !== "https://example.com/a/" || signals.h1Count !== 1 || signals.title !== "Test page") throw new Error("HTML signal self-test failed");
  const markdown = buildMarkdown({ generatedAt: todayIso(), summary: { sitemapUrls: 2, public200: 2, highIssues: 0 }, issues: [], searchConsole: { configured: false, skippedReason: "test" }, pageSpeed: { configured: false, skippedReason: "test" }, crux: { configured: false, skippedReason: "test" } });
  if (!markdown.includes("Sitemap URLs: 2")) throw new Error("Markdown self-test failed");
  console.log("SEO Control Center self-test passed.");
}

async function cli() {
  const args = parseArgs(process.argv.slice(2));
  if (args["self-test"]) return selfTest();
  const report = await runSeoControlCenter({
    mode: args.mode, origin: args.origin, sitemapUrl: args.sitemap, property: args.property,
    priorityUrls: typeof args["priority-urls"] === "string" ? args["priority-urls"].split(",").map((url) => url.trim()).filter(Boolean) : undefined,
    inspectionLimit: args["inspection-limit"], inspectionDelayMs: args["inspection-delay-ms"],
    fetchTimeoutMs: args["fetch-timeout-ms"], samplingDate: args["sampling-date"],
    submitSitemap: args["submit-sitemap"] === true || args["submit-sitemap"] === "true"
  });
  await writeReport(report, args.output || "seo-reports/latest.json", args.summary || "seo-reports/latest.md");
  console.log(buildMarkdown(report));
  process.exitCode = reportExitCode(report);
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isCli) cli().catch((error) => {
  console.error(`SEO Control Center failed: ${error.stack || error.message}`);
  process.exitCode = 1;
});

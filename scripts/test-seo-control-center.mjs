import assert from "node:assert/strict";
import { createPrivateKey, generateKeyPairSync } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";

const target = process.env.SEO_MONITOR_MODULE
  ? pathToFileURL(resolve(process.env.SEO_MONITOR_MODULE))
  : new URL("./seo-control-center.mjs", import.meta.url);
const beforeImportFetch = globalThis.fetch;
let importRequests = 0;
globalThis.fetch = async () => { importRequests += 1; throw new Error("Import must not fetch"); };
const monitor = await import(target.href);
globalThis.fetch = beforeImportFetch;

const ORIGIN = "https://portfolio.example";
const PROPERTY = "sc-domain:portfolio.example";
const ROOT = `${ORIGIN}/`;
const URLS = [ROOT, ...["a", "b", "c", "d", "e", "f"].map((path) => `${ORIGIN}/${path}/`)];
const ENV_KEYS = ["GSC_SERVICE_ACCOUNT_JSON", "GOOGLE_APPLICATION_CREDENTIALS", "GOOGLE_CLIENT_EMAIL", "GOOGLE_PRIVATE_KEY", "PAGESPEED_API_KEY", "CRUX_API_KEY", "SEO_ORIGIN", "SEO_SITEMAP_URL", "GSC_SITE_PROPERTY", "SEO_PRIORITY_URLS", "SEO_MODE", "SEO_INSPECTION_LIMIT", "SEO_INSPECTION_DELAY_MS", "SEO_FETCH_TIMEOUT_MS", "SEO_HTTP_CONCURRENCY"];
const privateKey = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } }).privateKey;
const credentials = JSON.stringify({ client_email: "fixture@example.invalid", private_key: privateKey });
const baseOptions = { origin: ORIGIN, sitemapUrl: `${ORIGIN}/sitemap.xml`, property: PROPERTY, priorityUrls: [ROOT], inspectionDelayMs: 150, samplingDate: "2026-12-04" };

function response(url, body, status = 200, headers = {}) {
  const result = new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "content-type": typeof body === "string" ? "text/html" : "application/json", ...headers } });
  Object.defineProperty(result, "url", { value: url });
  return result;
}

async function withFixture(options, run) {
  const saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  const calls = [];
  const urls = options.urls || URLS.slice(0, 3);
  for (const key of ENV_KEYS) delete process.env[key];
  if (options.credentials) process.env.GSC_SERVICE_ACCOUNT_JSON = credentials;
  if (options.environmentPair) { process.env.GOOGLE_CLIENT_EMAIL = "fixture@example.invalid"; process.env.GOOGLE_PRIVATE_KEY = privateKey.replace(/\n/g, "\\n"); }
  if (options.apiKeys) { process.env.PAGESPEED_API_KEY = "fixture-key"; process.env.CRUX_API_KEY = "fixture-key"; }
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const method = init.method || "GET";
    const call = { url, method, startedAt: performance.now(), init };
    calls.push(call);
    if (options.intercept) {
      const intercepted = await options.intercept(call);
      if (intercepted) return intercepted;
    }
    if (url === `${ORIGIN}/sitemap.xml`) return response(url, `<urlset>${urls.map((loc) => `<url><loc>${loc}</loc><lastmod>2026-12-03</lastmod></url>`).join("")}</urlset>`, 200, { "content-type": "application/xml" });
    if (urls.includes(url) && new URL(url).origin === ORIGIN) return response(url, `<title>Fixture</title><link rel="canonical" href="${url}"><meta name="robots" content="index, follow"><h1>Fixture</h1><p>Useful content.</p>`);
    if (url === "https://oauth2.googleapis.com/token") return response(url, { access_token: "fixture-token" });
    if (url === "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect") {
      const requested = JSON.parse(init.body).inspectionUrl;
      if (requested === options.failedInspection) return response(url, { error: { message: "Fixture rate limit" } }, 429);
      if (requested === options.emptyInspection) return response(url, { inspectionResult: {} });
      return response(url, { inspectionResult: { indexStatusResult: { verdict: "PASS", coverageState: "Submitted and indexed", googleCanonical: requested, userCanonical: requested } } });
    }
    if (url.includes("/searchAnalytics/query")) return response(url, { rows: [] });
    if (url.endsWith("/sitemaps") && method === "GET") return response(url, { sitemap: [{ path: `${ORIGIN}/sitemap.xml`, lastSubmitted: "2026-12-01T01:00:00Z", lastDownloaded: "2026-12-03T02:00:00Z", errors: "0", warnings: "0" }] });
    if (url.includes("/sitemaps/") && method === "PUT") return response(url, "");
    if (url.includes("pagespeedonline")) return response(url, {});
    if (url.includes("chromeuxreport")) return response(url, {});
    throw new Error("Unexpected fixture request");
  };
  try { return await run({ calls, urls }); }
  finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
}

const googleCalls = (calls) => calls.filter((call) => new URL(call.url).hostname.endsWith("googleapis.com"));
const inspections = (calls) => calls.filter((call) => call.url.includes("urlInspection/index:inspect"));

test("importing the monitor has no network or CLI side effects", () => {
  assert.equal(importRequests, 0);
  assert.equal(typeof monitor.runSeoControlCenter, "function");
});

test("require_gsc preserves public report when credentials are missing", async () => {
  await withFixture({}, async ({ calls }) => {
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
    assert.equal(report.summary.public200, 3);
    assert.equal(report.status, "NOT_CONFIGURED");
    assert.equal(report.searchConsole.status, "NOT_CONFIGURED");
    assert.equal(monitor.reportExitCode(report), 2);
    assert.equal(googleCalls(calls).length, 0);
    assert.match(monitor.buildMarkdown(report), /NOT_CONFIGURED/);
  });
});

test("explicit public_only makes no Google request even with credentials and API keys", async () => {
  await withFixture({ credentials: true, environmentPair: true, apiKeys: true }, async ({ calls }) => {
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "public_only" });
    assert.equal(googleCalls(calls).length, 0);
    assert.equal(report.status, "PUBLIC_ONLY");
    assert.equal(report.summary.mode, "public_only");
    assert.equal(monitor.reportExitCode(report), 0);
    assert.equal(report.pageSpeed.configured, false);
    assert.equal(report.crux.configured, false);
  });
});

test("existing Google environment pair is usable without changing the JSON credential precedence", async () => {
  const env = { GOOGLE_CLIENT_EMAIL: "fixture@example.invalid", GOOGLE_PRIVATE_KEY: "line1\\nline2", GSC_SERVICE_ACCOUNT_JSON: credentials };
  assert.deepEqual(await monitor.loadServiceAccount(env), JSON.parse(credentials));
  delete env.GSC_SERVICE_ACCOUNT_JSON;
  assert.deepEqual(await monitor.loadServiceAccount(env), { client_email: "fixture@example.invalid", private_key: "line1\nline2" });
  assert.equal(env.GOOGLE_PRIVATE_KEY, "line1\\nline2");
  await assert.rejects(monitor.loadServiceAccount({ GOOGLE_CLIENT_EMAIL: "fixture@example.invalid" }));
  await assert.rejects(monitor.loadServiceAccount({ ...env, GSC_SERVICE_ACCOUNT_JSON: "invalid JSON" }));
  await withFixture({ environmentPair: true }, async ({ calls }) => {
    const report = await monitor.runSeoControlCenter(baseOptions);
    assert.equal(report.summary.mode, "require_gsc");
    assert.equal(report.status, "COMPLETE");
    assert.equal(calls.filter(call => call.url.includes("oauth2.googleapis.com/token")).length, 1);
  });
});

test("whitespace-only OAuth tokens cannot produce a successful Google connection", async () => {
  await withFixture({ credentials: true, intercept: call => call.url.includes("oauth2.googleapis.com/token") ? response(call.url, { access_token: "   " }) : null }, async ({ calls }) => {
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
    assert.equal(report.status, "INCOMPLETE");
    assert.equal(inspections(calls).length, 0);
  });
});

test("authentication failures identify a safe local or OAuth stage without forwarding error contents", async () => {
  let calls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { calls++; throw new Error("unexpected network"); };
  try {
    for (const [account, code] of [
      [{}, "CREDENTIAL_FIELDS_INVALID"],
      [{ client_email: "fixture@example.invalid", private_key: "not a PEM private key" }, "PRIVATE_KEY_PARSE_FAILED"],
      [{ client_email: "fixture@example.invalid", private_key: generateKeyPairSync("ec", { namedCurve: "prime256v1", privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } }).privateKey }, "PRIVATE_KEY_TYPE_UNSUPPORTED"],
    ]) {
      await assert.rejects(monitor.getGoogleAccessToken(account, ["https://www.googleapis.com/auth/webmasters.readonly"], 20), error => error.authCode === code && error.message === "Google authentication failed" && !error.cause);
    }
    assert.equal(calls, 0);
  } finally { globalThis.fetch = originalFetch; }
  const account = JSON.parse(credentials);
  const cases = [
    [() => { throw new TypeError("fixture-sensitive-network-detail"); }, "OAUTH_TRANSPORT_FAILED", undefined],
    [() => { throw new DOMException("fixture-sensitive-network-detail", "TimeoutError"); }, "OAUTH_TIMEOUT", undefined],
    [call => response(call.url, { error: "fixture-sensitive-network-detail" }, 400), "OAUTH_REJECTED", 400],
    [call => response(call.url, "fixture-sensitive-network-detail"), "OAUTH_RESPONSE_INVALID", undefined],
    [call => response(call.url, { access_token: " " }), "OAUTH_TOKEN_INVALID", undefined],
  ];
  for (const [intercept, code, status] of cases) {
    await withFixture({ intercept }, async ({ calls }) => {
      await assert.rejects(monitor.getGoogleAccessToken(account, ["https://www.googleapis.com/auth/webmasters.readonly"], 20), error => {
        assert.equal(error.authCode, code);
        assert.equal(error.status, status);
        assert.equal(error.message, "Google authentication failed");
        assert.equal(error.cause, undefined);
        return true;
      });
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, "https://oauth2.googleapis.com/token");
    });
  }
});

test("PEM repair preserves key material while restoring only envelope and line formatting", async () => {
  const originalDer = createPrivateKey(privateKey).export({ type: "pkcs8", format: "der" });
  const pkcs1 = createPrivateKey(privateKey).export({ type: "pkcs1", format: "pem" }).toString();
  const variants = [];
  for (const source of [privateKey, pkcs1]) {
    const lines = source.trim().split("\n");
    const begin = lines[0], end = lines.at(-1), body = lines.slice(1, -1).join("");
    variants.push(
      `${begin}${body}${end}`,
      ` \n${begin}  \t${body.match(/.{1,17}/g).join(" \t\r\n") }\n${end}\n `,
      `${begin}\\\n${body.match(/.{1,64}/g).join("\\\n")}\\\n${end}`,
    );
  }
  for (const value of [privateKey, ...variants]) {
    const normalized = monitor.normalizePrivateKeyPem(value);
    const resultDer = createPrivateKey(normalized).export({ type: "pkcs8", format: "der" });
    assert.deepEqual(resultDer, originalDer);
    const account = { client_email: "fixture@example.invalid", private_key: value };
    await withFixture({}, async ({ calls }) => {
      assert.equal(await monitor.getGoogleAccessToken(account, ["https://www.googleapis.com/auth/webmasters.readonly"], 20), "fixture-token");
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, "https://oauth2.googleapis.com/token");
    });
    assert.equal(account.private_key, value);
  }
});

test("PEM repair keeps malformed material before OAuth and leaves unsupported shapes unchanged", async () => {
  const lines = privateKey.trim().split("\n");
  const begin = lines[0], end = lines.at(-1), body = lines.slice(1, -1).join("");
  const invalid = [
    `${begin}${body.slice(0, -16)}${end}`,
    `${begin}${body.slice(0, 40)}!${body.slice(40)}${end}`,
    `${begin}${body}=x${end}`,
    `${begin}${body}-----END RSA PRIVATE KEY-----`,
    `${begin}AB==${end}`,
    JSON.stringify(privateKey),
    Buffer.from(privateKey).toString("base64"),
    `${begin}${body.slice(0, 40)}\\r${body.slice(40)}${end}`,
    `${begin}${body.slice(0, 40)}\\x\n${body.slice(40)}${end}`,
  ];
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("No network allowed"); };
  try {
    for (const value of invalid) {
      await assert.rejects(monitor.getGoogleAccessToken({ client_email: "fixture@example.invalid", private_key: value }, ["https://www.googleapis.com/auth/webmasters.readonly"], 20), error => error.authCode === "PRIVATE_KEY_PARSE_FAILED");
    }
    assert.equal(calls, 0);
    // Existing native parser behavior is unchanged; the fallback itself must
    // never extract a key from unrelated text or reinterpret another format.
    for (const value of ["no PEM data", JSON.stringify(privateKey), Buffer.from(privateKey).toString("base64"), `${begin}${body}!${end}`, `${begin}AB==${end}`, `${privateKey}\n${privateKey}`, `prefix${privateKey}`, `${privateKey}suffix`]) assert.equal(monitor.normalizePrivateKeyPem(value), value);
  } finally { globalThis.fetch = originalFetch; }
});

test("auto explicitly reports its effective mode and defaults to a public audit without credentials", async () => {
  await withFixture({}, async () => {
    const report = await monitor.runSeoControlCenter(baseOptions);
    assert.equal(report.summary.mode, "public_only");
    assert.equal(report.status, "PUBLIC_ONLY");
    assert.match(monitor.buildMarkdown(report), /does not establish Google indexing status/);
  });
  await withFixture({ credentials: true }, async () => {
    const report = await monitor.runSeoControlCenter(baseOptions);
    assert.equal(report.summary.mode, "require_gsc");
    assert.equal(report.status, "COMPLETE");
  });
});

test("a failed or empty inspection cannot produce a successful required GSC audit", async () => {
  for (const option of [{ failedInspection: URLS[1] }, { emptyInspection: URLS[1] }]) {
    await withFixture({ credentials: true, ...option }, async ({ calls }) => {
      const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
      assert.equal(report.summary.public200, 3);
      assert.equal(report.status, "INCOMPLETE");
      assert.deepEqual(report.searchConsole.counts, option.failedInspection
        ? { available: 3, requested: 3, attempted: 2, succeeded: 1, failed: 1, unattempted: 1, deferred: 0 }
        : { available: 3, requested: 3, attempted: 3, succeeded: 2, failed: 1, unattempted: 0, deferred: 0 });
      assert.equal(monitor.reportExitCode(report), 2);
      assert.equal(calls.filter((call) => call.method === "PUT").length, 0);
    });
  }
});

test("Google authentication and analytics failures retain a usable public report", async () => {
  for (const endpoint of ["oauth2.googleapis.com/token", "/searchAnalytics/query"]) {
    await withFixture({ credentials: true, intercept: (call) => call.url.includes(endpoint) ? response(call.url, { error: "fixture unavailable" }, 503) : null }, async () => {
      const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
      assert.equal(report.status, "INCOMPLETE");
      assert.equal(report.publicAudit.length, 3);
      assert.equal(monitor.reportExitCode(report), 2);
      assert.ok(report.searchConsole.errors.length > 0);
      assert.ok(!JSON.stringify(report).includes("fixture-token"));
      assert.ok(!JSON.stringify(report).includes("fixture@example.invalid"));
      if (endpoint.includes("oauth2")) assert.deepEqual(report.searchConsole.counts, { available: 3, requested: 3, attempted: 0, succeeded: 0, failed: 0, unattempted: 3, deferred: 0 });
    });
  }
});

test("daily samples prioritize known URLs, rotate the remainder, deduplicate, and report their scope", async () => {
  const selected = [];
  for (const date of ["2026-12-04", "2026-12-05"]) {
    await withFixture({ credentials: true, urls: [...URLS, URLS[1]] }, async ({ calls }) => {
      const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc", inspectionLimit: 3, samplingDate: date });
      const requested = inspections(calls).map((call) => JSON.parse(call.init.body).inspectionUrl);
      assert.equal(requested[0], ROOT);
      assert.equal(new Set(requested).size, 3);
      assert.equal(report.status, "SAMPLED");
      assert.equal(report.searchConsole.scope, "sample");
      assert.equal(report.searchConsole.sampling.date, date);
      assert.deepEqual(report.searchConsole.counts, { available: 7, requested: 3, attempted: 3, succeeded: 3, failed: 0, unattempted: 0, deferred: 4 });
      assert.equal(monitor.reportExitCode(report), 0);
      selected.push(requested.slice(1));
    });
  }
  assert.notDeepEqual(selected[0], selected[1]);
});

test("default sampling is bounded to 100 and inspections run serially at the configured minimum interval", async () => {
  await withFixture({ urls: Array.from({ length: 120 }, (_, index) => `${ORIGIN}/page-${index}/`) }, async () => {
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
    assert.deepEqual(report.searchConsole.counts, { available: 120, requested: 100, attempted: 0, succeeded: 0, failed: 0, unattempted: 100, deferred: 20 });
    assert.equal(report.searchConsole.scope, "sample");
    assert.equal(report.searchConsole.inspected, 0);
  });
  await withFixture({ credentials: true }, async ({ calls }) => {
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
    assert.equal(report.searchConsole.sampling.limit, 100);
    const starts = inspections(calls).map((call) => call.startedAt);
    for (let index = 1; index < starts.length; index++) assert.ok(starts[index] - starts[index - 1] >= 145, "Inspection requests must be spaced at least 150ms apart (5ms timer tolerance)");
  });
  for (const options of [{ inspectionLimit: 2001 }, { inspectionDelayMs: 149 }, { inspectionLimit: -1 }]) {
    await withFixture({}, async ({ calls }) => {
      await assert.rejects(monitor.runSeoControlCenter({ ...baseOptions, mode: "public_only", ...options }));
      assert.equal(calls.length, 0);
    });
  }
});

test("malformed credentials fail without leaking credential text into the retained report", async () => {
  await withFixture({}, async ({ calls }) => {
    const marker = "fixture-sensitive-text-must-not-appear";
    process.env.GSC_SERVICE_ACCOUNT_JSON = marker;
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
    assert.equal(report.status, "INCOMPLETE");
    assert.equal(report.summary.public200, 3);
    assert.equal(googleCalls(calls).length, 0);
    assert.ok(!JSON.stringify(report).includes(marker));
    assert.equal(monitor.reportExitCode(report), 2);
  });
});

test("sitemap submission remains opt-in and the report distinguishes lastSubmitted from lastDownloaded", async () => {
  for (const submitSitemap of [false, true]) {
    await withFixture({ credentials: true }, async ({ calls }) => {
      const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc", submitSitemap });
      assert.equal(calls.filter((call) => call.method === "PUT").length, Number(submitSitemap));
      assert.equal(report.searchConsole.sitemapSubmitted, submitSitemap);
      assert.equal(report.searchConsole.sitemaps[0].lastDownloaded, "2026-12-03T02:00:00Z");
      assert.equal(report.searchConsole.sitemaps[0].lastSubmitted, "2026-12-01T01:00:00Z");
    });
  }
  await withFixture({ credentials: true }, async ({ calls }) => {
    await assert.rejects(monitor.runSeoControlCenter({ ...baseOptions, mode: "public_only", submitSitemap: true }));
    assert.equal(googleCalls(calls).length, 0);
  });
});

test("another origin derives its own sitemap and priorities and rejects a mismatched property", async () => {
  await withFixture({}, async ({ calls }) => {
    const report = await monitor.runSeoControlCenter({ origin: ORIGIN, mode: "public_only" });
    assert.equal(report.sitemapUrl, `${ORIGIN}/sitemap.xml`);
    assert.deepEqual(report.priorityUrls, [ROOT]);
    assert.ok(calls.every((call) => new URL(call.url).origin === ORIGIN));
  });
  await withFixture({ credentials: true }, async ({ calls }) => {
    await assert.rejects(monitor.runSeoControlCenter({ ...baseOptions, property: "sc-domain:unrelated.example", mode: "require_gsc" }));
    assert.equal(calls.length, 0);
  });
});

test("out-of-origin or non-HTTPS sitemap entries are reported without crawling or inspecting them", async () => {
  const forbidden = ["https://unrelated.example/private/", "http://portfolio.example/insecure/"];
  await withFixture({ credentials: true, urls: [ROOT, ...forbidden] }, async ({ calls }) => {
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
    assert.equal(report.status, "INCOMPLETE");
    assert.ok(forbidden.every((url) => !calls.some((call) => call.url === url)));
    assert.ok(inspections(calls).every((call) => !forbidden.includes(JSON.parse(call.init.body).inspectionUrl)));
    assert.equal(report.issues.filter((issue) => issue.type === "out_of_scope_url").length, 2);
    assert.equal(monitor.reportExitCode(report), 2);
  });
});

test("a redirect outside the configured origin is never followed", async () => {
  await withFixture({ urls: [ROOT], intercept: (call) => call.url === ROOT ? response(call.url, "", 302, { location: "https://unrelated.example/" }) : null }, async ({ calls }) => {
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "public_only" });
    assert.equal(report.status, "INCOMPLETE");
    assert.ok(!calls.some((call) => call.url.startsWith("https://unrelated.example/")));
    assert.equal(monitor.reportExitCode(report), 2);
  });
});

test("a timed-out Google call preserves the report instead of hanging or throwing it away", async () => {
  await withFixture({ credentials: true, intercept: async (call) => {
    if (!call.url.includes("oauth2.googleapis.com/token")) return null;
    return new Promise((resolvePromise, reject) => {
      const keepAlive = setTimeout(() => reject(new Error("Timeout signal did not arrive")), 1000);
      call.init.signal.addEventListener("abort", () => { clearTimeout(keepAlive); reject(call.init.signal.reason); }, { once: true });
    });
  } }, async () => {
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc", fetchTimeoutMs: 25 });
    assert.equal(report.status, "INCOMPLETE");
    assert.equal(report.publicAudit.length, 3);
    assert.equal(monitor.reportExitCode(report), 2);
  });
});

test("the original offline self-test remains available", () => {
  const result = spawnSync(process.execPath, [fileURLToPath(target), "--self-test"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /SEO Control Center self-test passed/);
});

test("CLI writes JSON and Markdown before returning a nonzero required-GSC result", async () => {
  const directory = await mkdtemp(join(tmpdir(), "seo-monitor-test-"));
  try {
    const preload = join(directory, "fake-fetch.mjs");
    await writeFile(preload, `globalThis.fetch = async (input) => { const url = String(input); const xml = url.endsWith('/sitemap.xml'); const body = xml ? '<urlset><url><loc>${ROOT}</loc></url></urlset>' : '<link rel="canonical" href="${ROOT}"><h1>Fixture</h1>'; const response = new Response(body, {headers:{'content-type': xml ? 'application/xml' : 'text/html'}}); Object.defineProperty(response,'url',{value:url}); return response; };`);
    const env = { ...process.env };
    for (const key of ENV_KEYS) delete env[key];
    const result = spawnSync(process.execPath, ["--import", preload, fileURLToPath(target), "--mode=require_gsc", `--origin=${ORIGIN}`, `--property=${PROPERTY}`, `--output=${join(directory, "report.json")}`, `--summary=${join(directory, "report.md")}`], { encoding: "utf8", env });
    assert.equal(result.status, 2, result.stderr);
    assert.equal(JSON.parse(await readFile(join(directory, "report.json"), "utf8")).status, "NOT_CONFIGURED");
    assert.match(await readFile(join(directory, "report.md"), "utf8"), /NOT_CONFIGURED/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("auto preserves configured PageSpeed and CrUX without claiming Search Console was inspected", async () => {
  await withFixture({ apiKeys: true }, async ({ calls }) => {
    const report = await monitor.runSeoControlCenter(baseOptions);
    assert.equal(report.summary.requestedMode, "auto");
    assert.equal(report.searchConsole.inspected, 0);
    assert.equal(report.searchConsole.configured, false);
    assert.equal(report.pageSpeed.configured, true);
    assert.equal(report.crux.configured, true);
    assert.ok(googleCalls(calls).length > 0);
    assert.equal(inspections(calls).length, 0);
    assert.match(monitor.buildMarkdown(report), /Search Console was not inspected/);
    assert.doesNotMatch(monitor.buildMarkdown(report), /no Google APIs were called/i);
  });
});

test("quota or authorization errors stop further inspections without counting unattempted URLs as failures", async () => {
  for (const status of [429, 401, 403]) {
    await withFixture({ credentials: true, intercept: (call) => call.url.includes("urlInspection/index:inspect") ? response(call.url, { error: "fixture stop" }, status) : null }, async ({ calls }) => {
      const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
      assert.equal(inspections(calls).length, 1);
      assert.deepEqual(report.searchConsole.counts, { available: 3, requested: 3, attempted: 1, succeeded: 0, failed: 1, unattempted: 2, deferred: 0 });
      assert.equal(report.searchConsole.stopReason.status, status);
      assert.equal(report.status, "INCOMPLETE");
      assert.equal(monitor.reportExitCode(report), 2);
    });
  }
});

test("malformed or non-object Google JSON cannot masquerade as empty successful required checks", async () => {
  for (const endpoint of ["/searchAnalytics/query", "/sitemaps"]) {
    for (const payload of ["<html>Upstream error</html>", '"unexpected string"', [], null]) {
      await withFixture({ credentials: true, urls: [ROOT], intercept: (call) => call.url.endsWith(endpoint) ? response(call.url, payload) : null }, async () => {
        const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
        assert.equal(report.status, "INCOMPLETE");
        assert.equal(report.summary.public200, 1);
        assert.equal(monitor.reportExitCode(report), 2);
        assert.ok(report.searchConsole.errors.length > 0);
      });
    }
    await withFixture({ credentials: true, urls: [ROOT], intercept: (call) => call.url.endsWith(endpoint) ? response(call.url, {}) : null }, async () => {
      const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
      assert.equal(report.status, "COMPLETE");
      assert.equal(monitor.reportExitCode(report), 0);
      assert.equal(report.searchConsole.analytics.scope, "property");
      assert.equal(report.searchConsole.analytics.property, PROPERTY);
      assert.match(monitor.buildMarkdown(report), /whole Search Console property/);
    });
  }
});

test("restrictive robots and googlebot directives win despite attribute order or an older GSC PASS", async () => {
  const cases = [
    '<meta name="robots" content="index, follow"><meta name="googlebot" content="noindex">',
    '<meta content="noindex" name="robots">',
    '<meta name="robots" content="none">',
    '<meta name="robots" content="index"><meta name="robots" content="noindex">',
    '<meta CONTENT="none" NAME="Googlebot">'
  ];
  for (const directives of cases) {
    await withFixture({ credentials: true, urls: [ROOT], intercept: (call) => call.url === ROOT ? response(ROOT, `<link rel="canonical" href="${ROOT}">${directives}<h1>Fixture</h1>`) : null }, async () => {
      const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
      assert.equal(report.searchConsole.inspection[0].verdict, "PASS");
      assert.equal(report.issues.filter((issue) => issue.type === "noindex").length, 1);
      assert.equal(monitor.reportExitCode(report), 2);
    });
  }
});

test("script and comment examples do not become real robots directives or headings", async () => {
  const html = `<link rel="canonical" href="${ROOT}"><meta name="robots" content="index, follow"><!-- <meta name="robots" content="noindex"><h1>Example</h1> --><script>const example = '<meta name="googlebot" content="none"><h1>Example</h1>';</script><h1>Actual heading</h1>`;
  await withFixture({ urls: [ROOT], intercept: (call) => call.url === ROOT ? response(ROOT, html) : null }, async () => {
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "public_only" });
    assert.equal(report.publicAudit[0].robots, "index, follow");
    assert.equal(report.publicAudit[0].h1Count, 1);
    assert.equal(report.summary.highIssues, 0);
    assert.equal(monitor.reportExitCode(report), 0);
  });
});

test("escaped query URLs and CDATA retain their identity through public auditing and inspection", async () => {
  const queryUrl = `${ORIGIN}/product/?a=1&b=2`;
  const cdataUrl = `${ORIGIN}/cdata/`;
  const escaped = queryUrl.replace("&", "&amp;");
  const xml = `<urlset><url><loc>${escaped}</loc></url><url><loc><![CDATA[${cdataUrl}]]></loc></url></urlset>`;
  await withFixture({ credentials: true, urls: [queryUrl, cdataUrl], intercept: (call) => {
    if (call.url === `${ORIGIN}/sitemap.xml`) return response(call.url, xml, 200, { "content-type": "application/xml" });
    if (call.url === queryUrl) return response(call.url, `<link rel="canonical" href="${escaped}"><h1>Product</h1>`);
    return null;
  } }, async ({ calls }) => {
    const report = await monitor.runSeoControlCenter({ ...baseOptions, mode: "require_gsc" });
    assert.deepEqual(report.sitemap.entries.map((entry) => entry.url), [queryUrl, cdataUrl]);
    assert.deepEqual(inspections(calls).map((call) => JSON.parse(call.init.body).inspectionUrl).sort(), [queryUrl, cdataUrl].sort());
    assert.equal(report.searchConsole.counts.requested, 2);
    assert.equal(report.searchConsole.counts.succeeded, 2);
    assert.equal(report.publicAudit.find((page) => page.url === queryUrl).canonical, queryUrl);
    assert.equal(monitor.reportExitCode(report), 0);
  });
  assert.throws(() => monitor.parseSitemap('<urlset><url><loc><b>unsupported</b></loc></url></urlset>'), /Unsupported XML/);
});

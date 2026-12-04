import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runSeoControlCenter, reportExitCode } from "./seo-control-center.mjs";

const DEFAULT_REGISTRY = fileURLToPath(new URL("../ops/seo-control-center/sites.json", import.meta.url));
const MODES = new Set(["public_only", "require_gsc"]);
const SITE_KEYS = new Set(["id", "origin", "sitemapUrl", "property", "mode", "inspectionLimit", "inspectionDelayMs", "priorityUrls"]);

function httpsUrl(value, label, origin) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} must be a URL`);
  let url;
  try { url = new URL(value, origin); } catch { throw new Error(`${label} must be a valid URL`); }
  if (url.protocol !== "https:" || url.username || url.password || url.hash) throw new Error(`${label} must use HTTPS without credentials or fragments`);
  if (origin && url.origin !== origin) throw new Error(`${label} must stay on ${origin}`);
  return url;
}

function integerInRange(value, min, max, label) {
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${label} must be an integer between ${min} and ${max}`);
  return value;
}

export function validateRegistry(document) {
  if (!document || document.version !== 1 || !Array.isArray(document.sites) || !document.sites.length) throw new Error("Registry must have version 1 and a nonempty sites array");
  for (const key of Object.keys(document)) if (!["version", "sites"].includes(key)) throw new Error(`Unsupported registry root key: ${key}`);
  const ids = new Set();
  const properties = new Set();
  const origins = new Set();
  return document.sites.map((site) => {
    if (!site || typeof site !== "object" || Array.isArray(site)) throw new Error("Each registry site must be an object");
    for (const key of Object.keys(site)) if (!SITE_KEYS.has(key)) throw new Error(`Unsupported registry key: ${key}`);
    if (typeof site.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(site.id) || site.id.length > 64 || ids.has(site.id)) throw new Error("Site ids must be unique lowercase identifiers");
    const parsedOrigin = httpsUrl(site.origin, `${site.id}.origin`);
    if (parsedOrigin.pathname !== "/" || parsedOrigin.search) throw new Error(`${site.id}.origin must not contain a path or query`);
    const origin = parsedOrigin.origin;
    if (origins.has(origin)) throw new Error(`Duplicate origin: ${origin}`);
    const sitemapUrl = httpsUrl(site.sitemapUrl, `${site.id}.sitemapUrl`, origin).href;
    if (typeof site.property !== "string" || !site.property) throw new Error(`${site.id}.property is required`);
    if (site.property.startsWith("sc-domain:")) {
      const domain = site.property.slice(10);
      const parsedDomain = httpsUrl(`https://${domain}`, `${site.id}.property`);
      if (parsedDomain.hostname !== domain || parsedDomain.port || parsedDomain.pathname !== "/" || parsedDomain.search || !(parsedOrigin.hostname === domain || parsedOrigin.hostname.endsWith(`.${domain}`))) throw new Error(`${site.id}.property does not cover its origin`);
    } else {
      if (!/^https:\/\//i.test(site.property)) throw new Error(`${site.id}.property must be an absolute HTTPS property URL`);
      const property = httpsUrl(site.property, `${site.id}.property`, origin);
      if (property.pathname !== "/" || property.search || !site.property.endsWith("/")) throw new Error(`${site.id}.property must be the exact root URL-prefix property, including its trailing slash`);
    }
    if (properties.has(site.property)) throw new Error(`Duplicate Search Console property: ${site.property}`);
    if (!MODES.has(site.mode)) throw new Error(`${site.id}.mode must be public_only or require_gsc`);
    if (!Array.isArray(site.priorityUrls) || !site.priorityUrls.length) throw new Error(`${site.id}.priorityUrls must be a nonempty array`);
    const priorityUrls = [...new Set(site.priorityUrls.map((value) => httpsUrl(value, `${site.id}.priorityUrls`, origin).href))];
    const inspectionLimit = integerInRange(site.inspectionLimit, 1, 2000, `${site.id}.inspectionLimit`);
    if (priorityUrls.length > inspectionLimit) throw new Error(`${site.id}.inspectionLimit must cover its priority URLs`);
    const inspectionDelayMs = integerInRange(site.inspectionDelayMs, 150, 60000, `${site.id}.inspectionDelayMs`);
    ids.add(site.id); properties.add(site.property); origins.add(origin);
    return { id: site.id, origin, sitemapUrl, property: site.property, mode: site.mode, inspectionLimit, inspectionDelayMs, priorityUrls };
  });
}

export function selectSites(sites, ids = []) {
  if (!ids.length) return sites;
  if (new Set(ids).size !== ids.length) throw new Error("A site must not be selected twice");
  const unknown = ids.filter((id) => !sites.some((site) => site.id === id));
  if (unknown.length) throw new Error(`Unknown site ids: ${unknown.join(", ")}`);
  return sites.filter((site) => ids.includes(site.id));
}

export function makePlan(sites, mode) {
  if (mode && !MODES.has(mode)) throw new Error("mode must be public_only or require_gsc");
  return {
    status: "PLAN_ONLY",
    makesNetworkRequests: false,
    sendsIndexingRequests: false,
    submitsSitemaps: false,
    quotaNote: "inspectionLimit is a per-run sample budget, not a persistent daily quota allowance.",
    sites: sites.map((site) => ({ ...site, mode: mode || site.mode }))
  };
}

function safeCell(value) {
  return String(value ?? "—").replace(/[\r\n|]/g, " ");
}

export function portfolioMarkdown(report) {
  const lines = ["# SEO portfolio monitoring", "", `Generated: ${report.generatedAt}`, `Run status: ${report.status}`, "", "Google coverage below describes the selected sample only. A successful public audit does not establish Google indexing.", "", "| Site | Mode | Run | Google | Selected | Successful | Failed | Not attempted | Deferred |", "|---|---|---|---|---:|---:|---:|---:|---:|"];
  for (const site of report.sites) {
    const counts = site.report?.searchConsole?.counts || {};
    lines.push(`| ${safeCell(site.id)} | ${safeCell(site.mode)} | ${safeCell(site.status)} | ${safeCell(site.report?.searchConsole?.status || site.report?.summary?.gscStatus || "UNAVAILABLE")} | ${safeCell(counts.requested)} | ${safeCell(counts.succeeded)} | ${safeCell(counts.failed)} | ${safeCell(counts.unattempted)} | ${safeCell(counts.deferred)} |`);
  }
  lines.push("", "No Request Indexing or sitemap submission is performed by this portfolio runner.", "Reports containing Google account data belong in private storage, not public GitHub logs or artifacts.", "");
  return lines.join("\n");
}

export async function runPortfolio(sites, { mode, outputDir } = {}, runSite = runSeoControlCenter) {
  const plan = makePlan(validateRegistry({ version: 1, sites }), mode);
  if (!sites.length) throw new Error("No sites selected");
  const report = { generatedAt: new Date().toISOString(), status: "RUNNING", sites: [] };
  if (outputDir) await mkdir(resolve(outputDir), { recursive: true });
  for (const site of plan.sites) {
    let result;
    try {
      const siteReport = await runSite({ ...site, submitSitemap: false });
      const exitCode = reportExitCode(siteReport);
      result = { id: site.id, mode: site.mode, status: siteReport.status, exitCode, report: siteReport };
    } catch {
      // Do not copy arbitrary provider errors into the aggregate log or expose credentials.
      result = { id: site.id, mode: site.mode, status: "ERROR", exitCode: 1, error: "Site monitoring failed before a report was available; inspect the site's private runtime diagnostics." };
    }
    report.sites.push(result);
    if (outputDir) {
      try {
        await writeFile(join(resolve(outputDir), `${site.id}.json`), `${JSON.stringify(result, null, 2)}\n`, { mode: 0o600 });
      } catch {
        result.status = "REPORT_WRITE_FAILED";
        result.exitCode = result.exitCode || 1;
        result.storageError = "The private site report could not be saved; remaining sites will still be checked.";
      }
    }
  }
  report.failedSites = report.sites.filter((site) => site.exitCode !== 0).length;
  report.status = report.failedSites ? "ATTENTION_REQUIRED" : "COMPLETED";
  if (outputDir) {
    await writeFile(join(resolve(outputDir), "portfolio.json"), `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
    await writeFile(join(resolve(outputDir), "portfolio.md"), portfolioMarkdown(report), { mode: 0o600 });
  }
  return report;
}

async function cli() {
  const args = {};
  for (const raw of process.argv.slice(2)) {
    if (raw === "--run" || raw === "--plan") { args[raw.slice(2)] = true; continue; }
    const match = raw.match(/^--(registry|sites|mode|output-dir)=(.+)$/);
    if (!match) throw new Error(`Unsupported argument: ${raw}`);
    args[match[1]] = match[2];
  }
  if (args.run && args.plan) throw new Error("Choose --plan or --run");
  const document = JSON.parse(await readFile(resolve(args.registry || DEFAULT_REGISTRY), "utf8"));
  const selectedIds = args.sites ? args.sites.split(",").map((id) => id.trim()) : [];
  if (selectedIds.some((id) => !id)) throw new Error("Site selection must contain nonempty ids");
  const sites = selectSites(validateRegistry(document), selectedIds);
  const plan = makePlan(sites, args.mode);
  if (!args.run) { console.log(JSON.stringify(plan, null, 2)); return; }
  const report = await runPortfolio(sites, { mode: args.mode, outputDir: args["output-dir"] || "seo-reports/portfolio" });
  console.log(portfolioMarkdown(report));
  if (report.failedSites) process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) cli().catch((error) => { console.error(`SEO portfolio: ${error.message}`); process.exitCode = 1; });

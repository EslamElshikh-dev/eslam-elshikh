import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isRetryableFailure, retryTransientLinks } from './retry-link-results.mjs';

// Inspect every failed response; never accept a blocked status globally.
export function classifyLinks(report, policy, exitCode) {
  if (![0, 2, '0', '2'].includes(exitCode)) throw new Error(`Unexpected lychee exit code: ${exitCode}`);
  for (const key of ['total', 'unique', 'successful', 'errors', 'timeouts', 'unknown', 'unsupported']) {
    if (!Number.isSafeInteger(report?.[key]) || report[key] < 0) throw new Error(`Invalid lychee counter: ${key}`);
  }
  if (!report.total || !report.unique || !report.successful || report.unique > report.total) throw new Error('Empty or incomplete link check');
  const excludes = report.excludes ?? 0;
  if (!Number.isSafeInteger(excludes) || excludes < 0 || report.successful + report.errors + report.timeouts + report.unknown + report.unsupported + excludes !== report.total) throw new Error('Inconsistent lychee totals');
  if (!report.error_map || typeof report.error_map !== 'object' || Array.isArray(report.error_map)) throw new Error('Missing error_map');
  if (!Array.isArray(policy?.blocked403)) throw new Error('Missing reviewed 403 policy');
  if (!Array.isArray(policy.blocked429 ?? [])) throw new Error('Invalid reviewed 429 policy');
  const allowed = new Set(policy.blocked403);
  const rateLimited = new Set(policy.blocked429 ?? []);
  const grouped = new Map();
  let count = 0;
  for (const [source, entries] of Object.entries(report.error_map)) {
    if (!Array.isArray(entries)) throw new Error(`Invalid error entries for ${source}`);
    for (const entry of entries) {
      if (typeof entry?.url !== 'string' || typeof entry.status?.text !== 'string') throw new Error('Malformed failed response');
      count++;
      const code = entry.status.code;
      const blocked = (code === 403 && allowed.has(entry.url)) || (code === 429 && rateLimited.has(entry.url));
      // Cached and fresh responses to the same URL are one issue, with all
      // references retained in the occurrence count.
      const key = JSON.stringify([entry.url, code, code === undefined ? [entry.status.text, entry.status.details] : null]);
      if (!grouped.has(key)) grouped.set(key, { url: entry.url, code, text: entry.status.text, details: entry.status.details, blocked, sources: new Set(), occurrences: 0 });
      const item = grouped.get(key);
      item.sources.add(source);
      item.occurrences++;
    }
  }
  if (count !== report.errors) throw new Error(`Error report is incomplete: ${count} records for ${report.errors} errors`);
  const issues = [...grouped.values()].sort((a, b) => a.url.localeCompare(b.url));
  const blocked = issues.filter(item => item.blocked);
  const failures = issues.filter(item => !item.blocked);
  const unclassified = report.timeouts + report.unknown + report.unsupported;
  if (Number(exitCode) === 0 && (count || unclassified)) throw new Error('Lychee exit code contradicts reported failures');
  if (Number(exitCode) === 2 && !count && !unclassified) throw new Error('Lychee failed without reported failures');
  return { blocked, failures, unclassified, failed: failures.length > 0 || unclassified > 0 };
}

const cell = value => String(value).replaceAll('|', '\\|').replace(/[\r\n]/g, ' ');
const response = item => item.attempts?.length
  ? `${item.initialCodes.join(', ')} → ${item.attempts.map(attempt => `${attempt.transport ? `${attempt.transport}: ` : ''}${attempt.code ?? attempt.text}`).join(' → ')}: ${item.text}`
  : `${item.code ?? ''} ${item.text}`;
export function formatReport(report, result) {
  const lines = [
    '## Link quality results', '',
    `Initial scan: ${report.total} references (${report.unique} unique); ${report.successful} successful references.`,
    `Blocking failures: ${result.failures.length}; recovered after fresh verification: ${result.recovered?.length ?? 0}; blocked automated checks: ${result.blocked.length}; timeouts/unknown/unsupported: ${result.unclassified}.`, '',
    'Only a fresh HTTP 2xx response to the original URL can resolve a retryable failure. Explicit HTTP/2 protocol errors are rechecked using HTTP/1.1 with TLS and redirect validation. Persistent HTTP 408/429/500/502/503/504 responses remain blocking availability failures; HTTP 404/410 indicate missing resources. Other verification errors remain blocking.', '',
    'A reviewed automated block is **unverified**, not a successful link. Only the exact reviewed URL and status pair is non-blocking; new 403/429 responses are never added to the policy automatically. Raw initial and retry reports are retained.', ''
  ];
  if (result.retryError) lines.push(`**Retry infrastructure error — quality gate remains failed:** ${cell(result.retryError)}`, '');
  if (result.retrySkipped) lines.push(`${result.retrySkipped} transient failures exceeded the 50-URL retry budget and remain blocking.`, '');
  for (const [title, items] of [
    ['Broken links — HTTP 404/410', result.failures.filter(item => [404, 410].includes(item.code))],
    ['Unresolved transient availability failures', result.failures.filter(isRetryableFailure)],
    ['Other blocking verification failures', result.failures.filter(item => ![404, 410].includes(item.code) && !isRetryableFailure(item))],
    ['Recovered transient failures — verified with a fresh HTTP 2xx response', result.recovered ?? []],
    ['Blocked automated verification — manual review remains necessary', result.blocked]
  ]) {
    if (!items.length) continue;
    lines.push(`### ${title}`, '', '| URL | Response | References | Example source |', '| --- | --- | --- | --- |');
    for (const item of items) lines.push(`| ${cell(item.url)} | ${cell(response(item))} | ${item.occurrences} | ${cell([...item.sources][0])} |`);
    lines.push('');
  }
  return lines.join('\n') + '\n';
}

async function main() {
  const arg = (name, fallback) => process.argv.find(value => value.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
  const report = JSON.parse(await readFile(arg('input', 'lychee/results.json'), 'utf8'));
  const policy = JSON.parse(await readFile(new URL('../ops/link-check-policy.json', import.meta.url), 'utf8'));
  const initial = classifyLinks(report, policy, process.env.LYCHEE_EXIT_CODE ?? '');
  const result = await retryTransientLinks(initial);
  const markdown = formatReport(report, result);
  const output = arg('output', 'lychee/classified.md');
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, markdown);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown);
  console.log(`Link check: ${report.unique} unique URLs; ${result.failures.length} blocking failures; ${result.recovered.length} recovered transient failures; ${result.blocked.length} blocked automated checks.`);
  if (result.recovered.length) console.log(`::warning::${result.recovered.length} transient failures recovered after fresh verification. Initial errors and retry responses are retained in the link reports.`);
  if (result.retryError) console.error(`Retry infrastructure error: ${result.retryError}`);
  if (result.blocked.length) console.log(`::warning::${result.blocked.length} reviewed URLs blocked automated verification (HTTP 403/429). See the summary and raw report; they are not marked healthy.`);
  for (const item of result.failures) console.error(`${item.text}: ${item.url}`);
  if (result.failed) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(`Link validation failed: ${error.message}`); process.exitCode = 1; });
}

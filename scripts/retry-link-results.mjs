import { execFile } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { checkWithHttp1, isHttp2ProtocolError } from './retry-http1-links.mjs';

const exec = promisify(execFile);
const retryable = new Set([408, 429, 500, 502, 503, 504]);
export const isTransientHttp = code => retryable.has(code);
export const isRetryableFailure = issue => isTransientHttp(issue.code) || isHttp2ProtocolError(issue);

// A retry is evidence only when every requested URL has a fresh, explicit
// terminal response. Missing, cached, excluded or malformed results fail closed.
export function validateRetryReport(report, urls, exitCode) {
  if (![0, 2, '0', '2'].includes(exitCode)) throw new Error(`Unexpected retry exit code: ${exitCode}`);
  for (const key of ['total', 'unique', 'successful', 'errors', 'timeouts', 'unknown', 'unsupported', 'excludes', 'cached', 'remaps']) {
    if (!Number.isSafeInteger(report?.[key]) || report[key] < 0) throw new Error(`Invalid retry counter: ${key}`);
  }
  const expected = new Set(urls);
  if (!expected.size || expected.size !== urls.length || report.total !== expected.size || report.unique !== expected.size || report.detailed_stats !== true) throw new Error('Incomplete retry inventory');
  if (report.excludes || report.cached || report.remaps || report.unknown || report.unsupported) throw new Error('Retry contains unchecked or substituted URLs');
  const responses = new Map();
  for (const [key, counter] of [['success_map', 'successful'], ['error_map', 'errors'], ['timeout_map', 'timeouts']]) {
    const map = report[key];
    if (!map || typeof map !== 'object' || Array.isArray(map)) throw new Error(`Missing retry ${key}`);
    let count = 0;
    for (const entries of Object.values(map)) {
      if (!Array.isArray(entries)) throw new Error(`Invalid retry ${key}`);
      for (const entry of entries) {
        if (!expected.has(entry?.url) || responses.has(entry.url) || typeof entry.status?.text !== 'string') throw new Error('Unexpected, duplicate or malformed retry response');
        const { code } = entry.status;
        if (code !== undefined && (!Number.isInteger(code) || code < 100 || code > 599)) throw new Error('Invalid retry HTTP code');
        const success = Number.isInteger(code) && code >= 200 && code <= 299;
        if ((key === 'success_map') !== success) throw new Error('Retry response contradicts its result category');
        if (key === 'timeout_map' && code !== undefined) throw new Error('Timeout contradicts an HTTP response');
        responses.set(entry.url, { ...entry.status, success });
        count++;
      }
    }
    if (count !== report[counter]) throw new Error(`Incomplete retry ${key}`);
  }
  if (responses.size !== expected.size || (Number(exitCode) === 0) !== (report.successful === expected.size)) throw new Error('Retry exit code or coverage contradicts report');
  return responses;
}

// Keep the pinned scanner and its TLS/redirect validation. Do not substitute a
// raw/API URL, accept 5xx, use a cache, or allow native retries to multiply rounds.
export async function checkWithLychee(urls, round, { directory = 'lychee', executable = 'lychee' } = {}) {
  await mkdir(directory, { recursive: true });
  const stem = resolve(directory, `retry-${round}`);
  await rm(`${stem}.json`, { force: true });
  await writeFile(`${stem}-urls.txt`, urls.join('\n') + '\n');
  let run;
  try {
    run = { ...await exec(executable, [
      '--no-progress', '--verbose', '--format=json', `--output=${stem}.json`,
      '--accept=200..=299', '--cache=false', '--max-concurrency=2',
      '--max-retries=0', '--timeout=25', `${stem}-urls.txt`
    ], { timeout: 90_000, maxBuffer: 8 * 1024 * 1024 }), code: 0 };
  } catch (error) { run = error; }
  await writeFile(`${stem}.log`, JSON.stringify({ exitCode: run.code ?? null, killed: run.killed ?? false, stdout: run.stdout ?? '', stderr: run.stderr ?? '', message: run.message ?? '' }, null, 2) + '\n');
  if (run.killed || ![0, 2].includes(run.code)) throw new Error(`Lychee retry ${round} failed to run (exit ${run.code ?? 'missing'})`);
  return { report: JSON.parse(await readFile(`${stem}.json`, 'utf8')), exitCode: run.code };
}

export async function retryTransientLinks(result, { check = checkWithLychee, checkHttp1 = checkWithHttp1, wait = sleep } = {}) {
  const grouped = new Map();
  for (const issue of result.failures) {
    if (!grouped.has(issue.url)) grouped.set(issue.url, []);
    grouped.get(issue.url).push(issue);
  }
  const candidates = [...grouped].filter(([url, issues]) => /^https?:\/\//.test(url) && issues.every(isRetryableFailure) && !result.blocked.some(issue => issue.url === url));
  // A broad outage must not consume the entire job budget. Unselected failures
  // remain blocking and are reported; each round also has a 90-second deadline.
  const states = new Map(candidates.slice(0, 50).map(([url, issues]) => [url, {
    ...issues[0], sources: new Set(issues.flatMap(issue => [...issue.sources])),
    occurrences: issues.reduce((sum, issue) => sum + issue.occurrences, 0),
    initialCodes: [...new Set(issues.map(issue => issue.code ?? issue.text))], attempts: [],
    transport: issues.some(isHttp2ProtocolError) ? 'HTTP/1.1' : undefined
  }]));
  let pending = [...states.keys()];
  let retryError;
  for (const [index, delay] of [5_000, 15_000].entries()) {
    if (!pending.length) break;
    try {
      await wait(delay);
      // Share the existing 50-URL/two-round budget. A terminal HTTP or TLS/DNS
      // failure cannot gain an exception by sharing a URL with an HTTP/2 error.
      const batches = [undefined, 'HTTP/1.1'].map(transport => ({ transport, urls: pending.filter(url => states.get(url).transport === transport) }));
      for (const { transport, urls } of batches) {
        if (!urls.length) continue;
        const { report, exitCode } = await (transport ? checkHttp1 : check)(urls, index + 1);
        const responses = validateRetryReport(report, urls, exitCode);
        for (const [url, status] of responses) {
          const item = states.get(url);
          item.attempts.push({ round: index + 1, code: status.code, text: status.text, transport });
          Object.assign(item, { code: status.code, text: status.text, details: status.details, recovered: status.success });
          if (isHttp2ProtocolError(status)) item.transport = 'HTTP/1.1';
        }
      }
      pending = pending.filter(url => !states.get(url).recovered && isRetryableFailure(states.get(url)));
    } catch (error) { retryError = error.message; break; }
  }
  const recovered = [...states.values()].filter(item => item.recovered);
  const failures = [...result.failures.filter(item => !states.has(item.url)), ...[...states.values()].filter(item => !item.recovered)].sort((a, b) => a.url.localeCompare(b.url));
  return { ...result, failures, recovered, retryError, retrySkipped: candidates.length - states.size, failed: failures.length > 0 || result.unclassified > 0 || Boolean(retryError) };
}

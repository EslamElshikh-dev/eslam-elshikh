import { execFile } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const http2Details = 'HTTP/2 protocol error. Server may not support HTTP/2 properly';

// Match the pinned scanner's structured diagnostic, never text inside a URL or
// a generic network error. An HTTP response cannot qualify for this fallback.
export const isHttp2ProtocolError = status => status?.code === undefined
  && status?.details === http2Details
  && typeof status?.text === 'string'
  && status.text.startsWith(`Network error: ${http2Details}`);

export function validateHttp1Response(raw, url, exitCode) {
  const original = new URL(url);
  if (!['http:', 'https:'].includes(original.protocol) || original.username || original.password) throw new Error('Invalid HTTP/1.1 input URL');
  if (raw?.url !== url || !Number.isInteger(raw.exitcode) || raw.exitcode !== exitCode) throw new Error('Missing or substituted curl response');
  // Even a 200 header is insufficient when the body, TLS, or transfer fails.
  if (exitCode !== 0) return { text: `HTTP/1.1 verification failed (curl ${exitCode}): ${raw.errormsg || 'transfer failed'}` };
  const terminal = new URL(raw.url_effective);
  if (!['http:', 'https:'].includes(terminal.protocol) || terminal.username || terminal.password
      || (original.protocol === 'https:' && terminal.protocol !== 'https:')
      || raw.http_version !== '1.1' || !Number.isInteger(raw.http_code) || raw.http_code < 100 || raw.http_code > 599
      || !Number.isInteger(raw.num_redirects) || raw.num_redirects < 0 || raw.num_redirects > 10
      || raw.ssl_verify_result !== 0) throw new Error('Invalid HTTP/1.1 terminal evidence');
  return { code: raw.http_code, text: `HTTP/1.1 ${raw.http_code} (fresh GET; ${raw.num_redirects} redirects)` };
}

// Lychee 0.24.2 has no switch to force HTTP/1.1. Use curl only for the explicit
// protocol failures selected by the retry controller. Never accept a status just
// because curl exited zero: it also exits zero for HTTP 403/404/429/5xx.
export async function checkWithHttp1(urls, round, { directory = 'lychee', executable = 'curl' } = {}) {
  if (!urls.length || urls.length > 50 || new Set(urls).size !== urls.length) throw new Error('Invalid HTTP/1.1 inventory');
  for (const url of urls) {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error('Invalid HTTP/1.1 input URL');
  }
  await mkdir(directory, { recursive: true });
  const stem = resolve(directory, `http1-retry-${round}`);
  await rm(`${stem}.json`, { force: true });
  await writeFile(`${stem}-urls.txt`, urls.join('\n') + '\n');
  const report = { total: urls.length, unique: urls.length, successful: 0, errors: 0, timeouts: 0, unknown: 0, unsupported: 0, excludes: 0, cached: 0, remaps: 0, detailed_stats: true, success_map: { inventory: [] }, error_map: { inventory: [] }, timeout_map: {} };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  let next = 0;
  const worker = async () => {
    while (next < urls.length && !controller.signal.aborted) {
      const index = next++, url = urls[index];
      const args = [
        '--disable', '--globoff', '--http1.1', '--silent', '--show-error',
        '--location', '--max-redirs', '10', '--proto', '=http,https',
        '--proto-redir', url.startsWith('https:') ? '=https' : '=http,https',
        '--retry', '0', '--connect-timeout', '10', '--max-time', '25',
        '--request', 'GET', '--user-agent', 'lychee/0.24.2',
        '--header', 'Cache-Control: no-cache', '--header', 'Pragma: no-cache',
        '--output', '/dev/null', '--write-out', '%{json}', '--url', url
      ];
      let run;
      const startedAt = new Date().toISOString();
      try { run = { ...await exec(executable, args, { timeout: 30_000, signal: controller.signal, maxBuffer: 8 * 1024 * 1024 }), code: 0 }; }
      catch (error) { run = error; }
      // Raw metadata and process diagnostics remain available even if parsing or
      // startup fails. Credentials, cookies, config files and TLS bypasses are unused.
      await writeFile(`${stem}-${index + 1}.log`, JSON.stringify({ url, args, startedAt, completedAt: new Date().toISOString(), exitCode: run.code ?? null, killed: run.killed ?? false, stdout: run.stdout ?? '', stderr: run.stderr ?? '', message: run.message ?? '' }, null, 2) + '\n');
      if (run.killed || !Number.isInteger(run.code)) throw new Error(`HTTP/1.1 retry failed to run (exit ${run.code ?? 'missing'})`);
      const status = validateHttp1Response(JSON.parse(run.stdout), url, run.code);
      const success = status.code >= 200 && status.code <= 299;
      report[success ? 'successful' : 'errors']++;
      report[success ? 'success_map' : 'error_map'].inventory.push({ url, status });
    }
  };
  try {
    const workers = await Promise.allSettled(Array.from({ length: Math.min(2, urls.length) }, worker));
    const rejected = workers.find(worker => worker.status === 'rejected');
    if (rejected) throw rejected.reason;
    if (controller.signal.aborted) throw new Error('HTTP/1.1 retry exceeded its process deadline');
    await writeFile(`${stem}.json`, JSON.stringify(report, null, 2) + '\n');
    return { report, exitCode: report.errors ? 2 : 0 };
  } finally { clearTimeout(timer); }
}

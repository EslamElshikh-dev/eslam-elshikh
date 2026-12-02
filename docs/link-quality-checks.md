# External link verification

The required quality gate keeps the original Lychee report in `lychee/results.json`.
The complete inventory, internal link/fragment checks, exact reviewed 403/429 policy,
and SEO checks remain required.

## Why a second pass is necessary

The pinned stable Lychee 0.24.2 does not retry rejected 408/5xx responses even when
`--max-retries` is set. Upstream fixed this after that release in
https://github.com/lycheeverse/lychee/pull/2324. Raising the retry count alone does
not fix the 503 failures. We retain the pinned version and recheck eligible URLs
explicitly instead of accepting error codes or using an unpinned nightly.

## Classification and retry budget

- HTTP 404/410: broken links; blocking, never retried by the second pass.
- HTTP 408/429/500/502/503/504: transient candidates, still blocking until a fresh
  HTTP 2xx response from the original URL, including normal redirect validation.
- Reviewed exact 403/429 pairs: visible **unverified** warnings, as before. No URL
  or status is added to `ops/link-check-policy.json` automatically.
- Explicit HTTP/2 protocol errors with the pinned scanner's structured `details`
  diagnostic and no HTTP status: eligible for a fresh HTTP/1.1 GET to the original
  URL. Detection is independent of hostname. No YouTube URL or domain is excluded.
- Other HTTP, network, timeout, unknown and unsupported failures: remain blocking.

The initial scan uses concurrency 16 and retains native retries for network errors
and 429 responses, with a two-second initial wait. The second pass waits 5 seconds
before the first round and 15 seconds before the second. It checks only unresolved
transient URLs, at concurrency 2, without a cache or additional native retries.
Each transport batch has a 90-second deadline and a 25-second request timeout. At
most 50 distinct URLs are rechecked; any excess failures remain blocking and are
reported. A non-transient response stops retries for that URL. Mixed initial
evidence containing a non-transient failure cannot be cleared by retries.

Lychee 0.24.2 has no CLI option to force HTTP/1.1. The controller therefore uses
`curl --http1.1` only for explicit HTTP/2 failures. The two transports share the
same 50-URL/two-round budget and backoff; a Lychee retry that returns an HTTP/2
diagnostic switches transport in the next round, without adding a round. curl
uses at most two workers, validates TLS certificates, rejects HTTPS downgrades,
follows at most ten HTTP(S) redirects, disables curlrc and native retries, and
requests fresh responses without cookies. The User-Agent matches pinned Lychee.

A successful curl process is not sufficient: recovery requires a completed
transfer, matching input URL, HTTP/1.1 terminal metadata and an explicit HTTP
2xx response. A partial 200, TLS/DNS error, redirect loop, HTTP 403/404/410/429/5xx,
missing executable, malformed metadata or incomplete report remains blocking.
An existing reviewed block cannot be applied to a new response during retries.

Each round retains `retry-N-urls.txt`, `retry-N.json` and `retry-N.log` in the
existing `site-link-reports` artifact. Missing, contradictory, cached, substituted,
excluded or incomplete retry evidence fails closed. The summary separates broken
links, unresolved availability failures, other verification failures, recovered
transient failures and reviewed automated blocks. Initial counters are unchanged;
recovery and response history are reported separately.

HTTP/1.1 batches also retain `http1-retry-N-urls.txt`, `http1-retry-N.json` and
`http1-retry-N-I.log` (raw curl metadata, timestamps and process diagnostics). The
summary identifies the fallback transport while retaining the initial HTTP/2 error.

## Verification

```sh
node --test scripts/test-link-results.mjs scripts/test-retry-link-results.mjs
node --test scripts/test-link-retry-integration.mjs scripts/test-http1-links.mjs
npm run check
```

The integration test requires Lychee on `PATH` (or `LYCHEE_BIN`) and uses a local
HTTP server. It verifies real request counts, 503 recovery and exhaustion, permanent
404 failures, 503 changing to 404, redirects to missing resources, reviewed blocks,
and retained raw reports. CI runs it with the same scanner installed for link checks.
The HTTP/1.1 tests require curl (7.75+ with HTTP/2) and OpenSSL, available on the
Ubuntu CI runner. A local TLS/ALPN fixture emits an invalid HTTP/2 SETTINGS frame,
checks HTTP/2 failure and HTTP/1.1 recovery, and rejects the fixture certificate
before explicitly trusting its test CA. No TLS validation bypass is used. The
controller replays the exact structured diagnostic retained from the real CI run.

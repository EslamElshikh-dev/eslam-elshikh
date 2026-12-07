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
- Other HTTP, network, timeout, unknown and unsupported failures: remain blocking.

The initial scan uses concurrency 16 and retains native retries for network errors
and 429 responses, with a two-second initial wait. The second pass waits 5 seconds
before the first round and 15 seconds before the second. It checks only unresolved
transient URLs, at concurrency 2, without a cache or additional native retries.
Each round has a 90-second process deadline and a 25-second request timeout. At
most 50 distinct URLs are rechecked; any excess failures remain blocking and are
reported. A non-transient response stops retries for that URL. Mixed initial
evidence containing a non-transient failure cannot be cleared by retries.

Each round retains `retry-N-urls.txt`, `retry-N.json` and `retry-N.log` in the
existing `site-link-reports` artifact. Missing, contradictory, cached, substituted,
excluded or incomplete retry evidence fails closed. The summary separates broken
links, unresolved availability failures, other verification failures, recovered
transient failures and reviewed automated blocks. Initial counters are unchanged;
recovery and response history are reported separately.

## Per-host request pacing

The main scan and each fresh retry explicitly load `ops/lychee.toml` with the
pinned Lychee 0.24.2. All five configured hosts have a one-second minimum interval
between requests to the same host. `maps.google.com` and `www.google.com` allow
at most two requests in flight so a slow response does not serialize every Maps
check. `maps.app.goo.gl`, `x.com` and `www.instagram.com` allow one request in flight.
The global limits remain 16 for the main scan and 2 for fresh retries. Other hosts
keep their existing settings. The offline scan and inventory extraction do not
send network requests.

This reduces request bursts; it does not establish that a blocked URL is healthy
or guarantee that a host will allow automated checks. All original URLs and raw
responses remain in the reports, only HTTP 2xx is accepted, and the exact reviewed
403/429 policy is unchanged. Lychee may increase the delay after rate limits or
errors, so a run can take longer. Retry deadlines and unresolved-failure gates
still apply. The supported host settings are documented at
https://lychee.cli.rs/guides/config/.

## Verification

```sh
node --test scripts/test-link-results.mjs scripts/test-retry-link-results.mjs
node --test scripts/test-link-retry-integration.mjs
npm run check
```

The integration test requires Lychee on `PATH` (or `LYCHEE_BIN`) and uses a local
HTTP server. It verifies real request counts, 503 recovery and exhaustion, permanent
404 failures, 503 changing to 404, redirects to missing resources, reviewed blocks,
and retained raw reports. CI runs it with the same scanner installed for link checks.

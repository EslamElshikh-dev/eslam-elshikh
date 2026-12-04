# Multiple-site Google indexing monitoring

This is a reviewable extension of the existing SEO Control Center, not an API for unlimited indexing requests. It does not automate Search Console's Request Indexing button or use the restricted Indexing API for general pages.

## Current operational finding

The existing scheduled run [47273175198](https://github.com/EslamElshikh-dev/eslam-elshikh/actions/runs/47273175198), observed on December 4, 2026, passed its public HTTP audit (300/300 URLs) but skipped Search Console because no service-account credentials were configured. That run did not verify Google indexing. The new explicit modes prevent a required Google check from being silently treated as a completed indexing audit.

## Review scope

- Reuse the existing monitor, with explicit Google completeness and separate public-only execution.
- Add a two-site starter registry for the personal site and Naqada. This is not an inventory or claim of authorization for every client property.
- Validate each site's origin, exact Search Console property, sitemap and priority URLs together.
- Run sites sequentially and keep each report separate. A failure in one site does not prevent checking the next.
- Inspect a bounded sample per site, with accurate selected/attempted/success/failure/unattempted/deferred counts. The default registry budget is 100 URL Inspection reads per run, at least 250 ms apart. Priority pages remain in the sample while a daily rotation covers the remaining URLs.
- Run only mocked tests and a non-network plan in public GitHub Actions. This change does not activate a multi-client schedule or change the existing production schedule.

## Plan first

No Google credentials are needed to review or validate the configuration:

```bash
node scripts/seo-portfolio.mjs --plan
node scripts/seo-portfolio.mjs --plan --sites=naqada-directory
node --test scripts/test-seo-control-center.mjs scripts/test-seo-portfolio.mjs
```

The default invocation only prints the plan. Actual requests require `--run`.

To run only public technical checks, without Google API calls even when credentials exist:

```bash
node scripts/seo-portfolio.mjs --run --mode=public_only --output-dir=seo-reports/public-portfolio
```

To require Google indexed-state observations, run in an authorized private environment:

```bash
node scripts/seo-portfolio.mjs --run --output-dir=seo-reports/private-portfolio
```

`GSC_SERVICE_ACCOUNT_JSON` or `GOOGLE_APPLICATION_CREDENTIALS` is read by the existing monitor. Provision credentials using the environment's secure secret mechanism. Do not paste private keys into chat, registry files, commits, logs or public artifacts. Grant that account the necessary access to each listed Search Console property; configuring the key alone does not grant site access.

## Private runtime and Google authorization

The source repository is public. Google query, click and indexing reports for client properties must run and remain in a private environment. The existing private Cloud Run pattern in `deploy.sh` can be adapted after approval, or the runner can operate in a separate private operations repository. The public contract-test workflow needs no secrets and produces no account data.

This proposal does not deploy Cloud Run, create a Google Cloud project, enable billing, create credentials, add account users or trigger sitemap submissions. Those setup operations require a chosen authorized runtime and the corresponding Google connection. Missing credentials or access are reported as unavailable/incomplete data, not zero impressions or successful indexing.

## Add a site

Add one object to `sites.json` with:

| Field | Meaning |
|---|---|
| `id` | Unique lowercase identifier for isolated reports |
| `origin` | Canonical HTTPS origin |
| `property` | Exact existing Search Console identity: domain property or root URL-prefix with its final slash |
| `sitemapUrl` | A same-origin `<urlset>` sitemap |
| `priorityUrls` | Important pages on that origin |
| `mode` | `require_gsc` for Google observations, or `public_only` for public checks |
| `inspectionLimit` | Per-run sample budget, 1–2,000; not a persistent daily allowance |
| `inspectionDelayMs` | Minimum spacing between inspection starts; at least 150 ms, starter value 250 ms |

The registry rejects duplicate origins/properties, cross-site URLs, unsafe ids and unknown fields. It contains no credentials or write switches. The portfolio runner always sets `submitSitemap:false`. If a sitemap needs registration, use the existing explicit single-site submission command separately after checking the property and sitemap URL.

The existing parser reads `<urlset>` files. Sitemap-index traversal is not part of this patch. For an index-based site, select a valid child sitemap for a defined sample or extend the parser with separately reviewed tests before claiming whole-site coverage.

## Interpret the result

- Public HTTP success confirms the observed technical responses, not Google's decision to index.
- `NOT_CONFIGURED` means the required Google credential is absent. It is not an empty Google index.
- `INCOMPLETE` means a required selected inspection or Google operation could not finish. It must not be reported as all pages indexed.
- A completed sample is labeled as a sample when other sitemap URLs are deferred. Its result must not be generalized to the whole site.
- An indexed-state read can reflect an older Google crawl. Compare `lastCrawlTime` with the page's real modification date.
- URL Inspection errors remain errors; 403 authorization failure and 429 quota failure must not turn into "not indexed".
- Stop URL Inspection attempts on an authorization or quota error instead of repeating the same failure for the rest of the sample. Unattempted selected URLs remain visible and do not count as API calls.
- `lastSubmitted` is sitemap submission time; `lastDownloaded`, when supplied by Google, is its fetch time. These are separate observations.
- Search Analytics retains the existing property-wide scope and labels it explicitly. A domain property may include other subdomains; those metrics must not be described as origin-only or added together with overlapping property totals. The portfolio summary does not aggregate those metrics.

## Quotas and the permanent operating approach

The URL Inspection API currently permits 2,000 reads per day and 600 per minute per property, subject to project limits. These are inspection reads, not indexing submissions. This patch controls a single run's budget and request pace; it does not claim to maintain a durable daily ledger across independent workers or retries. Use one private scheduler, prevent overlapping runs of the same property, and record persistent daily consumption before scaling to large parallel workloads.

Keep discovery independent of manual requests: automatically generated canonical sitemaps, truthful last-modification dates, crawlable internal links and verified publication. Reserve the manual Request Indexing button for a short list of important changes. No indexing time or inclusion guarantee is made.

The later activation checklist is concrete: authorize the private runtime, read each registered property successfully, run the two-site pilot, retain reports privately, then enable the recurring schedule and expand the registry to verified client properties. No recurring task is activated by this proposal.

## Official references

- [Requesting a recrawl and using sitemaps for many URLs](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)
- [URL Inspection API limits](https://developers.google.com/webmaster-tools/limits)
- [Indexed-state inspection, with no live test](https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect)
- [Sitemap creation, submission and lastmod](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Supported Indexing API page types](https://developers.google.com/search/apis/indexing-api/v3/using-api)

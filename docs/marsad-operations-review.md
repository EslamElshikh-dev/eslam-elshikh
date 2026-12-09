# Marsad operations center — review before release

Prepared on 2026-12-08, Asia/Riyadh. Based on merged PR [#62](https://github.com/EslamElshikh-dev/eslam-elshikh/pull/62), commit `cb339771205cc80862ef6b4fe29ffca370ef36d0`.

Authorization and OAuth setup review updated on 2026-12-09.

## Scope and authorization

This change adds an operations view to the existing private Marsad workspace. It reads reviews, prepares editable Saudi Arabic reply drafts in browser memory, and compares current merchant information with the version serving on Google. No review reply, location patch, acceptance, rejection, or other Google write is implemented. On 2026-12-09, the owner approved the reviewed design and preparation of a protected OAuth test environment with live read-only verification. Merge, production publication, and future Google business-data writes remain outside that approval.

The existing owner login and Google OAuth sessions are retained. The new view appears in the existing navigation and is reachable from each Google profile. Drafts survive navigation within the workspace but are not stored in localStorage, cookies, the case database, or a writing service. Closing the page or changing the Google account clears them; a page-close warning helps avoid losing prepared text.

## Read contract

### Reviews

`GET /api/google-business/?action=reviews&account=accounts/ID&location=locations/ID`

Optional `pageToken` requests one more page. The server calls:

```text
GET https://mybusiness.googleapis.com/v4/accounts/ID/locations/ID/reviews
    ?pageSize=50&orderBy=updateTime%20desc
```

Google exposes no unanswered-only filter. The interface classifies the observed reviews into unanswered, replied, pending moderation, rejected, and unknown. It does not include pending/rejected replies in the unanswered count. Google `totalReviewCount` is the total of all reviews, never an unanswered count. Missing totals remain unknown instead of being converted to zero.

The interface loads pages manually, deduplicates by review identity, retains newer observations, stops repeated cursors, and caps one browsing sequence at 20 pages. Google documents an issue where reviews can be absent from pages after the first. A completed cursor sequence therefore never establishes a guaranteed total of unanswered reviews.

Drafts are templates selected from the supplied review text, rating, public reviewer name, and business context. They are not model-generated or sent to a third-party text service. Mixed/negative feedback uses a calm response without jokes, invented resolutions, compensation, or factual promises. Medical/sensitive contexts avoid identifying the reviewer, confirming treatment, or repeating private details. The editor measures the documented 4096-byte UTF-8 reply limit. Copy is disabled when a draft is too long or its source review/reply has changed.

### Google updates

`GET /api/google-business/?action=google-updates&location=locations/ID`

The server first reads `locations.get`, then `locations.getGoogleUpdated`, with the same server-owned `readMask`:

```text
GET https://mybusinessbusinessinformation.googleapis.com/v1/locations/ID?readMask=...
GET https://mybusinessbusinessinformation.googleapis.com/v1/locations/ID:getGoogleUpdated?readMask=...
```

Compared fields: title, phone numbers, website, storefront address, regular/special/additional hours, service area, categories, open status, profile description, and services. Name and metadata provide identity and diagnostic checks.

- `diffMask` identifies differences between merchant information and the consumer-facing version.
- `pendingMask` identifies the merchant's own edits still being processed.
- Ancestor/descendant overlap is shown as a conflict. Distinct sibling fields do not create a false conflict.
- Missing values are explicitly marked as absent from the response, not a confirmed deletion.
- Paths outside displayed fields and inconsistent metadata/masks remain visible.
- Unclassified value differences are shown for review.
- Both reads must succeed. Failed/partial/mismatched responses never become an empty success.

These are two adjacent current reads, with independent timestamps. They are neither a historical backup nor an atomic snapshot. The columns are labelled current merchant data and what appears on Google.

## Security and request limits

The new operations require the existing encrypted, expiring Google session and allowed administrator identity. `business.manage` is checked during OAuth. The server accepts only GET for both operations, rejects cross-origin and sibling-origin initiators, validates exact resource formats and parameters, and constructs URLs only against allowlisted Google hosts. The client cannot choose the host or read mask.

The provider client refuses redirects, times out at 12 seconds per read, and bounds new operation response bodies to 2 MiB before parsing. Tokens, authorization codes, raw provider error messages, and review bodies are not logged. Responses use private/no-store headers. Review text is rendered as React text rather than raw HTML.

The operations limiter allows 30 upstream-call units per authenticated subject per minute, 120 units per running instance per minute, and three operations concurrently. A reviews page costs one unit and a comparison costs two. `Retry-After` is bounded and respected through a cooldown; no automatic retry loop exists. This is an in-process guard, not a distributed quota guarantee. Cold starts/instances have independent budgets; production scale may require a shared limiter.

Google's published Business Information default is 300 QPM. The project's effective quota and the My Business v4 review quota were not measured. The interface does not present the local guard or published default as the account's quota.

## What has and has not been verified

| Check | Result |
| --- | --- |
| PR #62 status and current server | PR merged; new operations were absent from the base |
| Existing OAuth scope and administrator validation | Confirmed in source and exercised by tests |
| Live Marsad owner session in available browser | Signed out |
| Live Google session in available browser | Signed out |
| Existing main-site Vercel GBP/Marsad configuration | Metadata inspected without decrypting values; live settings target production only. The isolated test project's partial configuration is recorded below |
| Preview has live Google credentials | No; production secrets were not copied or exposed |
| Actual reviews.list/getGoogleUpdated success for the owner's profiles | Not yet verified; requires an authorized Google session in an appropriately configured test environment |
| Actual Cloud project/service quota | Not yet verified |
| Google Cloud administrative access | Connected-browser controller unavailable (`requires originating context`); Cloud Browser credentials page returned `SiteUnavailable` / HTTP 403, including one reload |
| Dedicated test OAuth client and consent configuration | No client created; no consent-screen changes performed |
| Separate Vercel validation environment | Configuration rebuild confirmed `READY` at the recorded validation commit; session is unconfigured and operations return `SETUP_REQUIRED`; no Google API request made |
| Anonymous Vercel protection check | Completed: the stable root opened in signed-out Cloud Chrome redirected through `/sso-api` to Vercel Login |
| Focused automated validation | 95 tests passed |
| Full repository validation | `npm run check` passed, including the production build and existing checks |
| Deployed synthetic preview | Ready; visual and interactive checks completed as recorded below |
| Google writes or existing production merge/publication | None performed; the isolated project's initial production-target build was canceled by its guard |

A successful operation response marks availability only for that operation, resource, session, Google Cloud project, and read time. Scope presence, unit tests, a synthetic preview, or success for a different connector's project is not treated as live-access proof. Live reads through a test project's client do not establish successful reads through the production project's client.

**Requested live OAuth verification remains incomplete.** The original project's live GBP/Marsad settings target production only. The isolated test project has separate partial configuration, but no authorized owner/Google test session is available. After the owner authorized protected setup, the available browser routes could not provide Google Cloud administrative access as recorded above. No alternative was used to bypass that refusal. OAuth remains disabled for the validation setup until its own configuration is complete. A ready deployment and an unconfigured session response do not establish live API availability, profile permissions, enabled services, or effective quota; neither does the synthetic preview.

## Deployed preview and observed checks

[Open the synthetic review preview](https://eslam-elshikh-3ips7bue6-moqawel1215-3361s-projects.vercel.app/).

| Provenance | Value |
| --- | --- |
| Deployment | `dpl_3FUaxrKaiA8bfG9o7aCe6V2899Tq` |
| Preview branch | `codex/marsad-operations-preview` |
| Preview commit | `5ef900c62f25e121bb47a498cd5b8e2c6a755a54` |
| Feature source commit | `040761c3` |
| Data source | Synthetic fixtures only; no live Google or owner records |

The preview branch has its own build/output configuration and removes the four root API entry points for this static deployment. Those preview-only changes do not alter the feature branch's production configuration or API entry points. No access/share token is recorded in this document or committed with the preview link.

Live HTTP checks against the preview returned `404` for each of `/api/google-business/?action=session`, `/api/marsad`, `/api/google-place-audit`, `/api/seo-monitor`, and `/vercel.json`. The static preview therefore did not expose those application endpoints or its deployment configuration at the checked paths.

The repository check found `main` still at `cb339771205cc80862ef6b4fe29ffca370ef36d0`. A further production recheck after validation setup confirmed the original project's latest production deployment remained `dpl_6LFYgkdwAUzJbGtZuEjyS69DGPEo`, `READY`, at that same PR #62 commit; production remained unchanged.

The following browser observations were made against this deployed preview. All counts, review text, names, and comparison values in this section are synthetic examples.

### Responsive layout

The RTL layout and existing Marsad identity were visually reviewed. At each tested screen preset, the iframe viewport width equalled the document content width, with no horizontal content overflow:

| Screen preset | Iframe viewport width | Document content width | Horizontal overflow |
| --- | --- | --- | --- |
| 320 px | 303 px | 303 px | None observed |
| 390 px | 373 px | 373 px | None observed |
| 768 px | 751 px | 751 px | None observed |
| 1440 px | 1423 px | 1423 px | None observed |

### Interaction and error scenarios

| Check | Observed result |
| --- | --- |
| Prepare, edit, and preview a reply | The draft could be created, edited, and previewed inside Marsad without sending it |
| UTF-8 length enforcement | 2,049 instances of `ا` measured 4,098 bytes; copying was disabled for the oversized draft, and sending remained disabled |
| Navigate away and return to the tab | The in-memory draft was retained |
| Review pagination | Two pages produced seven unique reviews after deduplication |
| Contractor comparison | Three Google-difference fields, two pending-merchant fields, and one overlapping field were shown |
| Medical comparison | One independent difference was shown for the medical profile; contractor values were not reused |
| Complaint draft | Calm wording without an invented resolution or promise |
| Medical draft | No reviewer name, visit confirmation, or diagnosis |
| Simulated 403 | The interface stated that reading availability had not been confirmed |
| Simulated 429 | Re-reading was disabled while the countdown was active |
| Simulated expired Google session | The interface presented the Google connection action |

## Verification commands

```sh
npm run check
npm run test:marsad-operations
node --test scripts/test-google-business-admin.mjs scripts/test-marsad.mjs
npm run preview:marsad-operations
```

The new tests cover authenticated/expired/tampered sessions, removed administrators, foreign OAuth clients, origin isolation, all write verbs, resource traversal, wrong review parents, response limits, reply states, byte lengths, pagination, partial reads, field-mask overlap, omitted values, 401/403/404/429/503, cooldowns, timeouts, no secret leakage, and safe draft preparation.

The ordinary site checks include the existing Google/Marsad suites, full production build, sitemap/canonical/structured-data validation, and smoke checks. The standalone preview builder is excluded from `build:vercel`, refuses a production environment and the production output folder, includes only synthetic examples, blocks all network fetches, and emits `connect-src 'none'` and noindex headers. It provides 320/390/768/1440 viewport controls and selectable success/empty/error/pagination scenarios.

## Protected OAuth test setup — authorized; Google administration blocked

The owner approved the design and protected setup on 2026-12-09. The static preview remains the approved design review artifact. A separate Vercel validation project has been created with OAuth disabled, no production credentials, and only the GBP API entry point retained in its validation branch. The configuration rebuild reached `READY` at the recorded validation commit, and its HTTP behavior was checked below. Google client creation, consent-screen configuration, and actual Google reads have not been performed.

This deployment is a technical OAuth/read-validation harness using the original Google administration pages and the reviewed GBP server. It does not provide or verify the full new Marsad operations UI integration; the Marsad API is intentionally absent from this isolated branch. The synthetic preview demonstrates the approved UI behavior, while future authenticated reads through this harness can establish only the specific API results tested.

### Isolated validation environment — staging ready; OAuth intentionally disabled

| Configuration/evidence | Recorded value |
| --- | --- |
| Vercel project | `marsad-operations-test` |
| Project ID | `prj_ZVyn67DiDMR8ZLy0lOcnn624HgVv` |
| Node runtime | 24 |
| Protection configuration | Standard Protection, `all_except_custom_domains` |
| Custom domains | None configured |
| Remote validation branch | `codex/marsad-operations-live-test` |
| Validation commit | `a5d89cfffa56ad80bc3e4d8d04b52c52a62a07fe` |
| Stable branch origin | `https://marsad-operations-test-git-co-49a589-moqawel1215-3361s-projects.vercel.app` |
| Exact callback to register when Google setup is available | `https://marsad-operations-test-git-co-49a589-moqawel1215-3361s-projects.vercel.app/api/google-business/?action=callback` |
| Deployment contents | Dedicated Arabic validation index, original Google administration source/assets, and the Google Business API route; other root API routes removed from this validation branch |
| Build guard | Rejects production-target builds and branches other than the validation branch; three tests passed |
| Google credentials and reads | OAuth disabled; no production credentials; no test OAuth client or live API results |

| Test environment variable | Configuration and scope |
| --- | --- |
| `GBP_APP_ORIGIN` | Stable HTTPS branch origin above; Preview only and scoped to `codex/marsad-operations-live-test` |
| `GBP_SESSION_SECRET` | Fresh 64-byte random secret stored as Sensitive; Preview only and scoped to the validation branch; value is not recorded |
| `GBP_OAUTH_ENABLED` | Existing `false` setting, Preview only |
| `GBP_ADMIN_EMAILS`, `GBP_GOOGLE_CLIENT_ID`, `GBP_GOOGLE_CLIENT_SECRET` | Unset |

| Deployment attempt | Target | Last observed result |
| --- | --- | --- |
| `dpl_FSgSqbaVWffr7iiGhiJEStx14fBd` | Initial deployment forced to production by Vercel | `CANCELED` by the preview-only ignore-build guard; no successful publication |
| `dpl_5LH86r5GUekraXniTRzgjBuBt2Z2` | Explicit `staging` request | Confirmed `READY`; session response checked as described below |
| `dpl_9u4Sy7kBwPUQVpZYHorS8mWH8eAo` | `staging` rebuild applying the new origin/session settings | Confirmed `READY`, same validation commit; final HTTP checks below |

The canceled bootstrap attempt was followed by a successful staging deployment and then the ready configuration rebuild. The following GET checks were observed against the stable branch hostname after that rebuild:

| Path or GBP action | HTTP status | Observed result |
| --- | --- | --- |
| `/` | 200 | Dedicated Arabic informational validation index, titled `مرصد — بيئة اختبار وصول Google` |
| `/admin/google-business/profiles/` | 200 | Original Google administration page and title served |
| `/api/google-business/?action=session` | 200 | `configured: false`, `connected: false` |
| GBP `reviews` action | 503 | `{"error":"SETUP_REQUIRED"}` |
| GBP `google-updates` action | 503 | `{"error":"SETUP_REQUIRED"}` |
| `/api/marsad` | 404 | Removed validation route unavailable |
| `/api/seo-monitor` | 404 | Removed validation route unavailable |
| `/api/google-place-audit` | 404 | Removed validation route unavailable |

All checked responses carried `no-store`, `noindex`, and Content Security Policy headers. The session and `SETUP_REQUIRED` results verify that OAuth remains disabled/unconfigured; no actual Google API request occurred. These responses establish deployment behavior, not Google profile permissions, API availability, quota, or full Marsad UI integration. The isolation changes belong to the validation branch and are not production release changes.

The anonymous protection check is complete for the stable root: opening it in signed-out Cloud Chrome redirected through `/sso-api` to Vercel Login, showing the email and Google/GitHub sign-in options. No signup, login, or token entry was performed. This demonstrates the observed anonymous access barrier at that URL; it does not establish a Google session.

Automatic approval review rejected the `get_access_to_vercel_url` request because the authorization covered a protected environment, not sharing access. No bearer link was shared with the user or included in this document; only the plain protected hostname is recorded. Google Cloud Console still returns HTTP 403 in the available browser, and live Google access remains unverified.

### Project separation and verification exemptions

Google's [OAuth policies](https://developers.google.com/identity/protocols/oauth2/policies) require separate Cloud projects for deployment tiers. Its [production compliance guide](https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance) also excludes test and pre-release environments from production OAuth client configuration. This corrects the earlier proposal to place a dedicated staging client in the intended production project: a second client alone does not provide the required project separation.

The policy definition of production excludes certain personal and organization-internal uses. The documented [verification exemptions](https://support.google.com/cloud/answer/13464323?hl=en) concern OAuth verification; they do not provide an explicit exemption allowing staging configuration to be mixed into an established production project. Do not infer such an exemption from the administrator allowlist. Internal use requires the relevant Workspace/Cloud Identity organization and internal audience configuration. Personal mode is restricted to the creator and cannot be selected for an existing External/Internal project. The current project's audience and eligibility have not been inspected.

[GBP approval is granted per Google Cloud project](https://developers.google.com/my-business/content/faq). An approved production project does not confer approval or quota on a new test project. Locate an existing, separately approved test project first. If none is available, the missing test-project approval remains a blocker to live testing; creating an unapproved project is not access proof. A successful test-project request is not production-project quota evidence.

### Setup and read-only evidence plan

1. Select a stable HTTPS test origin and protect the validation deployment with access controls and the required administrator authentication. Prefer a subdomain of a domain whose ownership can be verified; Google recommends an owned domain for shared hosting providers. Register the exact callback `https://<test-host>/api/google-business/?action=callback`, including the slash and query. Do not use a wildcard or a changing deployment URL. Keep any test data store isolated if the validation deployment requires one.
2. Once Google administrative access is available, identify the intended production Cloud project and record its nonsecret project ID/number, GBP approval evidence, enabled services, and effective quotas through read-only inspection. Check at least `mybusiness.googleapis.com`, `mybusinessbusinessinformation.googleapis.com`, and `mybusinessaccountmanagement.googleapis.com`. Record the service, quota metric/unit, effective value, and observation time. Use the project's APIs & Services and Quotas & System Limits views, or an independently authorized read-only administrative API. Do not add Cloud-administration scopes to Marsad or change production services/quotas as part of this inspection.
3. Separately identify an approved test Cloud project and record the same service/quota evidence for that project. Create the dedicated OAuth client there as a Web application, with only the exact test callback. Inspect the project's existing audience before making changes. External Testing supports up to 100 listed test users and seven-day authorizations; `business.manage` means the identity-only exception does not apply. Audience and publishing status are project settings, not a per-client switch. Do not change the production project's audience or reuse its OAuth client for this test tier.
4. Configure new credentials and independent authentication secrets only for the separate validation project/environment. Set `GBP_APP_ORIGIN` to the exact HTTPS origin, without a trailing slash or path; set `GBP_GOOGLE_CLIENT_ID` and `GBP_GOOGLE_CLIENT_SECRET` to the test client's values, `GBP_SESSION_SECRET` to a fresh secret, and `GBP_ADMIN_EMAILS` to the approved administrator. Enable `GBP_OAUTH_ENABLED` only after this setup is complete. Keep secrets in the environment secret store and out of the repository, browser output, and review document. Do not copy production secrets, cookies, tokens, or data.
5. The owner signs into the protected test origin with the intended administrator account and completes OAuth. Retain the existing `openid`, `email`, and `business.manage` scopes and origin checks. The server uses online access and sessions of at most one hour; the test consent lifetime does not extend those sessions. Do not add a credential-export path or reuse a production session across hosts.
6. Read one verified managed profile: one `reviews.list` page and the two location reads used by the Google comparison, with the necessary account/profile discovery. Record the test project, deployed commit, operation, read time, status, and safe count/coverage evidence. Record the production project's administrative evidence separately. Do not commit review bodies, personal details, access tokens, or raw provider responses. Do not create a fake listing or alter an existing profile to manufacture a failure scenario.
7. After review, disable or remove the dedicated test access and secrets according to the agreed test lifetime. Preserve the evidence distinction between projects. Production operation success remains unverified until the reviewed code is separately approved for production and those reads succeed through its intended production client.

The existing approval covers protected setup, the owner's sign-in, and the specified live reads. It does not authorize merging, production publication, replying to reviews, accepting/rejecting Google updates, or modifying business data.

## Release gate

1. Design review and protected-setup authorization were received on 2026-12-09. Retain the observed synthetic and automated results as design/code evidence.
2. Complete the authorized protected setup and live test-project reads. This gate remains open while Google administration, project approval, configuration, or an authorized session is unavailable; synthetic fixtures do not satisfy it.
3. Review the test project's read results and service/quota evidence alongside the intended production project's independently collected service/quota evidence. Identify the project for every claim and retain any remaining access blockers. Re-run relevant checks against the exact feature commit proposed for release if it changed after review.
4. Ask the owner to approve merge and production publication of that reviewed commit, explicitly identifying any production read verification still deferred. Do not merge either test branch's isolated deployment configuration into production. Reply sending and Google profile changes remain absent and require a separately reviewed implementation and explicit authorization.
5. After an approved production deployment, verify the requested reads through the production client's project and record their own operation/resource/session/time evidence. Until then, successful staging counts or comparisons must not be reported as successful production API access.

## Official references

- [reviews.list](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/list)
- [Review and ReviewReply schema](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews)
- [Known review pagination issue](https://developers.google.com/my-business/content/known-issues)
- [locations.getGoogleUpdated](https://developers.google.com/my-business/reference/businessinformation/rest/v1/locations/getGoogleUpdated)
- [locations.get](https://developers.google.com/my-business/reference/businessinformation/rest/v1/locations/get)
- [Business Information v1 Discovery](https://mybusinessbusinessinformation.googleapis.com/$discovery/rest?version=v1)
- [API prerequisites](https://developers.google.com/my-business/content/prereqs)
- [Quota limits](https://developers.google.com/my-business/content/limits)
- [API policies](https://developers.google.com/my-business/content/policies)
- [OAuth policies and deployment-tier separation](https://developers.google.com/identity/protocols/oauth2/policies)
- [Production OAuth compliance and domain ownership](https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance)
- [OAuth verification exemptions](https://support.google.com/cloud/answer/13464323?hl=en)
- [OAuth audience, Testing, and Personal mode](https://support.google.com/cloud/answer/15549945?hl=en)
- [OAuth web clients and redirect URI rules](https://support.google.com/cloud/answer/15549257?hl=en)
- [GBP project-level approval and test listing restrictions](https://developers.google.com/my-business/content/faq)
- [Read enabled services](https://docs.cloud.google.com/service-usage/docs/list-services)
- [View effective project quotas](https://docs.cloud.google.com/docs/quotas/view-manage)

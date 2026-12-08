# Marsad operations center — review before release

Prepared on 2026-12-08, Asia/Riyadh. Based on merged PR [#62](https://github.com/EslamElshikh-dev/eslam-elshikh/pull/62), commit `cb339771205cc80862ef6b4fe29ffca370ef36d0`.

## Scope and authorization

This change adds an operations view to the existing private Marsad workspace. It reads reviews, prepares editable Saudi Arabic reply drafts in browser memory, and compares current merchant information with the version serving on Google. No review reply, location patch, acceptance, rejection, or other Google write is implemented. The deployment and any future external write require the owner's explicit approval.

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
| Vercel GBP/Marsad environment configuration | Metadata inspected without decrypting values; required GBP and Marsad settings target production only |
| Preview has live Google credentials | No; production secrets were not copied or exposed |
| Actual reviews.list/getGoogleUpdated success for the owner's profiles | Not yet verified; requires an authorized Google session in an appropriately configured test environment |
| Actual Cloud project/service quota | Not yet verified |
| Focused automated validation | 95 tests passed |
| Full repository validation | `npm run check` passed, including the production build and existing checks |
| Deployed synthetic preview | Ready; visual and interactive checks completed as recorded below |
| Google writes or production merge/deployment | None performed |

A successful operation response marks availability only for that operation, resource, session, and read time. Scope presence, unit tests, a synthetic preview, or success for a different connector's project is not treated as live-access proof.

**Requested live OAuth verification remains incomplete.** The available browser is signed out of the owner and Google sessions, and the inspected GBP/Marsad environment settings target production only. The deployed preview contains synthetic responses and cannot establish live API availability, profile permissions, enabled services, or effective quota.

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

The final repository/deployment check found `main` still at `cb339771205cc80862ef6b4fe29ffca370ef36d0`. The latest production deployment remained `dpl_6LFYgkdwAUzJbGtZuEjyS69DGPEo` at that same commit; this work had not changed production.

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

## Proposed protected OAuth test setup — awaiting authorization

The static preview above is only for reviewing design and behavior. Completing the requested live verification needs a separate protected test deployment that runs the reviewed server code. The following is a concrete setup proposal; none of these configuration changes has been performed.

1. Select a stable HTTPS test origin and protect it with deployment access controls and the existing Marsad owner authentication. Deploy the reviewed feature commit there with its real server handlers; keep the synthetic preview separate. Use an empty, isolated case store if the test deployment requires one, rather than the production case database.
2. Identify the intended Google Cloud project and inspect its GBP approval, enabled services, and quotas through authorized administrative access. A separate OAuth client in a different project would not prove access for the intended project. Any missing approval or service activation is a recorded blocker; it is not changed as part of a read-only access check.
3. With the owner's approval, create a dedicated OAuth web client for the test origin in that intended project. Register only the exact test callback `https://<test-origin>/api/google-business/?action=callback`. Keep the existing production OAuth client and redirect configuration unchanged.
4. Configure new credentials and independent authentication secrets only for the protected test branch/environment. Set `GBP_APP_ORIGIN` to the exact test origin, `GBP_GOOGLE_CLIENT_ID` and `GBP_GOOGLE_CLIENT_SECRET` to the dedicated test client's values, `GBP_SESSION_SECRET` to a fresh secret, and `GBP_ADMIN_EMAILS` to the owner-approved administrator. Enable `GBP_OAUTH_ENABLED` only after that configuration is complete. Give the Marsad owner gateway its own test secret. Keep all secrets in the environment secret store; do not copy production secrets, cookies, tokens, or data into the preview or repository.
5. The owner signs into that protected origin and completes Google OAuth with the intended administrator account. Retain the existing `openid`, `email`, and `business.manage` scopes and origin checks. Do not add a credential-export path or reuse a production session across hosts.
6. Read one verified managed profile using `reviews.list` and both location reads used by `getGoogleUpdated`. Record the operation, read time, status, and safe count/coverage evidence; do not commit review bodies, personal details, access tokens, or raw provider responses. Record actual service/quota evidence separately. Exercise an unavailable profile only when a suitable authorized profile is available; do not alter a profile to manufacture a failure case.
7. After the results are reviewed, remove or disable the dedicated test access and secrets according to the approved test lifetime. Keep production credentials untouched.

The approval for this proposal would authorize the protected test origin, the dedicated test OAuth client and branch-scoped configuration, the owner's sign-in, and the specified read-only verification. It would not authorize production publication, replying to a review, accepting or rejecting a Google update, or modifying business data.

## Release gate

1. Review the deployed synthetic design and the observed automated/browser test results.
2. Obtain authorization for the protected OAuth test setup above, then complete the requested live verification. Keep this gate open while the session or test configuration is unavailable; synthetic fixtures do not satisfy it.
3. Review the actual API/service/quota evidence and any access blockers. Re-run the relevant checks against the exact feature commit proposed for release if it changed after this review.
4. Ask the owner to approve merge and production publication of that reviewed commit. Do not merge the preview-only branch or its deployment configuration. Reply sending and Google profile changes remain absent and require a separately reviewed implementation and explicit authorization.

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

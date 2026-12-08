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
| Google writes or production merge/deployment | None performed |

A successful operation response marks availability only for that operation, resource, session, and read time. Scope presence, unit tests, a synthetic preview, or success for a different connector's project is not treated as live-access proof.

## Verification commands

```sh
npm run check
npm run test:marsad-operations
node --test scripts/test-google-business-admin.mjs scripts/test-marsad.mjs
npm run preview:marsad-operations
```

The new tests cover authenticated/expired/tampered sessions, removed administrators, foreign OAuth clients, origin isolation, all write verbs, resource traversal, wrong review parents, response limits, reply states, byte lengths, pagination, partial reads, field-mask overlap, omitted values, 401/403/404/429/503, cooldowns, timeouts, no secret leakage, and safe draft preparation.

The ordinary site checks include the existing Google/Marsad suites, full production build, sitemap/canonical/structured-data validation, and smoke checks. The standalone preview builder is excluded from `build:vercel`, refuses a production environment and the production output folder, includes only synthetic examples, blocks all network fetches, and emits `connect-src 'none'` and noindex headers. It provides 320/390/768/1440 viewport controls and selectable success/empty/error/pagination scenarios.

## Release gate

1. Review the design and observed test results.
2. Configure a dedicated authorized OAuth test origin/session to complete the requested live verification before production. Keep production credentials and owner data isolated; do not weaken origin checks or reuse production cookies across hosts.
3. On that environment, read a verified managed profile through both operations, retain only status/timing/count evidence, and verify unavailable/error behavior for a non-eligible profile when one is available. Inspect the actual project's enabled services and quota separately.
4. Ask the owner to approve merge and production publication of the reviewed commit. Reply sending and Google profile changes remain absent and require a separately reviewed implementation and explicit authorization.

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

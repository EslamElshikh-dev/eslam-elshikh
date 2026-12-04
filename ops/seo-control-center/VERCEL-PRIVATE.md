# Private Vercel connection preflight

When service-account credentials are configured in a Vercel project, the portfolio monitor can use them server-side. This first activation step verifies that connection before adding a scheduled worker or changing account permissions.

## Configuration

- Production only: `VERCEL_ENV` must be `production`.
- Set a dedicated production Secret named `SEO_MONITOR_TOKEN`, with at least 32 random characters. Do not publish its value or put it in a request URL.
- Google authentication keeps the existing precedence: `GSC_SERVICE_ACCOUNT_JSON`, then the file named by `GOOGLE_APPLICATION_CREDENTIALS`, then the pair `GOOGLE_CLIENT_EMAIL` and `GOOGLE_PRIVATE_KEY`.
- Both members of the pair are required. Literal `\n` separators in the private key are normalized inside the server process. The loader does not change environment variables, and explicit `public_only` still makes no Google calls.
- The function uses the validated two-site registry shipped with the code. This preflight additionally restricts it to `sc-domain:eslam-elshikh.com` and `https://naqada-directory.vercel.app/`; a request cannot supply another property, origin, URL, or operation.

## One connection check

Send an authenticated `GET` to `/api/seo-monitor/?action=preflight`, using `Authorization: Bearer <SEO_MONITOR_TOKEN>` in the request header.

The handler checks authorization before loading credentials, reading configuration, or making a network call. It requests only `webmasters.readonly`, calls `sites.get` for the two exact properties, and inspects one homepage URL for each property whose access was confirmed. The maximum is five network requests: one OAuth token exchange, two property reads and two inspection reads. Every request has an eight-second timeout, and the function has a 60-second maximum duration. Redirects are rejected for authenticated Google requests.

The protected response contains only the service-account email, the requested properties, access results and each inspection verdict. It never contains an access token, key, raw Google error message, search query, click count or full client report. `READY` means the two stored-state reads succeeded; a `NEUTRAL` or `FAIL` verdict can still mean Google has not indexed that URL. No request to index or submit a sitemap is made.

Authentication failures include an allowlisted diagnostic code and stage: missing credential fields, local key parsing/type, JWT signing, OAuth transport/timeout, rejection status, or invalid response/token. Local PEM parse failure additionally reports five booleans about PEM markers, literal newline escapes, outer quotes, and a leading object brace. It never returns key contents, length, fingerprints, runtime exception messages, stack, or cause. This diagnoses existing deployment configuration without retrieving its secret or changing how unknown key formats are interpreted.

If native key parsing fails, one formatting-only fallback accepts a single exact `PRIVATE KEY` or `RSA PRIVATE KEY` envelope. It removes ASCII whitespace from the Base64 body, and a residual backslash immediately before a real line break only when the result is strict, round-trippable Base64; it then restores standard PEM line wrapping. The Base64 material is preserved, and the candidate must parse successfully as an RSA key before signing. This does not decode JSON or whole-key Base64, infer missing content, discard other characters, or change environment variables. Invalid or truncated material remains a local failure before OAuth.

On HTTP 401 or 429 from Google, remaining checks are left explicitly unattempted. A denial for one property does not cause that property to be inspected and does not prevent checking the other property. Missing or invalid credentials, malformed responses, or mismatched property identifiers cannot produce a successful preflight.

## Activation boundary

This endpoint does **not** run the full portfolio, write reports, create a schedule, or add any account access. `action=run` is rejected. Existing Marsad routes, authentication, storage, and the 30-second Marsad function limit are unchanged.

The next step after a successful live preflight is a separate bounded worker using the existing private storage, with a persistent lock and daily reservation before URL Inspection calls. It must persist results privately and complete a two-site pilot before any schedule is enabled. The existing monitor's full public crawl and API reads must be bounded to the selected runtime's deadline; a successful preflight alone does not establish that the full worker is ready.

The public GitHub contract workflow runs mocked tests only. When configured, Google credentials must remain in the private runtime; they must not be copied into the public GitHub monitor's workflow.

## Verification

Run `node --test scripts/test-seo-control-center.mjs scripts/test-seo-portfolio.mjs scripts/test-seo-private-preflight.mjs`. The tests mock Google and include unauthorized/preview rejection, read-only scopes, exact property targeting, no writes or secret leakage, malformed Google responses, and stopping on authentication or quota errors.

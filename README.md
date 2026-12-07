# flighthq.dev

Flight website

## Domains

`flighthq.dev` is the primary domain. `flighthq.ai` redirects to it and must stay registered, because
existing links depend on it. The ports gallery is deployed separately and is still at
`ports.flighthq.ai`, so the redirect must not match that hostname.

To switch over, in this order:

1. In the `flighthq.dev` Cloudflare zone, add these records as **DNS only** (not proxied), so GitHub can
   issue the certificate:
   - `A` records for `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `CNAME` for `www`: `flighthq.github.io`
2. In the `flighthq.ai` Cloudflare zone, add a redirect rule. It does nothing until step 4, because the
   records are not proxied yet:
   - When: `(http.host in {"flighthq.ai" "www.flighthq.ai"})`
   - Dynamic redirect to: `concat("https://flighthq.dev", http.request.uri.path)`
   - Status 301, with **Preserve query string** on
3. In this repository's **Settings → Pages**, change the custom domain to `flighthq.dev`. This setting is
   what switches the domain: GitHub ignores the `CNAME` file when a workflow deploys the site.
   `flighthq.ai` stops working here until step 4. Turn on **Enforce HTTPS** when the certificate is ready.
4. As soon as `https://flighthq.dev` loads, set every `@` record (`A` and `AAAA`) and the `www` record in
   the `flighthq.ai` zone to **Proxied**. Leave `ports` alone.
5. Check that paths survive: `curl -I "https://flighthq.ai/examples/?a=1"` should return a 301 to
   `https://flighthq.dev/examples/?a=1`, and `https://ports.flighthq.ai` should still load.
6. Merge and deploy the version of the site that names `flighthq.dev` as canonical.

## Figures on the landing page

The package count and SDK version are **measured at build time**, not written into the HTML. The
`flight-site-metrics` plugin in `vite.config.ts` reads `node_modules/@flighthq/sdk/package.json` and
substitutes `__FLIGHT_PACKAGE_COUNT__` (its dependency count) and `__FLIGHT_SDK_VERSION__` (its
version). Nothing to set, nothing to remember — bump the `@flighthq/sdk` dependency and both figures
follow. If the manifest is missing the build fails with a message rather than shipping a placeholder.

The count is the number of packages `@flighthq/sdk` re-exports, which is what installing it gets you.
It is deliberately not a monorepo-wide total: this repo cannot see the monorepo, so such a number
could only be hand-maintained, which is how the previous hardcoded `166` went stale.

The **unit-test count** is measured too, via `scripts/count-sdk-tests.ts` → `__FLIGHT_TEST_COUNT__`.
Every `@flighthq` package publishes its `src/**/*.test.ts` (see the `files` field in their manifests),
so the suite is on disk after `npm ci` and can be counted rather than claimed. The count is static —
it does not run vitest, which would need every package's dev dependencies — and it counts:

- each `it(...)` / `test(...)` call site
- each `it.each(table)(...)` expanded by the number of top-level rows, as vitest registers one per row
- a test declared inside a loop **once**, as written rather than as executed

Comments and string literals are stripped first, so an `it(` in either does not count. That makes the
result a floor: the suite registers at least this many. It reconciles exactly against a raw grep
(15,413 plain call sites + 269 from 41 `it.each` blocks = 15,682 at v0.3.0). Cost is about a second
per build.

The counter carries its own cases and runs them **during the build**, before it will substitute
anything — a counter that has quietly started miscounting is the one failure mode that would put a
confident wrong number on the page. Run them on their own with `npm run check:metrics`.

Bundle sizes come from `src/size.baseline.json`, a copy of `tools/size/size.baseline.json` from the
flight repository at the release tag this site builds against. Refresh it when bumping `@flighthq/sdk`.

## Code samples

The samples in `index.html` and `src/hero-demo.ts` are text, so a build does not check them. When bumping
the SDK, update them to the released API, and compile the Rust sample against the published `flight-sdk`
crate.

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

## Bundle sizes

Bundle sizes come from `src/size.baseline.json`, a copy of `tools/size/size.baseline.json` from the
flight repository at the release tag this site builds against. Refresh it when bumping `@flighthq/sdk`.

## Code samples

The samples in `index.html` and `src/hero-demo.ts` are text, so a build does not check them. When bumping
the SDK, update them to the released API, and compile the Rust sample against the published `flight-sdk`
crate.

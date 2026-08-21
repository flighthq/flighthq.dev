# flighthq.ai

Flight website

## Figures on the landing page

The package count and SDK version are **measured at build time**, not written into the HTML. The
`flight-site-metrics` plugin in `vite.config.ts` reads `node_modules/@flighthq/sdk/package.json` and
substitutes `__FLIGHT_PACKAGE_COUNT__` (its dependency count) and `__FLIGHT_SDK_VERSION__` (its
version). Nothing to set, nothing to remember — bump the `@flighthq/sdk` dependency and both figures
follow. If the manifest is missing the build fails with a message rather than shipping a placeholder.

The count is the number of packages `@flighthq/sdk` re-exports, which is what installing it gets you.
It is deliberately not a monorepo-wide total: this repo cannot see the monorepo, so such a number
could only be hand-maintained, which is how the previous hardcoded `166` went stale.

Bundle sizes come from `src/size.baseline.json`, committed from a real gzip measurement.

The remaining figures in the "Built to ship at scale" section — test count and coverage — are still
hardcoded in `index.html`, because nothing in this repo can observe them. They will drift. Publishing
them from the monorepo's CI into a committed `src/metrics.json` (same shape as the size baseline,
plus the date measured) is the way to fix that.

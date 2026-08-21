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

Bundle sizes come from `src/size.baseline.json`, committed from a real gzip measurement.

**Hand-maintained by design:** the `90%+ test coverage` stat in `index.html`. Coverage cannot be
derived without executing the suite under instrumentation, which is not something a website build
should do. It is stated as a floor (`90%+`) rather than a precise figure precisely so that it stays
true between refreshes — update it when it stops being a floor, not on every release.

Note which stats carry a version in the blue and which do not: `(v0.3.0)` marks a figure measured from
the SDK this build resolved. Coverage and the language count carry none, because they are not.

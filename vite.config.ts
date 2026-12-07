import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

import { countSdkTests, selfTestFailures } from './scripts/count-sdk-tests';

// The landing page, deployed at the flighthq.dev root (base "/"). Unlike the monorepo's landing config,
// there is NO workspace alias: `@flighthq/sdk` resolves to the published package in node_modules, so
// this builds against exactly what real consumers install. The /reference/ subpath is not built here —
// scripts/assemble.ts merges flight-reference's prebuilt bundle into dist/reference/ after this build.
//
// Every internal link in index.html is root-absolute ("/examples/"), so `base` is effectively pinned to
// "/" — setting VITE_BASE to a subpath would move the assets but not the links, and the site would
// half-break. Make the links base-relative before pointing this anywhere but the root.
const SDK_MANIFEST = new URL('node_modules/@flighthq/sdk/package.json', import.meta.url);
const FLIGHT_PACKAGES = fileURLToPath(new URL('node_modules/@flighthq', import.meta.url));

// The page's package count and version are MEASURED from the SDK this build actually resolved, not
// carried as prose. That is the whole point: "166" was hardcoded in the HTML, drifted, and was then
// replaced by a "150+" fallback behind an env var nothing ever set — so the deployed page silently
// understated a number it was in a position to know exactly. Reading the installed manifest makes the
// figure and the version it belongs to the same fact, recomputed on every build.
//
// The count is the SDK's own dependency list: the packages `@flighthq/sdk` re-exports, which is what a
// consumer installing it actually gets. It is deliberately NOT a monorepo-wide total — this repo cannot
// see the monorepo, and a number nothing here can verify is exactly the kind that drifts.
function readSdkMetrics(): { packageCount: string; version: string } {
  let manifest: { version?: string; dependencies?: Record<string, string> };
  try {
    manifest = JSON.parse(readFileSync(SDK_MANIFEST, 'utf8'));
  } catch (cause) {
    // Fail the build rather than substitute a placeholder. A wrong number on a page that claims
    // precision is worse than a build that stops and says why — that failure mode is what this
    // function exists to end.
    throw new Error(
      `flight-site-metrics: cannot read ${fileURLToPath(SDK_MANIFEST)}. ` +
        'Run `npm ci` (or `npm install`) so the package count can be measured from the installed SDK.',
      { cause },
    );
  }
  const packageCount = Object.keys(manifest.dependencies ?? {}).length;
  if (packageCount === 0 || manifest.version === undefined) {
    throw new Error('flight-site-metrics: @flighthq/sdk manifest has no version or no dependencies.');
  }
  return { packageCount: String(packageCount), version: manifest.version };
}

export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [
    {
      name: 'flight-site-metrics',
      transformIndexHtml(html) {
        const { packageCount, version } = readSdkMetrics();
        // The SDK ships its own `src/**/*.test.ts`, so the suite is on disk after `npm ci` and the
        // test figure is measurable too. ~1s over ~1,350 files, once per build.
        const failures = selfTestFailures();
        if (failures.length > 0) {
          throw new Error(
            `flight-site-metrics: the test counter failed its own cases, so its number cannot be ` +
              `trusted on a public page:\n  ${failures.join('\n  ')}`,
          );
        }
        const { tests } = countSdkTests(FLIGHT_PACKAGES);
        if (tests === 0) {
          throw new Error(
            `flight-site-metrics: found no tests under ${FLIGHT_PACKAGES}. The @flighthq packages ` +
              'publish their .test.ts sources; if that changed, drop the test figure rather than ship a guess.',
          );
        }
        return html
          .replaceAll('__FLIGHT_PACKAGE_COUNT__', packageCount)
          .replaceAll('__FLIGHT_SDK_VERSION__', `v${version}`)
          .replaceAll('__FLIGHT_TEST_COUNT__', tests.toLocaleString('en-US'));
      },
    },
  ],
});

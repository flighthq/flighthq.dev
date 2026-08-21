// Runs the test counter's own cases and reports what it currently measures. The build runs the same
// cases (see vite.config.ts) and refuses to substitute a figure if any fail; this is the same check on
// demand, plus the numbers, for when you want to see what the landing page is about to claim.

import { countSdkTests, selfTestFailures } from './count-sdk-tests';

const PACKAGES = new URL('../node_modules/@flighthq', import.meta.url).pathname;

const failures = selfTestFailures();
for (const failure of failures) console.error(`  FAIL  ${failure}`);
if (failures.length > 0) {
  console.error(`\n${failures.length} counter case(s) failed — the measured figure is not trustworthy.`);
  process.exit(1);
}
console.log('counter cases: all pass');

const { tests, files } = countSdkTests(PACKAGES);
if (tests === 0) {
  console.error(`\nNo tests found under ${PACKAGES}. Run \`npm ci\` first.`);
  process.exit(1);
}
console.log(`measured: ${tests.toLocaleString('en-US')} tests across ${files.toLocaleString('en-US')} files`);

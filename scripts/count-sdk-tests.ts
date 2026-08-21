// Counts the unit tests that ship inside the installed @flighthq packages.
//
// The SDK publishes its `src/**/*.test.ts` files (see the `files` field in each package manifest), so
// the test suite is present in node_modules after a plain `npm ci` — which makes the figure on the
// landing page something this repo can MEASURE rather than assert. That matters: "1,400+ automated
// test suites" and then "19,000+ unit tests" were both hand-written into the HTML, and a hand-written
// number is one nobody can check and everybody stops trusting.
//
// This is a static count of declared tests, not a test run. Running ~1,300 files under vitest at
// website-build time would need every package's dev dependencies and would turn a 5-second build into
// a long one. What it counts, precisely:
//
//   * every `it(...)` / `test(...)` call site
//   * every `it.each(table)(...)` expanded by the number of top-level rows in `table`, since vitest
//     registers one test per row
//   * a test declared inside a `for` loop counts once — as written, not as executed
//
// So the result is a floor: the suite registers at least this many tests. Report it as "N+".

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Replaces the contents of comments and string/template literals with spaces, preserving offsets and
// line structure. Without this, `it(` inside a comment or a fixture string counts as a test, and a
// bracket inside a string breaks the table scan below. Regex literals are deliberately not handled:
// telling `/` division from a regex needs real parsing, and the only place it could matter is inside
// an `it.each` table, where a regex row is not a shape this suite uses.
function stripCommentsAndStrings(source: string): string {
  const out = source.split('');
  let i = 0;
  const blank = (from: number, to: number): void => {
    for (let k = from; k < to && k < out.length; k++) if (out[k] !== '\n') out[k] = ' ';
  };
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    if (c === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      blank(i, end === -1 ? source.length : end);
      i = end === -1 ? source.length : end;
    } else if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      blank(i, end === -1 ? source.length : end + 2);
      i = end === -1 ? source.length : end + 2;
    } else if (c === "'" || c === '"' || c === '`') {
      let k = i + 1;
      while (k < source.length) {
        if (source[k] === '\\') k += 2;
        else if (source[k] === c) break;
        else k++;
      }
      blank(i + 1, k);
      i = k + 1;
    } else i++;
  }
  return out.join('');
}

// Number of top-level elements in the array literal starting at `open` (which must index a '['). Rows
// are separated by commas at bracket depth 1; nested arrays/objects and their commas are skipped.
function countTableRows(source: string, open: number): number {
  let depth = 0;
  let rows = 0;
  // Whether anything has appeared since the last top-level comma. This is what makes a trailing comma
  // (`[a, b,]`) count two rows rather than three, and an empty table count zero rather than one.
  let pending = false;
  for (let i = open; i < source.length; i++) {
    const c = source[i];
    if (c === '[' || c === '{' || c === '(') {
      depth++;
      if (depth > 1) pending = true;
    } else if (c === ']' || c === '}' || c === ')') {
      depth--;
      if (depth === 0) return rows + (pending ? 1 : 0);
    } else if (c === ',' && depth === 1) {
      rows++;
      pending = false;
    } else if (depth >= 1 && !/\s/.test(c)) pending = true;
  }
  return 0;
}

export function countTestsInSource(source: string): number {
  const code = stripCommentsAndStrings(source);
  let total = 0;
  // `it` / `test` as a whole identifier: not a property access (`.it`), not part of a longer word.
  const call = /(^|[^.\w$])(it|test)\s*(\.\s*([a-zA-Z]+)\s*)?\(/g;
  let match: RegExpExecArray | null;
  while ((match = call.exec(code)) !== null) {
    const modifier = match[4];
    if (modifier === undefined) {
      total++;
      continue;
    }
    if (modifier === 'each' || modifier === 'for') {
      // `it.each(<table>)(name, fn)` — one test per row.
      const open = code.indexOf('[', match.index + match[0].length - 1);
      const rows = open === -1 ? 1 : countTableRows(code, open);
      total += rows > 0 ? rows : 1;
      continue;
    }
    if (modifier === 'todo') continue; // declared but never run
    total++; // only / skip / fails / concurrent / sequential — still one registered test
  }
  return total;
}

function* testFiles(root: string): Generator<string> {
  let entries: string[];
  try {
    entries = readdirSync(root);
  } catch {
    return;
  }
  for (const entry of entries) {
    const path = join(root, entry);
    if (statSync(path).isDirectory()) yield* testFiles(path);
    else if (entry.endsWith('.test.ts')) yield path;
  }
}

/** Tests declared across every installed @flighthq package, and how many files they came from. */
export function countSdkTests(packagesRoot: string): { tests: number; files: number } {
  let tests = 0;
  let files = 0;
  for (const file of testFiles(packagesRoot)) {
    tests += countTestsInSource(readFileSync(file, 'utf8'));
    files++;
  }
  return { tests, files };
}

// This counter's output is a public claim on the landing page, so it checks itself before it is
// believed. The build calls this and refuses to substitute a number if any case fails — a counter that
// has quietly started miscounting is the one failure that would put a confident wrong figure on the
// page, which is the exact problem the measured figures were introduced to end. Fourteen string
// comparisons; the cost is nothing next to the filesystem walk.
const SELF_TEST_CASES: readonly (readonly [string, number, string])[] = [
  [`it('a', () => {}); test('b', () => {});`, 2, 'plain it + test'],
  [`// it('commented', () => {});`, 0, 'line comment ignored'],
  [`/* it('a'); it('b'); */`, 0, 'block comment ignored'],
  [`const s = "it('not a test')";`, 0, 'string literal ignored'],
  [`describe('it(', () => { it('real', () => {}); });`, 1, 'describe name not counted'],
  [`it.each([1, 2, 3])('n %s', () => {});`, 3, 'each expands to rows'],
  [`it.each([\n {a:1, b:[1,2]},\n {a:2, b:[3,4]},\n])('x', () => {});`, 2, 'trailing comma + nesting'],
  [`it.each([['a',1], ['b',2]])('x', () => {});`, 2, 'array rows, no trailing comma'],
  [`it.each([])('x', () => {});`, 1, 'empty table falls back to one'],
  [`it.skip('a', () => {}); it.only('b', () => {});`, 2, 'skip/only still register'],
  [`it.todo('later');`, 0, 'todo not run'],
  [`obj.it('a');`, 0, 'property access not a test'],
  [`submit('x'); commit('y');`, 0, 'words ending in it/test not counted'],
  [`for (const n of [1,2]) it('gen', () => {});`, 1, 'loop-generated counts once'],
];

/** Case descriptions that did not produce their expected count. Empty means the counter is sound. */
export function selfTestFailures(): string[] {
  const failures: string[] = [];
  for (const [source, expected, label] of SELF_TEST_CASES) {
    const actual = countTestsInSource(source);
    if (actual !== expected) failures.push(`${label}: expected ${expected}, got ${actual}`);
  }
  return failures;
}

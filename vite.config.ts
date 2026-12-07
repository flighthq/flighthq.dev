import { defineConfig } from 'vite';

// The landing page, deployed at the flighthq.dev root (base "/"). Unlike the monorepo's landing config,
// there is NO workspace alias: `@flighthq/sdk` resolves to the published package in node_modules, so
// this builds against exactly what real consumers install. The /reference/ subpath is not built here —
// scripts/assemble.ts merges flight-reference's prebuilt bundle into dist/reference/ after this build.
//
// Every internal link in index.html is root-absolute ("/examples/"), so `base` is effectively pinned to
// "/" — setting VITE_BASE to a subpath would move the assets but not the links, and the site would
// half-break. Make the links base-relative before pointing this anywhere but the root.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
});

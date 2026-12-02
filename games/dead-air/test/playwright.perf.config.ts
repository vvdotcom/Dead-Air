// On-demand frame-time report for the Sandbox (camcorder-view task 10). Not part of test:smoke; the full scripted-night
// `test:perf` is row 15b. Run: pnpm exec playwright test --config games/dead-air/test/playwright.perf.config.ts
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import smoke from './playwright.config.ts';

export default defineConfig({
  ...smoke,
  testDir: './perf',
  outputDir: fileURLToPath(new URL('../../../test-results/perf/', import.meta.url)),
  timeout: 180_000,
});

// `pnpm test:smoke:dist`: the same smoke test against the built folder served by `vite preview` (workspace Req 10.7).
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import base, { repoRoot } from './playwright.config.ts';

export default defineConfig({
  ...base,
  outputDir: fileURLToPath(new URL('../../../test-results/smoke-dist/', import.meta.url)),
  use: { ...base.use, baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'pnpm exec vite preview --config games/dead-air/vite.config.ts',
    url: 'http://localhost:4173/',
    cwd: repoRoot,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});

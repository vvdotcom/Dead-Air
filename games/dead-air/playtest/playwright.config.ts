// `pnpm test:ui`: drives the playtest page in Chromium at 1280x720 (Req 15).
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const viewport = { width: 1280, height: 720 };

export default defineConfig({
  testDir: './e2e',
  outputDir: fileURLToPath(new URL('../../../test-results/playtest/', import.meta.url)),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5173', viewport, trace: 'off' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport, deviceScaleFactor: 1 } }],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173/playtest/',
    cwd: repoRoot,
    reuseExistingServer: !process.env['CI'],
    timeout: 60_000,
  },
});

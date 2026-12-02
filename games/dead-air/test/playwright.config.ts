// `pnpm test:smoke`: boots the game page in Chromium at 1280x720 against the dev server (workspace Req 11.2).
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

export const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const viewport = { width: 1280, height: 720 };

export default defineConfig({
  testDir: './e2e',
  outputDir: fileURLToPath(new URL('../../../test-results/smoke/', import.meta.url)),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5173', viewport, trace: 'off' },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport,
        deviceScaleFactor: 1,
        // Hardware GL through ANGLE. Headless Chromium's default here is SwiftShader (software GL), which logs
        // "GPU stall due to ReadPixels" warnings when the headless compositor reads the WebGL canvas back; the game never
        // calls readPixels. --enable-unsafe-swiftshader does not silence it (tried in task 7). SMOKE_ARGS overrides the flags.
        launchOptions: { args: (process.env['SMOKE_ARGS'] ?? '--use-angle=gl').split(' ').filter(Boolean) },
      },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173/',
    cwd: repoRoot,
    reuseExistingServer: !process.env['CI'],
    timeout: 60_000,
  },
});

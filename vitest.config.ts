import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'packages/*/src/**/*.test.ts',
      'games/*/src/**/*.test.ts',
      'games/*/test/**/*.test.ts',
      'games/*/playtest/**/*.test.ts',
      'tools/scripts/**/*.test.ts',
      'tools/horror-kit-mcp/test/**/*.test.ts',
      'apps/*/test/**/*.test.ts',
    ],
    exclude: ['**/node_modules/**', '**/e2e/**'],
  },
});

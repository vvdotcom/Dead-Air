import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Root is this game folder: the game is index.html at /, the playtest page is served at /playtest/ in dev only.
// The build input stays the root index.html, so `pnpm build:web` ships the game and not the playtest.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Every asset stays a file: Phaser loads by URL and the desktop app:// protocol serves files (workspace Req 10.5).
    assetsInlineLimit: 0,
    // Phaser 4.2.1 is one 1,410 kB chunk (370 kB gzip, measured in workspace task 13); warn only if it grows past that.
    chunkSizeWarningLimit: 1500,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
});

import { defineConfig } from 'vite';

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  base: './',
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  build: {
    rollupOptions: {
      input: { game: 'index.html', bestiary: 'bestiary.html', upgrades: 'upgrades.html', relics: 'relics.html' },
      output: { manualChunks: { phaser: ['phaser'] } },
    },
  },
});

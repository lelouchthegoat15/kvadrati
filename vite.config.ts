import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: 'client',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    watch: { awaitWriteFinish: { stabilityThreshold: 150, pollInterval: 40 } }, // files change while the page is open: only take whole ones
    proxy: { '/ws': { target: `ws://localhost:${process.env.PORT ?? 8787}`, ws: true }, ...Object.fromEntries(['/cover', '/media', '/api'].map((path) => [path, `http://localhost:${process.env.PORT ?? 8787}`])) },
  },
  test: { root: '.', include: ['tests/**/*.test.ts'] },
});

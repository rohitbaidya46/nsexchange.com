/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { copyFileSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

/** Drop the MSW worker from builds that don't use mocks, so production ships no mock code at all. */
function stripMockWorker(enabled: boolean): Plugin {
  let outDir = 'dist';
  return {
    name: 'strip-mock-worker',
    apply: 'build',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    closeBundle() {
      if (!enabled) rmSync(resolve(outDir, 'mockServiceWorker.js'), { force: true });
      // SPA fallback for hosts without rewrites (GitHub Pages serves 404.html for unknown paths).
      const index = resolve(outDir, 'index.html');
      if (existsSync(index)) copyFileSync(index, resolve(outDir, '404.html'));
    },
  };
}

export default defineConfig(({ mode }) => ({
  // Sub-path deploys (e.g. GitHub Pages project sites) set BASE_PATH=/repo-name/.
  base: process.env.BASE_PATH || '/',
  plugins: [react(), stripMockWorker(loadEnv(mode, process.cwd(), 'VITE_').VITE_ENABLE_MOCKS === 'true')],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { port: 5173, host: true },
  preview: { port: 4173 },
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query'],
          charts: ['lightweight-charts'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/unit/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    // Run unit tests in a non-Indian timezone to prove IST maths is timezone-independent.
    env: { TZ: 'America/Los_Angeles' },
    css: false,
  },
}));

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Builds the desktop client (React) into a static bundle that the embedded
// Express server serves from the same origin. In dev, Vite runs on :5173 and
// proxies /morpheus to the local server on :4500.
export default defineConfig({
  plugins: [react()],
  root: 'desktop/client-src',
  base: './',
  server: {
    port: 5173,
    proxy: { '/morpheus': 'http://localhost:4500' },
  },
  build: {
    outDir: '../client-build',
    emptyOutDir: true,
  },
});

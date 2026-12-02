import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  build: { target: 'es2020', sourcemap: false, chunkSizeWarningLimit: 300 },
});

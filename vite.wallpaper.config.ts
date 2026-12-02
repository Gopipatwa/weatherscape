import { defineConfig, type Plugin } from 'vite';

/**
 * Browsers refuse `<script type="module">` and `crossorigin` resources when a page is opened from
 * file:// (Lively Wallpaper loads local wallpapers that way). This build emits a single classic
 * script so index.html works from any folder with no server.
 */
const fileProtocol = (): Plugin => ({
  name: 'file-protocol',
  enforce: 'post',
  transformIndexHtml(html) {
    return html
      .replace(/<script type="module" crossorigin/g, '<script defer')
      .replace(/<link rel="modulepreload"[^>]*>/g, '')
      .replace(/ crossorigin/g, '');
  },
});

export default defineConfig({
  base: './',
  clearScreen: false,
  plugins: [fileProtocol()],
  build: {
    outDir: 'wallpaper',
    emptyOutDir: true,
    target: 'es2020',
    modulePreload: false,
    chunkSizeWarningLimit: 300,
    rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
  },
});

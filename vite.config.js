import { defineConfig } from 'vite';

// Build stamp (UTC month-day-hour-minute). GitHub Pages lets browsers keep index.html for ten minutes, so a phone can
// show the old game right after a deploy: index.html asks for version.json (never cached) and, if the stamp there is
// newer than its own, reloads itself under a new address (?v=stamp). The menu shows the stamp too.
const BUILD = new Date().toISOString().slice(5, 16).replace(/[-:T]/g, '');
const buildStamp = {
  name: 'nilo-build-stamp',
  apply: 'build',
  transformIndexHtml: (html) => html.replaceAll('__BUILD_ID__', BUILD),
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); },
};

export default defineConfig({
  base: './',
  define: { __NILO_BUILD__: JSON.stringify(process.env.NODE_ENV === 'production' ? BUILD : 'dev') },
  plugins: [buildStamp],
  server: { port: 5273, host: '127.0.0.1', open: false },
  preview: { port: 4273, host: '127.0.0.1', open: false },
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
  },
});

// @ts-check
import { defineConfig } from 'astro/config';
import icon from 'astro-icon';
import node from '@astrojs/node';

// Built once per language (tools/build.sh) into dist/<lang>. Pages are plain HTML made ahead of time, except the ones that
// say `prerender = false`: server.mjs renders those on each request, with their data already in them.
const lang = process.env.SITE_LANG === 'en' ? 'en' : 'tr';
const building = process.argv.includes('build');
export default defineConfig({
  outDir: `./dist/${lang}`,
  adapter: node({ mode: 'middleware' }),
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [icon({ include: { ph: ['*'] } })],
  vite: {
    // The edge CSP allows scripts only from our own files and fonts only as files: inline nothing.
    build: { assetsInlineLimit: 0 },
    define: { 'process.env.SITE_LANG': JSON.stringify(lang) },
    // The image carries no node_modules: everything the server needs goes into its bundle.
    ssr: building ? { noExternal: true } : {},
  },
  devToolbar: { enabled: false },
});

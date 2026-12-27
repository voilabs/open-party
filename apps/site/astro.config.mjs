// @ts-check
import { defineConfig } from 'astro/config';
import icon from 'astro-icon';
import node from '@astrojs/node';

// One build. Every page is rendered on request by server.mjs, because its language and words come from the panel.
const building = process.argv.includes('build');
export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'middleware' }),
  trailingSlash: 'never',
  integrations: [icon({ include: { ph: ['*'] } })],
  vite: {
    // The edge CSP allows scripts only from our own files and fonts only as files: inline nothing.
    build: { assetsInlineLimit: 0 },
    // The image carries no node_modules: everything the server needs goes into its bundle.
    ssr: building ? { noExternal: true } : {},
  },
  devToolbar: { enabled: false },
});

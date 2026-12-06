// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://rodrigofigueiredo.dev',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
    // One small stylesheet per page is cheaper inlined than fetched: it removes
    // the render-blocking request from the critical path.
    inlineStylesheets: 'always',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
  ],
  vite: {
    build: {
      // Never inline scripts or assets as data: URIs. Every script ships as a
      // file, so the Content-Security-Policy can stay 'self' plus a couple of
      // hashes instead of growing with every build.
      assetsInlineLimit: 0,
    },
  },
  devToolbar: { enabled: false },
});

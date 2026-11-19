import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://teknas.com',
  devToolbar: { enabled: false },
  vite: {
    // Lets the dev server answer through a temporary Cloudflare tunnel link for phone previews.
    server: { allowedHosts: ['.trycloudflare.com'] },
  },
});

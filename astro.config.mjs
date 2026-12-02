import { defineConfig } from 'astro/config';

export default defineConfig({
  // The live address; used for canonical links and share previews.
  site: 'https://onevisionminds.vercel.app',
  devToolbar: { enabled: false },
  vite: {
    // Lets the dev server answer through a temporary Cloudflare tunnel link for phone previews.
    server: { allowedHosts: ['.trycloudflare.com'] },
  },
});

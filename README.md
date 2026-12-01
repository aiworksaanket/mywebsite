# Teknas website

Astro site in the style of the GPG reference: GSAP + ScrollTrigger animations, Lenis smooth scrolling, and a live Three.js glass scene.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
```

## Edit content

All copy lives in `src/data/site.ts`: the hero, about points, services, industries, process steps, growth stat, cases, reviews and FAQs.

## Before launch, replace

- **Cases** (`cases`), **reviews** (`reviews`) and the **growth stat** (`stat`): all marked as samples and tagged "Sample" on the site.
- **Contact details** (`site.email`, `site.phone`, `site.address`, `site.socials`): hidden while empty.
- **Form endpoint** (`site.formEndpoint`): until it's set, the contact form refuses to send and says so.
- **Logo**: `src/components/Logo.astro` and `public/favicon.svg` are a temporary wordmark.

## Where the motion lives

- Hero particle bust (faceless head and shoulders built from points, with silver-to-signal-orange particle ribbons and cursor interaction): `src/scripts/figure.ts`.
- Glass 3D ("Make your business grow" reveal, footer): `src/scripts/glass.ts`. Both are mounted by `src/components/Glass.astro`. It pauses when offscreen and renders a single still frame for reduced motion.
- Section animations: `src/components/home/*.astro`. Shared helpers are in `src/scripts/motion.ts`.
- Every animation respects `prefers-reduced-motion`.

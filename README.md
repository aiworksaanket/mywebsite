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

- Hero particle waves (silver-to-signal-orange particle ribbons with cursor interaction): `src/scripts/waves.ts`. Earlier hero versions are kept on the `blender-bust`, `particle-figure`, `particle-brain` and `particle-ribbon` branches.
- "Make your business grow" reveal: a variant of the hero particle waves (`src/scripts/waves.ts`, `variant: 'grow'`), gathered into a knot that rises to the right.
- Footer "Let’s Talk" panel: another variant of the same waves (`variant: 'talk'`), two ribbons meeting from either side that lean in on hover. All three are mounted by `src/components/Glass.astro`; each pauses when offscreen and renders a single still frame for reduced motion.
- "How we work" steps diagram: a ribbon of dots that twists into an orange knot at the current step and carries it to the next one (`src/scripts/stepsWave.ts`, driven by `src/components/home/Steps.astro`).
- Section animations: `src/components/home/*.astro`. Shared helpers are in `src/scripts/motion.ts`.
- Every animation respects `prefers-reduced-motion`.

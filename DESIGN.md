---
name: Teknas
description: A calm, premium agency site in white and one deep royal blue, with live transmission glass and hairline orbit line-art.
colors:
  royal-blue: "#003c97"
  cobalt: "#0a4fbf"
  azure: "#2f7fe0"
  dusk-blue: "#4f7cc4"
  sky-wash: "#e9f0fb"
  signal-orange: "#f0582a"
  white: "#ffffff"
  paper: "#f6f7f9"
  headline-grey: "#898995"
  body-grey: "#5e6573"
  ink: "#12182a"
  hairline: "#e3e6eb"
  on-blue-muted: "#c3d3ef"
typography:
  hero:
    fontFamily: "Inter Tight, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 1.5rem + 2.9vw, 4rem)"
    fontWeight: 400
    lineHeight: 1.02
    letterSpacing: "-0.04em"
  display:
    fontFamily: "Inter Tight, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(3rem, 1.5rem + 5.4vw, 6rem)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Inter Tight, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 1.5rem + 2.9vw, 4rem)"
    fontWeight: 400
    lineHeight: 1.02
    letterSpacing: "-0.04em"
  headline-small:
    fontFamily: "Inter Tight, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 1.035rem + 1.905vw, 2.75rem)"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Inter Tight, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.25rem, 0.95rem + 1.25vw, 2rem)"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  subtitle:
    fontFamily: "Inter Tight, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.125rem, 0.985rem + 0.571vw, 1.5rem)"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter Tight, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter Tight, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  small:
    fontFamily: "Inter Tight, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  focus: "4px"
  field: "4px"
  pill: "999px"
  round: "50%"
spacing:
  s1: "0.5rem"
  s2: "1rem"
  s3: "1.5rem"
  s4: "2.5rem"
  s5: "4rem"
  s6: "clamp(5rem, 3rem + 6vw, 8.5rem)"
  gutter: "clamp(1.25rem, 0.45rem + 4.3vw, 4.375rem)"
  max: "1440px"
  header: "80px"
components:
  button-pill:
    backgroundColor: "{colors.royal-blue}"
    textColor: "{colors.white}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.4rem 0 1.15rem"
    height: "48px"
  button-pill-hover:
    backgroundColor: "{colors.white}"
    textColor: "{colors.royal-blue}"
  button-pill-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.royal-blue}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.4rem 0 1.15rem"
    height: "48px"
  button-pill-light:
    backgroundColor: "{colors.white}"
    textColor: "{colors.royal-blue}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.4rem 0 1.15rem"
    height: "48px"
  button-pill-light-hover:
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.white}"
  link-dot:
    textColor: "{colors.royal-blue}"
    typography: "{typography.label}"
  button-round:
    backgroundColor: "transparent"
    textColor: "{colors.royal-blue}"
    rounded: "{rounded.round}"
    size: "44px"
  button-round-hover:
    backgroundColor: "{colors.royal-blue}"
    textColor: "{colors.white}"
  chip:
    backgroundColor: "{colors.white}"
    textColor: "{colors.royal-blue}"
    rounded: "{rounded.pill}"
    padding: "0 1rem"
    height: "42px"
  chip-selected:
    backgroundColor: "{colors.royal-blue}"
    textColor: "{colors.white}"
  tag:
    textColor: "{colors.body-grey}"
    rounded: "{rounded.pill}"
    padding: "0 0.8rem"
    height: "28px"
  badge-sample:
    backgroundColor: "{colors.signal-orange}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    padding: "0 0.55rem"
    height: "22px"
  input-underline:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "0"
    padding: "0.7rem 0"
    height: "48px"
  card-outline:
    backgroundColor: "{colors.white}"
    rounded: "0"
    padding: "clamp(1.25rem, 1rem + 1.2vw, 2.25rem)"
---

# Design System: Teknas

## Overview

**Creative North Star: "The Quiet Orbit"**

Teknas speaks in the calm, premium idiom of a promotion agency: wide white ground, one deep royal blue used as the only field colour, and a grey voice for headlines with the brand name picked out in blue. Everything decorative is either a hairline circle or a dot; the single warm note is a small orange-red signal dot that marks the point of interest in an orbit, a diagram, or a chart. The world is pinned by the user to the gpg.dops.agency look and rebuilt in the project's own code; the noisy dark-gradient agency template is refused.

Depth comes from one material only: live transmission glass. Frosted and clear glass discs, with cobalt bodies behind them, drift through a blue-to-cyan gradient rendered in Three.js; it fills the hero band, the footer and the "grow" reveal. Everywhere else the page is flat, separated by 1px hairlines rather than shadows or tinted cards.

Motion is slow and scroll-led: smooth scrolling, words that rise out of blur, paragraphs that light up as you read them, pinned sections that scrub. Density is low; sections are a viewport tall and type is large and regular-weight, never bold.

**Key Characteristics:**
- White ground, royal-blue fields, grey headlines with the brand in blue.
- Regular-weight Inter Tight with negative tracking at every display size.
- Pill buttons with a leading 6px dot that floods the pill on hover.
- Hairline circles and ellipses as the only illustration; orange signal dots as the only accent.
- Live transmission glass as the single depth material.
- Scroll-scrubbed motion with a full static rendering under reduced motion.

## Colors

One deep blue carries the brand; a ladder of lighter blues serves line-art and states; a single orange-red is reserved for signal dots; greys do the talking.

### Primary
- **Royal Blue** (royal-blue): the only field colour. Full-bleed About, Industries, Stat and Reviews panels, the mobile menu, the footer base, primary pill fill, nav links, h2/h3 on white, selection and scrollbar.
- **Cobalt** (cobalt): line-art strokes on white (Services rings, Steps rings), review bubbles on blue, the hover flood of the light pill.
- **Azure** (azure): a lighter step in the blue ladder; reserved for gradient and glass work, not text.
- **Dusk Blue** (dusk-blue): faint text on blue fields (the Industries marquee at rest) and hover borders on white. Decorative only; never body text on blue.
- **Sky Wash** (sky-wash): the palest blue tint, available for quiet backgrounds.

### Tertiary
- **Signal Orange** (signal-orange): the accent. Orbit dots, the marked bar in the Stat chart, Steps diagram dots and rings, numbered contact steps, the focus ring, the text caret, and the Sample badge.

### Neutral
- **White** (white): the page ground and text on blue.
- **Paper** (paper): the scrollbar track; a near-white for quiet surfaces.
- **Headline Grey** (headline-grey): the hero headline and section titles on white (Clients). Large text only.
- **Body Grey** (body-grey): paragraphs, tags and secondary copy on white (4.5:1+ on white).
- **Ink** (ink): form labels, form input text and list text where full contrast is needed.
- **Hairline** (hairline): every 1px divider, card outline, tag border and the solid header's underline.
- **On-Blue Muted** (on-blue-muted): paragraphs and captions on royal-blue fields.

### Named Rules
**The One Field Rule.** Royal blue is the only colour a section may be filled with. Sections alternate white and royal blue; no other tinted bands.

**The Signal Rule.** Signal orange appears only as a dot, a thin ring, a single marked bar, the focus ring, or the Sample badge. It never fills a button, a heading, or a background.

**The Grey Voice Rule.** Hero and section headlines on white are grey, with the brand name or the key phrase in royal blue. On blue fields, headlines are white.

## Typography

**Display Font:** Inter Tight (with ui-sans-serif, system-ui, sans-serif)
**Body Font:** Inter Tight
**Label Font:** Inter Tight at weight 600

**Character:** One neo-grotesk throughout, set at regular weight with tight negative tracking so large type reads soft and confident rather than loud. Inter Tight is a deliberate free stand-in for the reference's licensed PP Mori; the detector's overused-font flag for it is waived in `.impeccable/config.json`. It is self-hosted as a variable woff2 (100 to 900) with latin and latin-ext subsets.

### Hierarchy
The scale is measured from the reference (gpg.dops.agency) at 390px and 1440px wide and interpolated between.
- **Hero** (400, 36 to 64px, 1.02, -0.04em): the homepage opening statement only, grey, balanced, max about 21ch.
- **Display** (400, 48 to 96px, 0.98, -0.04em): large single statements and numbers. Oversized one-offs (the pinned Services word up to 15rem, the Industries marquee 52 to 96px, the stat number 96 to 140px) follow the same tracking.
- **Headline** (400, 36 to 64px, 1.02, -0.04em): section and service titles, balanced, 12 to 20ch.
- **Headline small** (400, 24 to 44px, 1.2, -0.035em): the About Build / Automate / Market titles.
- **Title** (400, 20 to 32px, 1.2, -0.03em): card names, mid-level headings, the FAQ closing line.
- **Subtitle** (400, 18 to 24px, 1.3, -0.01em): lead paragraphs (About intro), FAQ questions and review quotes.
- **Body** (400, 1rem, 1.5): paragraphs, max 46ch (up to 60ch in FAQ answers).
- **Label** (600, 1rem, 0.875rem on phones, -0.01em): pills, nav, dot links.
- **Small** (400, 0.875rem): captions, card categories, footer base, form hints.

### Named Rules
**The Regular Weight Rule.** Display and headline type is weight 400. Two display moments, the Grow words and the footer "Let's Talk", are 500, standing in for the reference's semibold there (Inter Tight 600 reads too heavy at that size). Weight 600 is for interactive labels; nothing is bold.

**The Tight-but-Clear Tracking Rule.** Display tracking is -0.04em and loosens as size drops (-0.035, -0.03, -0.01). The reference sets -0.05em in PP Mori; in the narrower Inter Tight that makes letters touch, so -0.04em is the floor.

## Layout

A single centred container (max 1440px) with a fluid gutter (clamp 1 to 3.5rem). Vertical rhythm runs on a six-step scale: s1 0.5rem, s2 1rem, s3 1.5rem, s4 2.5rem, s5 4rem, and a fluid section step s6 (clamp 5 to 8.5rem) used as the default section padding. The fixed header is 80px; page heads pad from header height plus s6.

Sections are built to the viewport: many are 100svh tall and pin while their content scrubs. Two-column splits (Services list beside pinned art, Industries side beside the marquee, FAQ title beside the list, contact side beside the form) collapse to one column between 760 and 900px. Below 860px, pinned and horizontally scrubbed sections become plain stacked flow and their decorative art is hidden.

## Elevation & Depth

The page is flat. Separation is by 1px hairlines and by alternating white and royal-blue fields, not by shadow. The one depth material is the live transmission glass scene: thick glass discs (cylinders 0.34 deep) in physical glass: a frosted #58b4ff body (transmission 1, ior 1.45, roughness 0.3, clearcoat 0.55 at roughness 0.12, specular 0.45, env intensity 0.45, attenuated toward #1468ff over 2.2), a clear #7cc8ff variant at roughness 0.08, a pale #4fb2ff half-transmissive disc, and solid cobalt #0a3ec4 bodies with no sheen. Each disc's edge carries its own polished rim material (white with an icy emissive glow, or light blue on cobalt discs) so it reads as a thick lens. The scene refracts a #08348f to #1258cc to #2a9cf0 gradient under environment intensity 0.65 with no tone mapping, lit by a key light at 1.5, a rim light at 3.2 and a top light at 1.4. It loads lazily when near the viewport, fades in over a CSS fallback of three tilted translucent ellipses, caps pixel ratio at 1.5, and renders one still frame under reduced motion.

### Shadow Vocabulary
- **Header hairline** (`box-shadow: 0 1px 0 var(--line)`): the solid header's bottom rule once scrolled.
- **Card lift** (`box-shadow: 0 24px 40px -32px rgb(0 60 151 / 0.45)`): a soft blue underglow on hovered work cards only.
- **Dot halo** (`box-shadow: 0 0 0 3px rgb(240 88 42 / 0.25)`): a faint ring around an orbiting signal dot.

### Named Rules
**The One Material Rule.** Glass is the only rich material, and it lives in full-bleed bands (hero, footer, grow reveal). Do not put glass, blur or gradients on cards, buttons or panels.

## Shapes

Two shapes rule: the perfect circle and the fully rounded pill. Buttons, chips, tags and badges are 999px pills; icon buttons, FAQ toggles, review bubbles, orbit rings and dots are circles. Containers are square-cornered: work cards and the contact form are 1px hairline outlines with no radius. The only small radius is 4px, on the focus ring and the message textarea.

Illustration is hairline orbit line-art: 1 to 1.5px strokes (non-scaling) in cobalt on white or translucent white on blue, drawn as concentric or offset circles and ellipses, with filled royal-blue dots, pale grey discs and orange signal dots marking the point of interest. Each figure is a small metaphor (stacked rings for layers of a site, ripples for reach, a body leaving orbit for launch).

## Components

### Buttons
Pills with a leading dot; calm at rest, a tactile flood on hover.
- **Shape:** fully rounded pill (999px), min height 48px, 1.5px border in the fill colour.
- **Primary:** royal-blue fill, white label and a 6px white dot before the label.
- **Hover / Focus:** the leading dot grows into a 32px disc carrying an arrow that slides in, and the pill background squeezes to 98%×93% (0.95s, cubic-bezier(0.22, 1, 0.36, 1)). Focus is a 2px signal-orange outline offset 3px.
- **Ghost:** transparent with a currentColor border and dot; used for Learn more, Menu, and on blue fields.
- **Light:** white fill with blue label and dot, for use on royal-blue fields; floods cobalt on hover.
- **Dot link:** text link in royal blue with a 6px leading dot that grows 1.8x on hover and an underline.
- **Round icon button:** 44px circle, 1px blue (or white on blue) outline, thin stroked arrow; fills on hover.

### Chips
- **Style:** 42px pill, white with a hairline border and blue text; border turns blue on hover.
- **State:** selected chips (aria-pressed) fill royal blue with white text.
- **Tag:** a 28px hairline pill in body grey for project tags; static, not interactive.

### Cards / Containers
- **Corner Style:** square (0).
- **Background:** white.
- **Shadow Strategy:** none at rest; the card lift underglow on hover.
- **Border:** 1px hairline, turning dusk blue on hover.
- **Internal Padding:** clamp 1.25 to 2.25rem.
- In carousels, cards sit at 40% opacity until active, hovered or focused.

### Inputs / Fields
- **Style:** underline-only text inputs (1px #c9ced8 bottom border, no radius, 48px tall); the textarea is a full 1px outline with a 4px radius.
- **Focus:** the underline turns royal blue and gains a 1px blue under-shadow; no outline glow.
- **Error / Disabled:** invalid fields take a red border with a small red message beneath; disabled pills drop to 60% opacity.

### Navigation
- **Style:** fixed 80px header, logo left, royal-blue 0.95rem/500 links and a Let's Talk pill right. Links draw a 1px underline from the left on hover and for the current page.
- **Scroll behaviour:** transparent at the top, near-solid white with a hairline after 30px, hides on scroll down past 500px and returns on scroll up.
- **Mobile:** below 900px a ghost Menu pill opens a full-screen royal-blue menu of large (up to 3.2rem) links separated by translucent white hairlines, with a light Let's Talk pill; Escape closes it and smooth scrolling pauses while open.

### Orbit Figure (signature)
A hairline ring with a solid core and an orange signal dot riding the ring. On blue fields the ring is translucent white and the core white; on page heads the ring is cobalt at half opacity and the core royal blue. The dot's carrier rotates with scroll (or slowly on a loop in page heads), and on the About panel successive orbits are joined by a drawn hairline path.

### Sample Badge (content convention)
Content that is not yet real (sample case studies, placeholder reviews and clients, the placeholder statistic) carries a small signal-orange pill (0.7rem, 600, uppercase, 0.04em tracking) reading "Sample", or "Example figure" on the statistic. Visitor-facing placeholder copy is written for the visitor, never the owner: "Example project. The full case study is coming soon." for cases, and "A review … will appear here soon." for reviews. Instructions to the site owner live only in code comments. Reviewer attributions use square-bracket slots such as "[Name] — [Role]"; empty contact fields are hidden rather than shown blank. The badge is a truth marker for unfinished content, not a decorative label.

### Motion
Smooth scrolling (Lenis, 1.15s, exponential ease-out) drives everything through scroll triggers. The house curve is cubic-bezier(0.16, 1, 0.3, 1) in CSS and expo.out in GSAP, at 0.45 to 1.2s. The grammar follows the GPG reference: a first-visit loader (blue panel, spinning mark, title words rising 75px with opacity, a dot climbing a line to 100%, then a word clip-up and a bottom-up panel wipe), and a page transition between pages (blue panel sweeps in from the right with the page name and bouncing dots, a white panel sweeps out); headlines split into words that rise 45px with opacity, power2.out, 0.9s, 0.07s stagger, after the loader lifts; long paragraphs light word by word from 22% to full opacity as they scroll through; blocks rise 36px and fade in once; pinned sections scrub (Services title scales up from 0.32, Steps advance one per wheel gesture while pinned, the circle diagram re-arranging between two layouts, the Grow circle reveal opens); line-art rings scale in with a 45ms per-ring stagger; the Industries list rolls vertically while a white spotlight circle follows the cursor; review bubbles drop in with physics and can be dragged; an 'Explore' label cursor trails the pointer over the cases carousel; pill hovers grow the dot into an arrow disc while the pill squeezes slightly. Under prefers-reduced-motion every effect is skipped and pinned sections render as static stacked content.

## Do's and Don'ts

### Do:
- **Do** fill sections only with white or royal blue, and alternate them.
- **Do** set every headline at weight 400 with tracking between -0.03em and -0.01em.
- **Do** lead every primary action with the pill and its 6px dot; use the light pill on blue fields.
- **Do** draw illustration as 1 to 1.5px hairline circles and ellipses, with signal-orange dots marking the point of interest.
- **Do** separate content with 1px hairlines instead of shadows or tinted cards.
- **Do** mark any non-real content with the Sample badge and keep placeholder slots in square brackets.
- **Do** ship a static, fully readable rendering for reduced motion and narrow screens.

### Don't:
- **Don't** use signal orange as a fill for buttons, headlines or backgrounds.
- **Don't** introduce a second field colour, a dark gradient band, or glass outside the full-bleed glass bands.
- **Don't** set display type bold or track it tighter than -0.03em.
- **Don't** use headline grey or dusk blue for body-size text.
- **Don't** round cards or panels; radius belongs to pills and circles.
- **Don't** add small uppercase labels above headings; the uppercase treatment belongs to the Sample badge alone.

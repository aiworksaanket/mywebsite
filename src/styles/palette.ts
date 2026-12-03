/**
 * The site's colours, in one place. The CSS custom properties in global.css carry the same
 * values; keep the two in step. Every particle scene and canvas drawing takes its colours from
 * here instead of writing its own hex values, so the sections can't drift apart.
 */
export const PALETTE = {
  charcoal: '#111318', // --blue: the dark sections
  night: '#08090d',    // --night: behind the particle scenes (hero, grow, footer)
  white: '#ffffff',    // --white: brightest particles, cores
  silver: '#d6d9df',   // --silver: the body of the white particles
  steel: '#9299a4',    // --steel: dim particles, far side of forms
  signal: '#ff4a1c',   // --signal: the accent
  amber: '#ff8a32',    // --amber: the hottest part of the signal glow
  grey: '#8a8a86',     // --grey: headline grey
  line: '#e4e4df',     // --line: hairlines on light fields
  ring: '#d5d7dc',     // --ring: light-grey strokes on light fields
} as const;

/** "r,g,b" for building rgba() strings on a 2D canvas. */
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',');
/** [r, g, b] for mixing colours by hand. */
export const rgbArr = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

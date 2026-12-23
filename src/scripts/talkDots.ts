/**
 * Behind the footer's "Let's Talk": an even field of small dots with one soft wave passing slowly
 * through it, and a single orange dot, the ball of the OVM mark. When the wave reaches that dot it
 * swells and warms its neighbours. Dots grow under the pointer and stay quiet behind the words.
 *
 * Plain 2D canvas, under two thousand dots. It is drawn only while it can be seen, and as one still
 * picture for prefers-reduced-motion. Lengths are for a panel 1280 wide and scale with it.
 */
import { PALETTE, rgbArr } from '../styles/palette';

const EVERY = 660;                 // from one wave to the next, down the slope
const SPEED = 46;                  // how far it moves in a second
const START = 330;                 // where the wave is in the still picture
const ORANGE = [0.72, 0.25];       // the orange dot's place, as shares of width and height

const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function mountTalkDots(canvas: HTMLCanvasElement, { area, reduce }: { area: HTMLElement; reduce: boolean }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cool = rgbArr(PALETTE.silver), amber = rgbArr(PALETTE.amber), hot = rgbArr(PALETTE.signal);
  let W = 0, H = 0, k = 1, gap = 20, cols = 0, rows = 0, left = 0, top = 0, ox = 0, oy = 0;
  const layout = () => {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!box.width || !box.height) return;
    W = box.width; H = box.height; k = Math.max(0.55, W / 1280);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    gap = Math.min(30, Math.max(12.5, W / 64));
    cols = Math.ceil(W / gap) + 1; rows = Math.ceil(H / gap) + 1;
    left = (W - (cols - 1) * gap) / 2; top = gap * 0.4;
    ox = Math.round((W * ORANGE[0] - left) / gap); oy = Math.round((H * ORANGE[1] - top) / gap);
  };

  const mouse = { x: 0, y: 0, want: 0, on: 0 };
  let clock = 0;
  /** 0..1: how near the crest of the wave a point is. */
  const swell = (x: number, y: number) => {
    const u = (x * 0.42 + y) / k - 70 * Math.sin(x / k / 210 + clock * 0.12) - START - clock * SPEED;
    const d = ((((u + EVERY / 2) % EVERY) + EVERY) % EVERY) - EVERY / 2;
    return Math.exp(-((d / 125) ** 2));
  };
  const draw = () => {
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    const size = Math.max(0.72, Math.min(1.5, gap / 20)), words = H - 0.172 * W;
    const px = left + ox * gap, py = top + oy * gap, lit = swell(px, py), warm = (38 + 46 * lit) * Math.max(0.7, gap / 20);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = left + i * gap, y = top + j * gap;
      if (i === ox && j === oy) continue;
      const seen = reduce ? 1 : ease(0, 0.7, clock - (x / W) * 0.9 - (y / H) * 0.25);
      if (!seen) continue;
      const near = mouse.on * Math.exp(-((x - mouse.x) ** 2 + (y - mouse.y) ** 2) / (2 * (62 * Math.max(0.7, k)) ** 2));
      const s = Math.min(1, swell(x, y) + near), quiet = 1 - ease(words - gap, words + gap * 1.5, y);
      const heat = Math.exp(-((x - px) ** 2 + (y - py) ** 2) / (warm * warm)) * (0.25 + 0.75 * lit);
      const r = (1 + 2.1 * s * (0.55 + 0.45 * quiet) + 0.7 * heat) * size * seen, a = (0.16 + 0.62 * s) * (0.3 + 0.7 * quiet) + 0.5 * heat;
      const t = Math.min(1, heat * 1.5), c = cool.map((v, n) => Math.round(t < 0.5 ? v + (amber[n] - v) * t * 2 : amber[n] + (hot[n] - amber[n]) * (t * 2 - 1))); // by way of amber, never pink
      ctx.fillStyle = `rgba(${c},${Math.min(1, a * seen)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    const seen = reduce ? 1 : ease(0.9, 1.7, clock);
    ctx.fillStyle = PALETTE.signal;
    ctx.beginPath(); ctx.arc(px, py, (7 + 2.6 * lit + 0.35 * Math.sin(clock * 1.8)) * size * seen, 0, Math.PI * 2); ctx.fill();
  };

  let raf = 0, last = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; // only drawn frames count
    last = now;
    clock += dt;
    mouse.on += (mouse.want - mouse.on) * (1 - Math.exp(-dt * 6));
    draw();
  };
  layout();
  new ResizeObserver(() => { layout(); if (!raf && (reduce || clock)) draw(); }).observe(canvas);
  if (reduce) { draw(); return; }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
  }, { threshold: 0.12 }).observe(area);
  area.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = canvas.getBoundingClientRect();
    mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; mouse.want = 1;
  }, { passive: true });
  area.addEventListener('pointerleave', () => { mouse.want = 0; });
}

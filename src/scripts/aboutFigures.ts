import { gsap } from 'gsap';
import { PALETTE, rgb } from '../styles/palette';

/**
 * About section figures, drawn in points (the same particle language as the hero waves):
 * All three share one structure, so they read as a set: the same globe of dots turning slowly,
 * the white core and the orange dot the scroll carries round it. What the globe does tells the
 * headline:
 *  - Build: the globe gathers out of a scattered cloud as the section scrolls in.
 *  - Automate: the globe is a machine of latitude belts turning in alternate directions, carrying
 *    their items like conveyors. A light runs each belt in turn and hands the work up to the next,
 *    so a workflow completes itself, then starts again. Scrolling in lines the twisted belts up;
 *    the pointer speeds the work up.
 *  - Market: the globe grows from small to full size as the section scrolls in (scaling), and
 *    waves of reach spread across it from the orange dot's side, lifting the dots as they pass.
 *    The pointer strengthens the waves.
 * The connectors are dotted streams with light flowing along them toward the next figure.
 *
 * The scroll behaviour is unchanged and still lives in About.astro: it scrubs each `[data-spin]`
 * rotation and each connector path's stroke-dashoffset. This only reads those values and draws.
 */

type Fig = { x: number; y: number; r: number };
const WHITE = rgb(PALETTE.white), ORANGE = rgb(PALETTE.signal);

export function mountAboutFigures(
  box: HTMLElement,
  orbits: HTMLElement[],
  spins: HTMLElement[],
  paths: SVGPathElement[],
  reduce: boolean,
) {
  const canvas = document.createElement('canvas');
  canvas.className = 'about-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  box.prepend(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // The canvas reaches M px past the box on every side, so figures at its edges (and the orange
  // dot riding outside their rings) are never clipped.
  const M = 80;
  let W = 0, H = 0, dpr = 1;
  let figs: Fig[] = [];
  const resize = () => {
    const b = box.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = b.width; H = b.height;
    canvas.width = Math.round((W + 2 * M) * dpr); canvas.height = Math.round((H + 2 * M) * dpr);
    canvas.style.width = `${W + 2 * M}px`; canvas.style.height = `${H + 2 * M}px`;
    canvas.style.left = `${-M}px`; canvas.style.top = `${-M}px`;
    figs = orbits.map((o) => { const r = o.getBoundingClientRect(); return { x: r.left + r.width / 2 - b.left, y: r.top + r.height / 2 - b.top, r: r.width / 2 }; });
    draw();
  };

  // The globe: points on a sphere (Fibonacci spiral), each with a scattered starting place.
  const N = 340, BANDS = 7;
  const sphere = Array.from({ length: N }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / N, rr = Math.sqrt(1 - y * y), th = i * 2.39996;
    const a = Math.random() * Math.PI * 2, d = 1.4 + Math.random() * 1.4;
    return { x: Math.cos(th) * rr, y, z: Math.sin(th) * rr, sx: Math.cos(a) * d, sy: Math.sin(a) * d * 0.7, seed: Math.random() };
  });

  // Automate's globe: the same sphere, but its dots laid out on latitude belts, so the belts read
  // as the parts of a machine. Every fifth dot is an item the belt carries.
  const belts: { lon: number; y: number; rr: number; band: number; item: boolean; seed: number }[] = [];
  for (let b = 0; b < BANDS; b++) {
    const y = -0.86 + (1.72 * b) / (BANDS - 1), rr = Math.sqrt(1 - y * y), n = Math.round(54 * rr);
    for (let k = 0; k < n; k++) belts.push({ lon: (k / n) * Math.PI * 2, y, rr, band: b, item: k % 5 === 0, seed: Math.random() });
  }

  // Dots are batched by colour and opacity level, then each batch is filled once.
  const LEVELS = 10;
  let batch: (Path2D | undefined)[] = [];
  const dot = (x: number, y: number, r: number, a: number, orange = false) => {
    if (a <= 0.02) return;
    const k = (orange ? LEVELS : 0) + Math.min(LEVELS - 1, Math.round(a * (LEVELS - 1)));
    const p = batch[k] ?? (batch[k] = new Path2D());
    p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2);
  };
  const flush = () => {
    batch.forEach((p, k) => {
      if (!p) return;
      const orange = k >= LEVELS, a = (k % LEVELS) / (LEVELS - 1);
      ctx!.fillStyle = `rgba(${orange ? ORANGE : WHITE},${a.toFixed(3)})`;
      ctx!.fill(p);
    });
    batch = [];
  };

  const spinDeg = (i: number) => Number(gsap.getProperty(spins[i], 'rotate')) || 20;
  const lineProgress = (p: SVGPathElement) => {
    const len = parseFloat(p.style.strokeDasharray) || 0;
    if (!len) return 0;
    const off = parseFloat(String(gsap.getProperty(p, 'strokeDashoffset'))) || 0;
    return Math.min(1, Math.max(0, 1 - off / len));
  };

  // pointer: a figure under it brightens a little
  let px = -1e4, py = -1e4;
  const onMove = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); px = e.clientX - b.left - M; py = e.clientY - b.top - M; };
  window.addEventListener('pointermove', onMove, { passive: true });
  const glow: number[] = [];

  const t0 = performance.now();
  function draw() {
    if (!W || !H) return;
    const time = reduce ? 4 : (performance.now() - t0) / 1000;
    ctx!.setTransform(dpr, 0, 0, dpr, M * dpr, M * dpr);
    ctx!.clearRect(-M, -M, W + 2 * M, H + 2 * M);

    // Connectors: dotted streams, drawn as far as the scroll has drawn the line, with pulses of
    // light running along them toward the next figure.
    paths.forEach((path, i) => {
      const a = figs[i], b = figs[i + 1];
      if (!a || !b || !a.r || !b.r) return;
      const p = reduce ? 1 : lineProgress(path);
      if (p <= 0) return;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const x1 = a.x + Math.cos(ang) * a.r * 1.12, y1 = a.y + Math.sin(ang) * a.r * 1.12;
      const x2 = b.x - Math.cos(ang) * b.r * 1.12, y2 = b.y - Math.sin(ang) * b.r * 1.12;
      const len = Math.hypot(x2 - x1, y2 - y1), step = 7;
      for (let s = 0; s <= len * p; s += step) {
        const t = s / len;
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(s / 26 - time * 4), 8);
        dot(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 1.2 + 0.9 * pulse, 0.3 + 0.7 * pulse);
      }
      if (p < 0.999) { // the drawing tip
        const hx = x1 + (x2 - x1) * p, hy = y1 + (y2 - y1) * p;
        dot(hx, hy, 3.2, 1, true);
      }
    });

    figs.forEach((f, i) => {
      if (!f.r) return; // figures are hidden on phones
      const { x: cx, y: cy } = f;
      const near = Math.hypot(px - cx, py - cy) < f.r * 1.25 ? 1 : 0;
      glow[i] = (glow[i] ?? 0) + (near - (glow[i] ?? 0)) * 0.08;
      const R = f.r * (1 + 0.03 * glow[i]);
      // how far the scroll has brought the figure in (0..1), as Build's globe uses it
      const built = reduce ? 1 : Math.min(1, Math.max(0, (spinDeg(i) - 20) / 140));
      const e = built * built * (3 - 2 * built);
      const lift = 1 + 0.35 * glow[i];
      const rot = (spinDeg(i) * Math.PI) / 180;

      if (i % 3 === 0) {
        // Build: the globe gathers as the scroll turns it, then keeps turning slowly
        const ay = time * 0.25 + rot * 0.6, ax = 0.38;
        const cy1 = Math.cos(ay), sy1 = Math.sin(ay), cx1 = Math.cos(ax), sx1 = Math.sin(ax);
        for (const q of sphere) {
          const x = q.x * cy1 + q.z * sy1, z0 = -q.x * sy1 + q.z * cy1;
          const y = q.y * cx1 - z0 * sx1, z = q.y * sx1 + z0 * cx1;
          const depth = (z + 1) / 2;
          const gx = x + (q.sx - x) * (1 - e), gy = y + (q.sy - y) * (1 - e);
          const tw = 0.8 + 0.2 * Math.sin(time * 2 + q.seed * 30);
          dot(cx + gx * R * 0.9, cy + gy * R * 0.9, 0.8 + 1.1 * depth, (0.12 + 0.8 * depth * depth) * tw * lift * (0.4 + 0.6 * e));
        }
      } else if (i % 3 === 1) {
        // Automate: belts turning in alternate directions (twisted out of line until the scroll
        // brings the figure in), and a light that runs each belt in turn, bottom to top, leaving
        // the finished belts lit until the whole run is done.
        const ay = time * 0.1 + rot * 0.6, ax = 0.38;
        const cy1 = Math.cos(ay), sy1 = Math.sin(ay), cx1 = Math.cos(ax), sx1 = Math.sin(ax);
        const TAU = Math.PI * 2;
        const speed = 1 + 0.8 * glow[i];
        const cycle = (time * 0.38 * speed) % (BANDS + 1.5); // a pause at the end, then again
        const cur = Math.floor(cycle), f = cycle - cur;
        const done = cur > BANDS - 1 ? Math.max(0, 1 - (cycle - BANDS) / 1.5) : 1;
        for (const q of belts) {
          const dir = q.band % 2 ? 1 : -1;
          const spin = dir * time * 0.4 * speed + (1 - e) * (q.band - (BANDS - 1) / 2) * 1.1;
          const lon = q.lon + spin;
          const x0 = Math.cos(lon) * q.rr, z0 = Math.sin(lon) * q.rr;
          const x = x0 * cy1 + z0 * sy1, zr = -x0 * sy1 + z0 * cy1;
          const y = -q.y * cx1 - zr * sx1, z = -q.y * sx1 + zr * cx1;
          const depth = (z + 1) / 2;
          let hot = 0;
          if (q.band < cur) hot = 0.45 * done;
          else if (q.band === cur) {
            const d = f * TAU - q.lon; // how far behind the light this dot is, along its belt
            hot = d >= 0 ? 0.45 + 0.55 * Math.max(0, 1 - d / 1.4) : 0;
          }
          hot *= e;
          const tw = 0.85 + 0.15 * Math.sin(time * 2 + q.seed * 30);
          const a = (0.1 + 0.6 * depth * depth) * tw * lift * (0.4 + 0.6 * e) * (q.item ? 1.5 : 0.8);
          dot(cx + x * R * 0.9, cy + y * R * 0.9, (q.item ? 1.5 : 0.8) + 0.9 * depth + 0.7 * hot,
            Math.min(1, a + hot * (0.25 + 0.75 * depth)));
        }
      } else {
        // Market: the globe grows to full size as the scroll brings it in, and waves of reach spread
        // over it from the side the orange dot is on: lifting the dots as they pass, orange where
        // they start and white as they reach further.
        const ay = time * 0.25 + rot * 0.6, ax = 0.38;
        const cy1 = Math.cos(ay), sy1 = Math.sin(ay), cx1 = Math.cos(ax), sx1 = Math.sin(ax);
        const oa = rot - Math.PI / 2;
        const sl = Math.hypot(1, 0.6), sxv = Math.cos(oa) / sl, syv = Math.sin(oa) / sl, szv = 0.6 / sl;
        const grow = 0.55 + 0.45 * e;
        const amp = (0.75 + 0.25 * glow[i]) * e;
        for (const q of sphere) {
          const x0 = q.x * cy1 + q.z * sy1, zr = -q.x * sy1 + q.z * cy1;
          const y = q.y * cx1 - zr * sx1, z = q.y * sx1 + zr * cx1;
          const d = Math.acos(Math.max(-1, Math.min(1, x0 * sxv + y * syv + z * szv))); // distance from the source
          const ph = d * 2.6 - time * 1.7 * (1 + 0.5 * glow[i]);
          const crest = Math.pow(Math.max(0, Math.sin(ph)), 2) * (1 - 0.4 * d / Math.PI) * amp;
          const k = grow * (1 + 0.2 * crest);
          const depth = (z + 1) / 2;
          const tw = 0.8 + 0.2 * Math.sin(time * 2 + q.seed * 30);
          const a = (0.06 + 0.4 * depth * depth) * tw * lift * (0.4 + 0.6 * e);
          const al = Math.min(1, a + crest * (0.35 + 0.65 * depth)), r = 0.8 + 0.9 * depth + 1.2 * crest;
          dot(cx + x0 * R * 0.9 * k, cy + y * R * 0.9 * k, r, al, crest > 0.45 && d < 0.85);
        }
      }
      flush();

      // core, as before: a white dot in a faint halo
      ctx!.fillStyle = `rgba(${WHITE},0.08)`;
      ctx!.beginPath(); ctx!.arc(cx, cy, 20, 0, Math.PI * 2); ctx!.fill();
      ctx!.fillStyle = PALETTE.white;
      ctx!.beginPath(); ctx!.arc(cx, cy, 11, 0, Math.PI * 2); ctx!.fill();
      // the orange dot, carried round by the scroll (it starts at the top, like the old figure)
      const oa = rot - Math.PI / 2, ox = cx + Math.cos(oa) * R, oy = cy + Math.sin(oa) * R;
      ctx!.fillStyle = `rgba(${ORANGE},0.25)`;
      ctx!.beginPath(); ctx!.arc(ox, oy, 11, 0, Math.PI * 2); ctx!.fill();
      ctx!.fillStyle = PALETTE.signal;
      ctx!.beginPath(); ctx!.arc(ox, oy, 7, 0, Math.PI * 2); ctx!.fill();
    });
    flush();
  }

  let raf = 0, visible = false;
  const loop = () => { if (!visible || document.hidden) { raf = 0; return; } draw(); raf = requestAnimationFrame(loop); };
  const kick = () => { if (!reduce && !raf && visible && !document.hidden) raf = requestAnimationFrame(loop); };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); });
  io.observe(box);
  const onVis = () => kick();
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(resize);
  ro.observe(box);
  resize();

  return {
    destroy() {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
      canvas.remove();
    },
  };
}

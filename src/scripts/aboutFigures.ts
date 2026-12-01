import { gsap } from 'gsap';

/**
 * About section figures, drawn in points (the same particle language as the hero waves):
 *  - Build: a globe of dots that gathers out of a scattered cloud as the section scrolls in.
 *  - Automate: a ring with bright packets running round it, and an inner ring turning the other
 *    way, like gears: work that runs on its own.
 *  - Market: ripples of dots broadcasting outward from the core.
 * Each keeps the white core and the orange dot that travels round it with the scroll, and the
 * connectors are dotted streams with light flowing along them toward the next figure.
 *
 * The scroll behaviour is unchanged and still lives in About.astro: it scrubs each `[data-spin]`
 * rotation and each connector path's stroke-dashoffset. This only reads those values and draws.
 */

type Fig = { x: number; y: number; r: number };
const WHITE = '255,255,255', ORANGE = '255,74,28';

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

  // Build's globe: points on a sphere (Fibonacci spiral), each with a scattered starting place.
  const N = 340;
  const sphere = Array.from({ length: N }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / N, rr = Math.sqrt(1 - y * y), th = i * 2.39996;
    const a = Math.random() * Math.PI * 2, d = 1.4 + Math.random() * 1.4;
    return { x: Math.cos(th) * rr, y, z: Math.sin(th) * rr, sx: Math.cos(a) * d, sy: Math.sin(a) * d * 0.7, seed: Math.random() };
  });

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
  const glow = figs.map(() => 0);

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
      const lift = 1 + 0.35 * glow[i];
      const rot = (spinDeg(i) * Math.PI) / 180;

      if (i % 3 === 0) {
        // Build: the globe gathers as the scroll turns it, then keeps turning slowly
        const built = reduce ? 1 : Math.min(1, Math.max(0, (spinDeg(i) - 20) / 140));
        const e = built * built * (3 - 2 * built);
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
        // Automate: packets running round the outer ring, an inner ring turning the other way
        const n = 96;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          let hot = 0;
          for (let h = 0; h < 3; h++) {
            const head = time * 0.9 + rot * 0.5 + (h * Math.PI * 2) / 3;
            let d = (a - head) % (Math.PI * 2); if (d < 0) d += Math.PI * 2;
            if (d > Math.PI * 2 - 0.5) hot = Math.max(hot, 1 - (Math.PI * 2 - d) / 0.5); // trail behind the head
          }
          dot(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 1.1 + 1.3 * hot, (0.22 + 0.78 * hot) * lift);
        }
        const m = 36, ri = R * 0.56;
        for (let k = 0; k < m; k++) {
          const a = (k / m) * Math.PI * 2 - time * 0.5 - rot * 0.3;
          const tooth = k % 3 === 0;
          dot(cx + Math.cos(a) * ri, cy + Math.sin(a) * ri, tooth ? 2 : 1, (tooth ? 0.75 : 0.3) * lift);
        }
      } else {
        // Market: ripples broadcasting outward, inside a faint boundary
        const nb = 72;
        for (let k = 0; k < nb; k++) { const a = (k / nb) * Math.PI * 2 + rot * 0.2; dot(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 1, 0.2 * lift); }
        for (let w = 0; w < 4; w++) {
          const ph = (((time * 0.32 + w / 4) % 1) + 1) % 1;
          const rr = R * (0.18 + 0.82 * ph);
          const n = Math.max(14, Math.round((Math.PI * 2 * rr) / 9));
          const a0 = w * 0.7 + rot * 0.15;
          const al = Math.pow(1 - ph, 1.4) * 0.95 * Math.min(1, ph * 6) * lift;
          for (let k = 0; k < n; k++) { const a = a0 + (k / n) * Math.PI * 2; dot(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.3, al); }
        }
      }
      flush();

      // core, as before: a white dot in a faint halo
      ctx!.fillStyle = 'rgba(255,255,255,0.08)';
      ctx!.beginPath(); ctx!.arc(cx, cy, 20, 0, Math.PI * 2); ctx!.fill();
      ctx!.fillStyle = '#ffffff';
      ctx!.beginPath(); ctx!.arc(cx, cy, 11, 0, Math.PI * 2); ctx!.fill();
      // the orange dot, carried round by the scroll (it starts at the top, like the old figure)
      const oa = rot - Math.PI / 2, ox = cx + Math.cos(oa) * R, oy = cy + Math.sin(oa) * R;
      ctx!.fillStyle = 'rgba(255,74,28,0.25)';
      ctx!.beginPath(); ctx!.arc(ox, oy, 11, 0, Math.PI * 2); ctx!.fill();
      ctx!.fillStyle = '#ff4a1c';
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

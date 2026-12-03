/**
 * "How we work" diagram: a ribbon of dots running through one marker per step, in the same
 * particle language as the hero waves but drawn in ink, grey and signal orange for a white
 * section. Where the current step is, the ribbon twists into an orange knot; before it (done)
 * the ribbon is calm and dark, after it (still to come) it is looser and grey. Each step has its
 * own set of circles around the knot (see COMPS); changing step carries the knot to the next
 * marker while its circles reshape into the next set. Canvas 2D: a few thousand dots, paused
 * off screen.
 */

import { PALETTE, rgbArr } from '../styles/palette';

const INK = rgbArr(PALETTE.charcoal), GREY = rgbArr(PALETTE.steel), ORANGE = rgbArr(PALETTE.signal);
const RING_GREY = PALETTE.ring;

// Same curve the old diagram used for its moves (cubic-bezier(0.65, 0, 0.35, 1)), close enough.
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t: number) => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

/*
 * The circles around the current step. Every step has its own arrangement of the same seven
 * pieces, and they morph from one arrangement to the next as the knot travels.
 * Slots: 0 core dot, 1 ring, 2 dotted ring, 3 wide faint ring, 4 disc, 5 small dot (orbits
 * when it has an orbit radius), 6 small ring. Each: [x offset, radius, opacity, colour, orbit].
 * Sizes are in px at the desktop height (294px) and scale with it.
 */
type Slot = [number, number, number, number[], number];
const O = [255, 74, 28], K = [17, 19, 24], K2 = [43, 47, 56], G = [211, 212, 216], GL = [185, 188, 196];
const COMPS: Slot[][] = [
  // 1 Discovery & Planning: scanning outward
  [[0, 6, 1, O, 0], [0, 20, 1, O, 0], [0, 44, 1, O, 0], [0, 72, 0.9, GL, 0], [0, 0, 0, G, 0], [0, 4, 1, O, 44], [0, 0, 0, O, 0]],
  // 2 Design & Prototyping: two overlapping rings, ideas meeting
  [[0, 6, 1, O, 0], [-22, 38, 1, K2, 0], [22, 44, 1, O, 0], [0, 60, 0, GL, 0], [0, 0, 0, G, 0], [22, 3.5, 1, K, 44], [0, 0, 0, O, 0]],
  // 3 Build & Automate: a solid core inside structured rings
  [[0, 5, 1, O, 0], [0, 36, 1, O, 0], [0, 58, 1, GL, 0], [0, 80, 0, GL, 0], [0, 22, 1, K, 0], [0, 4.5, 1, O, 58], [0, 0, 0, O, 0]],
  // 4 Launch & Market: rings thrown forward
  [[0, 8, 1, K, 0], [26, 46, 1, O, 0], [0, 26, 1, O, 0], [52, 70, 0.5, GL, 0], [0, 0, 0, G, 0], [88, 6, 1, O, 0], [88, 12, 1, O, 0]],
  // 5 Scale & Support: one wide ring holding what was built (trailing back, it is the last step)
  [[0, 6, 1, O, 0], [0, 80, 1, O, 0], [0, 52, 0.7, GL, 0], [0, 92, 0.35, GL, 0], [-34, 30, 1, G, 0], [-104, 5, 1, K, 0], [-110, 11, 1, O, 0]],
];
const lerpComp = (a: Slot[], b: Slot[], t: number): Slot[] =>
  a.map((sa, i) => { const sb = b[i]; return [sa[0] + (sb[0] - sa[0]) * t, sa[1] + (sb[1] - sa[1]) * t, sa[2] + (sb[2] - sa[2]) * t, mix(sa[3], sb[3], t), sa[4] + (sb[4] - sa[4]) * t] as Slot; });

export function mountStepsWave(host: HTMLElement, steps: number) {
  const canvas = document.createElement('canvas');
  canvas.className = 'st-canvas';
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const font = getComputedStyle(host).fontFamily || 'sans-serif';
  const coarse = matchMedia('(hover: none), (pointer: coarse)').matches;
  let W = 0, H = 0, dpr = 1;
  const resize = () => {
    const r = host.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    draw();
  };

  // Markers sit inside the page gutter; the ribbon runs edge to edge.
  // Size of the step circles: ~35% larger than the 294px design on desktop, a little less on
  // phones where the markers sit close together.
  const circleScale = () => (W < 700 ? 1.1 : 1.35) * (H / 294);
  // Markers sit far enough in that the first and last steps' circles stay on screen.
  // (On phones the markers need the width more, so only the main rings are kept clear there.)
  const nodeX = (k: number) => { const m = Math.max(50, W * 0.08, (W < 700 ? 84 : 96) * circleScale()); return m + (k * (W - 2 * m)) / Math.max(1, steps - 1); };

  // Knot position (in steps, fractional while travelling).
  let from = 0, to = 0, moveStart = 0;
  const MOVE = 1100;
  let compFrom = COMPS[0], compTo = COMPS[0];
  let revealAt = -1; // time the first reveal started
  let t0 = performance.now();

  // Pointer: the dots near it part a little, then settle.
  let px = -1e4, py = -1e4, presence = 0, over = 0;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = canvas.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top;
    over = px >= 0 && px <= r.width && py >= -40 && py <= r.height + 40 ? 1 : 0;
  };
  if (!coarse) window.addEventListener('pointermove', onMove, { passive: true });

  function draw() {
    if (!W || !H) return;
    const now = performance.now();
    const time = (now - t0) / 1000;
    const k = Math.min(1, (now - moveStart) / MOVE);
    const pos = from + (to - from) * easeInOut(k);
    const xa = nodeX(0) + (nodeX(steps - 1) - nodeX(0)) * (pos / Math.max(1, steps - 1));
    const reveal = revealAt < 0 ? 0 : Math.min(1, (now - revealAt) / 1600);
    presence += (over - presence) * (over > presence ? 0.12 : 0.04);

    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, W, H);
    const mid = H * 0.5;
    const unit = Math.min(1, H / 294); // scale of the drawing (desktop height = 1)

    // faint baseline, as before
    ctx!.fillStyle = PALETTE.line;
    ctx!.fillRect(0, Math.round(mid), W * Math.min(1, reveal * 1.15), 1);

    // Ribbon: strands across its width; each strand is a dotted line.
    const small = W < 700;
    const strands = small ? 13 : 17;
    const gap = W < 700 ? 5 : 4;
    const span = W * 0.16; // how far the knot's twist reaches either side
    const wMax = 78 * unit;
    // Dots are grouped by colour (QF x QK steps of future/knot) and opacity (QA levels), and each
    // group is filled as one path: a few dozen fills a frame instead of one per dot.
    const QF = 6, QK = 6, QA = 8;
    const groups: (Path2D | undefined)[] = new Array(QF * QK * QA);
    for (let s = 0; s < strands; s++) {
      const v = (s / (strands - 1)) * 2 - 1;
      const edge = Math.pow(Math.abs(v), 6);
      // each strand's dots are offset a little, so neighbouring strands never line up in columns
      const off = ((s * 0.618) % 1) * gap;
      for (let x0 = 0; x0 <= W; x0 += gap) {
        const x = x0 + off + Math.sin(x0 * 0.37 + s * 11.0) * 0.8;
        if (x > W * reveal * 1.15) break;
        const d = (x - xa) / span;
        const future = smooth(-0.3, 1.2, d); // 0 behind the knot, 1 ahead of it
        // width: pinched at the knot, slim where the work is done, open where it is to come
        const pinch = 1 - Math.exp(-d * d * 1.6);
        const w = wMax * pinch * (0.32 + 0.68 * future);
        // the band turns over as it passes the knot, so its strands cross there
        const phi = d * 2.4 - time * 0.35;
        const sway = Math.sin(x * 0.006 - time * 0.5) * (6 + 16 * future) * unit;
        let y = mid + sway + v * w * Math.cos(phi);
        const depth = 0.55 + 0.45 * Math.sin(phi) * v; // strands toward the viewer read darker
        // pointer
        const dx = x - px, dy = y - py, r2 = dx * dx + dy * dy;
        if (presence > 0.01 && r2 < 90 * 90) {
          const f = (1 - Math.sqrt(r2) / 90) * presence;
          y += (dy >= 0 ? 1 : -1) * f * 7;
        }
        const knot = Math.exp(-d * d * 2.2);
        const a = (0.3 + 0.6 * edge + 0.4 * knot) * depth * (0.75 + 0.25 * Math.sin(x * 0.05 + s * 1.7 + time)) * (1 - 0.25 * future);
        const g = (Math.round(future * (QF - 1)) * QK + Math.round(knot * (QK - 1))) * QA + Math.min(QA - 1, Math.max(0, Math.round(a * (QA - 1))));
        const path = groups[g] ?? (groups[g] = new Path2D());
        const sz = (1.3 + 0.9 * edge + 0.6 * knot) * (small ? 0.9 : 1);
        // round dots on small screens, where they are few and seen up close; squares elsewhere
        if (small) { path.moveTo(x + sz / 2, y); path.arc(x, y, sz / 2, 0, Math.PI * 2); }
        else path.rect(x - sz / 2, y - sz / 2, sz, sz);
      }
    }
    for (let g = 0; g < groups.length; g++) {
      const path = groups[g];
      if (!path) continue;
      const ai = g % QA, ck = Math.floor(g / QA), fi = Math.floor(ck / QK), ki = ck % QK;
      const col = mix(mix(INK, GREY, fi / (QF - 1)), ORANGE, (ki / (QK - 1)) * 0.95);
      ctx!.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${(ai / (QA - 1)).toFixed(3)})`;
      ctx!.fill(path);
    }

    // Markers, popping in one after another on the first reveal.
    ctx!.textAlign = 'center';
    ctx!.textBaseline = 'alphabetic';
    for (let i = 0; i < steps; i++) {
      const x = nodeX(i);
      const pop = revealAt < 0 ? 0 : easeOutBack(Math.min(1, Math.max(0, (now - revealAt - 300 - i * 90) / 700)));
      if (pop <= 0) continue;
      const state = Math.abs(i - pos) < 0.5 ? 0 : i < pos ? -1 : 1; // 0 current, -1 done, 1 to come
      const near = Math.max(0, 1 - Math.abs(i - pos)); // 1 at the knot, fades as it leaves
      ctx!.save();
      ctx!.translate(x, mid);
      ctx!.scale(pop, pop);
      // the marker itself (the current step's gives way to its circles)
      ctx!.globalAlpha = 1 - near;
      ctx!.beginPath();
      if (state === 1) {
        ctx!.fillStyle = PALETTE.white; ctx!.strokeStyle = RING_GREY; ctx!.lineWidth = 1.5;
        ctx!.arc(0, 0, 7, 0, Math.PI * 2); ctx!.fill(); ctx!.stroke();
      } else {
        const r = 4 + 4 * near;
        ctx!.fillStyle = near > 0.5 ? PALETTE.signal : PALETTE.charcoal;
        ctx!.arc(0, 0, r, 0, Math.PI * 2); ctx!.fill();
      }
      ctx!.restore();
      ctx!.globalAlpha = 1;
      // step number under the ribbon
      ctx!.globalAlpha = pop > 1 ? 1 : pop;
      ctx!.fillStyle = state === 0 ? PALETTE.charcoal : PALETTE.grey;
      ctx!.font = `${state === 0 ? 500 : 400} ${W < 700 ? 13 : 14}px ${font}`;
      ctx!.fillText(String(i + 1).padStart(2, '0'), x, H - 6);
      ctx!.globalAlpha = 1;
    }

    // The current step's circles ride with the knot, reshaping into the next step's set: they
    // draw in a little mid-move, then open out into the new arrangement.
    const popC = revealAt < 0 ? 0 : easeOutBack(Math.min(1, Math.max(0, (now - revealAt - 300) / 800)));
    if (popC > 0) {
      const e = easeInOut(k);
      const comp = lerpComp(compFrom, compTo, e);
      const squeeze = (1 - 0.22 * Math.sin(Math.PI * e)) * popC;
      const breathe = 1 + 0.035 * Math.sin(time * 2.2);
      const rgba = (c: number[], a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
      ctx!.save();
      ctx!.translate(xa, mid);
      const cs = circleScale();
      ctx!.scale(cs * squeeze, cs * squeeze);
      const circle = (i: number, fill: boolean, dotted = false, cx?: number, cy?: number) => {
        const [dx, r, a, c] = comp[i];
        if (a < 0.01 || r < 0.5) return;
        ctx!.beginPath();
        ctx!.arc(cx ?? dx, cy ?? 0, r * (i === 1 || i === 2 ? breathe : 1), 0, Math.PI * 2);
        if (fill) { ctx!.fillStyle = rgba(c, a); ctx!.fill(); return; }
        ctx!.strokeStyle = rgba(c, a);
        ctx!.lineWidth = (dotted ? 2 : 1.5) / cs;
        if (dotted) { ctx!.setLineDash([1.5 / cs, 5 / cs]); ctx!.lineDashOffset = -time * 6 / cs; }
        ctx!.stroke();
        ctx!.setLineDash([]);
      };
      circle(4, true);          // disc, behind
      circle(3, false);         // wide faint ring
      circle(1, false);         // ring
      circle(2, false, true);   // dotted ring, slowly turning
      circle(6, false);         // small ring
      circle(0, true);          // core
      const [sx, , , , orbit] = comp[5];
      const ang = time * 0.9;
      circle(5, true, false, sx + Math.cos(ang) * orbit, Math.sin(ang) * orbit); // small dot, orbiting
      ctx!.restore();
    }
  }

  let raf = 0, visible = false;
  const loop = () => { if (!visible || document.hidden) { raf = 0; return; } draw(); raf = requestAnimationFrame(loop); };
  const kick = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); });
  io.observe(host);
  const onVis = () => kick();
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  return {
    /** First appearance: the ribbon draws in from the left and the markers pop in. */
    reveal() { if (revealAt < 0) { revealAt = performance.now(); t0 = revealAt; kick(); } },
    /** Carry the knot to step `i`. */
    setStep(i: number) {
      const now = performance.now();
      const k = Math.min(1, (now - moveStart) / MOVE);
      const e = easeInOut(k);
      from = from + (to - from) * e; // start from wherever the knot (and its circles) are now
      compFrom = lerpComp(compFrom, compTo, e);
      compTo = COMPS[Math.min(COMPS.length - 1, Math.max(0, i))];
      to = i; moveStart = now; kick();
    },
    destroy() {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
      canvas.remove();
    },
  };
}

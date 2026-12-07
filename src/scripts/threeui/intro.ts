/**
 * Landing intros for the constellation field: on arrival the drifting nodes fly in and form
 * one shape, hold it for a moment, then let go with a soft burst and ease back into the
 * field's own drift. Afterwards (or at once, if the pointer arrives first) the same shape, at
 * the same size, forms around the pointer and follows it, including while the page scrolls
 * under a still pointer or a finger; when the pointer leaves it lets go into the drift. Runs inside the
 * field's frame; hooked into its render loop by
 * constellationField.ts (the authored source itself is left as it is).
 */
export const INTROS = ['mark', 'eye', 'head', 'globe', 'bang'] as const;
export type IntroShape = (typeof INTROS)[number];

/** Where the shape forms, as fractions of the frame's height: its centre, and its radius. */
export type IntroFocus = { cy: number; r: number };

/**
 * The script that drives the intro. `LINK` is the field's own link distance (a page global).
 * Without a focus the shape forms in the middle of the frame.
 */
export function introScript(shape: IntroShape, focus?: IntroFocus) {
  return `<script data-site-intro>
(function () {
  var SHAPE = ${JSON.stringify(shape)}, FOCUS = ${JSON.stringify(focus ?? null)};
  function hash(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  // n points spread evenly along a polyline
  function along(pts, n, closed) {
    var segs = [], total = 0, P = closed ? pts.concat([pts[0]]) : pts;
    for (var i = 1; i < P.length; i++) { var l = Math.hypot(P[i][0] - P[i-1][0], P[i][1] - P[i-1][1]); segs.push(l); total += l; }
    var out = [];
    for (var k = 0; k < n; k++) {
      var d = ((k + 0.5) / n) * total, j = 0;
      while (j < segs.length - 1 && d > segs[j]) { d -= segs[j]; j++; }
      var f = segs[j] ? d / segs[j] : 0;
      out.push([P[j][0] + (P[j+1][0] - P[j][0]) * f, P[j][1] + (P[j+1][1] - P[j][1]) * f]);
    }
    return out;
  }
  function arc(r, a0, a1, n) {
    var out = [];
    for (var k = 0; k < n; k++) { var a = (a0 + (a1 - a0) * (n === 1 ? 0.5 : k / (n - 1))) * Math.PI / 180; out.push([Math.cos(a) * r, Math.sin(a) * r]); }
    return out;
  }
  function disk(cx, cy, r, n, seed) {
    var out = [];
    for (var k = 0; k < n; k++) { var a = k * 2.39996, rr = r * Math.sqrt((k + 0.5) / n); out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    return out;
  }
  // the shape in unit space (radius about 1, y down); t lets a shape move while it holds
  function shape(n, t) {
    if (SHAPE === 'mark') {
      // the O of the OVM mark: three arcs, the signal dot in the gap at the upper right
      var dotN = Math.max(5, Math.round(n * 0.14)), arcN = n - dotN, pts = [];
      var arcs = [[-14, 57], [93, 177], [213, 284]]; // the gap at the upper right is opened for the dot
      var perRow = Math.floor(arcN / 2), rows = [[0.86, perRow], [1.14, arcN - perRow]];
      rows.forEach(function (row, ri) {
        var per = [0, 0, 0]; for (var k = 0; k < row[1]; k++) per[k % 3]++;
        arcs.forEach(function (a, ai) { var off = ri ? 6 : 0; pts = pts.concat(arc(row[0], a[0] + off, a[1] - (ri ? 0 : 6), per[ai])); });
      });
      var da = -45 * Math.PI / 180;
      return pts.concat(disk(Math.cos(da), Math.sin(da), 0.2, dotN));
    }
    if (SHAPE === 'eye') {
      var lid = Math.round(n * 0.5), iris = Math.round(n * 0.32), pupil = n - lid - iris;
      var up = [], lo = [];
      for (var i = 0; i < 40; i++) { var x = -1.3 + 2.6 * i / 39, y = 0.62 * (1 - Math.pow(x / 1.3, 2)); up.push([x, -y]); lo.push([x, y]); }
      var lids = along(up.concat(lo.reverse()), lid, true);
      var breathe = 1 + 0.05 * Math.sin(t * 2.2);
      return lids.concat(arc(0.46 * breathe, 0, 360 - 360 / iris, iris)).concat(disk(0, 0, 0.15 * breathe, pupil));
    }
    if (SHAPE === 'head') {
      var outline = [[-0.55,1.15],[-0.55,0.65],[-0.75,0.35],[-0.88,-0.05],[-0.82,-0.5],[-0.55,-0.85],[-0.1,-1.02],[0.35,-0.92],[0.62,-0.62],[0.7,-0.35],[0.66,-0.24],[0.8,-0.04],[0.9,0.08],[0.72,0.16],[0.77,0.27],[0.7,0.35],[0.75,0.44],[0.62,0.6],[0.42,0.7],[0.28,0.8],[0.28,1.15]];
      var outN = Math.round(n * 0.72), inN = n - outN;
      var mind = [];
      for (var k = 0; k < inN; k++) { var a = hash(k + 3) * Math.PI * 2, r = 0.5 * Math.sqrt(hash(k + 40)); mind.push([-0.08 + Math.cos(a) * r * 1.1, -0.32 + Math.sin(a) * r * 0.9]); }
      return along(outline, outN, false).map(function (p) { return [p[0], p[1] - 0.06]; }).concat(mind);
    }
    if (SHAPE === 'globe') {
      // a sphere of points turning on a tilted axis, as the Earth does in Grow
      // its outline is a ring of nodes, so it reads as a sphere, not a disc
      var rimN = Math.round(n * 0.3), inner = n - rimN, out = arc(1.05, 0, 360 - 360 / rimN, rimN), spin = t * 0.7, tilt = 0.38;
      for (var k = 0; k < inner; k++) {
        var yy = 1 - 2 * (k + 0.5) / inner, rr = Math.sqrt(1 - yy * yy), th = k * 2.39996 + spin;
        var X = Math.cos(th) * rr, Z = Math.sin(th) * rr;
        out.push([X * 1.05, (yy * Math.cos(tilt) - Z * Math.sin(tilt)) * 1.05]);
      }
      return out;
    }
    // bang: everything gathers into one bright knot, turning slowly, before it bursts
    var knot = [];
    for (var k = 0; k < n; k++) { var a = k * 2.39996 + t * 1.6, r = 0.24 * Math.sqrt((k + 0.5) / n); knot.push([Math.cos(a) * r, Math.sin(a) * r]); }
    return knot;
  }
  // link distance for the shape: about two neighbours' reach, so its outline draws cleanly
  function linkFor(pts) {
    var d = pts.map(function (p, i) { var m = 1e9; pts.forEach(function (q, j) { if (i !== j) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1])); }); return m; }).sort(function (a, b) { return a - b; });
    return d[Math.floor(d.length / 2)] * (SHAPE === 'bang' ? 2.6 : SHAPE === 'globe' ? 2.6 : 2.3);
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function now() { return performance.now() / 1000; }

  // ---- the pointer: the shape forms around it and follows it ----
  // Kept in the page's viewport coordinates, so it stays put while the page scrolls under it.
  // The page posts where the frame is (it may be scaled) and the pointer when it is over the
  // rest of the section; on its own (the lab) the frame is the whole area.
  var frame = { left: 0, top: 0, sx: 1, sy: 1 }, area = null, view = null;
  var P = null, touch = false, touchUntil = 0;
  function fromFrame(x, y) { return [frame.left + x * frame.sx, frame.top + y * frame.sy]; }
  function setPointer(e) {
    P = fromFrame(e.clientX, e.clientY); touch = e.pointerType !== 'mouse';
    if (touch) touchUntil = now() + 1.6;
  }
  document.addEventListener('pointermove', setPointer);
  document.addEventListener('pointerdown', setPointer);
  document.addEventListener('pointercancel', function () { if (touch) touchUntil = now() + 1.6; });
  document.documentElement.addEventListener('mouseleave', function () { if (!touch) P = null; });
  window.addEventListener('message', function (e) {
    var d = e.data; if (!d || d.type !== 'site-follow') return;
    frame = d.frame; area = d.area; view = d.view;
    if ('pointer' in d) {
      if (d.pointer) { P = [d.pointer.x, d.pointer.y]; touch = d.pointer.touch; if (touch) touchUntil = now() + 1.6; }
      else P = null;
    }
    // a finger that scrolled the page keeps the shape while the page moves
    if (d.scrolled && touch && P) touchUntil = Math.max(touchUntil, now() + 1.2);
  });
  function engaged() {
    if (!P) return false;
    if (area && (P[0] < area.l || P[0] > area.r || P[1] < area.t || P[1] > area.b)) return false;
    return touch ? now() < touchUntil : true;
  }

  // ---- forming and letting go ----
  var ASSEMBLE = 1.33, HOLD = SHAPE === 'globe' ? 3.2 : 2.6, RELEASE = 3.2; // gathers 30% quicker than at first
  var FOLLOW_IN = 0.55; // how fast the shape gathers round the pointer
  var BURST = SHAPE === 'bang' ? 7.5 : 2.4;
  var init = false, t0 = 0, last = 0, baseLink = 0, unit = 1;
  var mode = 'intro', f = 0, linkMix = 0, relT = 0, relFrom = 0, cx = 0, cy = 0, R = 0, R0 = 0;
  // letting go: each node heads for its own place across the frame, so the shape spreads back
  // into the field as it was (the big bang bursts out from its centre instead)
  var releases = 0;
  function release(nodes, strength, w, h, scatter) {
    mode = 'release'; relT = now(); relFrom = linkMix; releases++;
    if (scatter && typeof pointer !== 'undefined') { pointer.x = -1000; pointer.y = -1000; }
    if (strength < 0.3) return;
    nodes.forEach(function (nd, i) {
      if (scatter) {
        // velocity that, decaying by 0.965 a frame, carries the node about to its target
        var gx = (0.04 + 0.92 * hash(i * 7 + releases * 131)) * w, gy = (0.04 + 0.92 * hash(i * 13 + releases * 71 + 5)) * h;
        nd.vx = nd.__vx + (gx - nd.x) * 0.035 * strength; nd.vy = nd.__vy + (gy - nd.y) * 0.035 * strength;
        return;
      }
      var dx = nd.x - cx, dy = nd.y - cy, l = Math.hypot(dx, dy) || 1, s = BURST * strength * (0.45 + hash(i) * 0.9);
      nd.vx = nd.__vx + (dx / l) * s; nd.vy = nd.__vy + (dy / l) * s;
    });
  }
  window.__FORM = function (nodes, w, h) {
    if (!nodes.length) return;
    var t = now();
    if (!init) {
      // a short frame (a footer panel on a phone) gets a shorter reach, or every node links up
      init = true; t0 = last = t; baseLink = LINK = LINK * clamp(h / 400, 0.5, 1);
      unit = linkFor(shape(nodes.length, 0));
      cx = w / 2; cy = FOCUS ? FOCUS.cy * h : h / 2;
      R = R0 = FOCUS ? Math.min(w * 0.3, FOCUS.r * h) : Math.min(w, h) * (SHAPE === 'globe' ? 0.32 : 0.3);
    }
    // each node's own drift, to return to after a release (the field rebuilds its nodes on resize)
    nodes.forEach(function (nd) { if (nd.__vx === undefined) { nd.__vx = nd.vx; nd.__vy = nd.vy; } });
    var dt = Math.min(0.05, t - last); last = t;
    // the part of the frame on screen
    var vt = 0, vb = h;
    if (view) { vt = clamp((view.t - frame.top) / frame.sy, 0, h); vb = clamp((view.b - frame.top) / frame.sy, 0, h); }
    var on = engaged() && vb - vt > 140;
    // when the page forwards the pointer (the frame itself takes none), hand it to the field's
    // own pointer pull as well
    if (view && typeof pointer !== 'undefined') {
      if (P && !touch && on) { pointer.x = (P[0] - frame.left) / frame.sx; pointer.y = (P[1] - frame.top) / frame.sy; }
      else { pointer.x = -1000; pointer.y = -1000; }
    }
    var it = t - t0;

    if (on && mode !== 'cursor') {
      if (mode !== 'intro') f = 0; // nodes fly in from wherever they drift
      mode = 'cursor';
    } else if (!on && mode === 'cursor') {
      release(nodes, f, w, h, true);
    } else if (mode === 'intro' && it >= ASSEMBLE + HOLD) {
      release(nodes, 1, w, h, SHAPE !== 'bang');
    }

    var tx = cx, ty = cy, tR = R;
    if (mode === 'intro') {
      f = smooth(0, ASSEMBLE, it);
      linkMix = smooth(0.15, ASSEMBLE, it);
    } else if (mode === 'cursor') {
      // the intro's mark at the intro's size, smaller only if less of the frame is on screen,
      // kept whole inside the part that is
      tR = Math.min(R0, Math.max(56, (vb - vt) * 0.4));
      var m = tR * 1.35, lx = (P[0] - frame.left) / frame.sx, ly = (P[1] - frame.top) / frame.sy;
      tx = clamp(lx, Math.min(m, w / 2), Math.max(w - m, w / 2));
      ty = vb - vt > 2 * m ? clamp(ly, vt + m, vb - m) : (vt + vb) / 2;
      if (f === 0) { cx = tx; cy = ty; R = tR; }
      f = Math.min(1, f + dt / FOLLOW_IN);
      linkMix = Math.max(linkMix, smooth(0, 1, f));
    }

    if (mode === 'intro' || mode === 'cursor') {
      cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16; R += (tR - R) * 0.08;
      var pts = shape(nodes.length, it), k = 0.03 + 0.17 * f;
      nodes.forEach(function (nd, i) {
        var p = pts[i % pts.length];
        nd.vx = 0; nd.vy = 0;
        nd.x += (cx + p[0] * R - nd.x) * k; nd.y += (cy + p[1] * R - nd.y) * k;
      });
      LINK = baseLink + (unit * R - baseLink) * linkMix;
      return;
    }
    if (mode === 'release') {
      var r = t - relT;
      nodes.forEach(function (nd) {
        nd.vx = nd.__vx + (nd.vx - nd.__vx) * 0.965;
        nd.vy = nd.__vy + (nd.vy - nd.__vy) * 0.965;
      });
      linkMix = relFrom * (1 - smooth(0, RELEASE, r));
      LINK = baseLink + (unit * R - baseLink) * linkMix;
      if (r > RELEASE) {
        mode = 'free'; f = 0; linkMix = 0; LINK = baseLink;
        nodes.forEach(function (nd) { nd.vx = nd.__vx; nd.vy = nd.__vy; });
      }
    }
  };
})();
</script>`;
}

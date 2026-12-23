/**
 * Footer "Let's Talk": the words as solid letters standing in a charcoal room. Their bodies are the
 * room's own charcoal and only their faces are white, so the words read as they did flat and the
 * depth is all light and shadow. One ball, the signal orange dot of the mark, is the only colour. The ball drops in, hops along
 * the letters (each gives a little under it) and lands in the gap between the two words, the way
 * the signal lands in the gap of the O. It then follows the pointer from letter to letter.
 *
 * The camera is a shift lens: the plane of the letters' fronts maps 1:1 to the page, so every front
 * sits exactly where the live text was, at any size, while the tops and sides recede and swing a
 * little with the pointer. Lengths are in em of the footer's type; y = 0 is the baseline.
 *
 * Light by design: letter outlines are 2 KB (talkGlyphs.ts), nothing is downloaded, and a frame is
 * drawn only while something is moving. With the ball at rest it costs nothing.
 */
import * as THREE from 'three';
import { PALETTE } from '../styles/palette';
import { GLYPHS } from './talkGlyphs';
import { outline, solid } from './solidType';

type Opts = {
  /** The live letters, in order, space included. They set each solid letter's place. */
  chars: HTMLElement[];
  /** How far below its place a letter is, in em: the live text's entrance drives the solid one. */
  drop: (i: number) => number;
  /** Where the pointer is read. */
  area: HTMLElement;
  reduce: boolean;
};

const ROOM = '#2b2f38';  // --blue-2: the site's charcoal, one step up so the light has room to work
const DEPTH = 0.26;      // letter thickness
const BASE = 0.0328;     // the baseline's height above the panel's bottom edge
const DIST = 3.6;        // camera distance
const EYE = 1.62;        // camera height above the baseline
const R = 0.104;         // ball
const BALL_Z = -0.115;  // it runs a little forward of the letters' middle
const G = 9.5;           // gravity, em/s2
const LAND = 0.95;       // how hard a landing pushes a letter

export function mountTalk(host: HTMLElement, { chars, drop, area, reduce }: Opts) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); // throws without WebGL
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = true;

  /* What the lacquer and the letters' sides pick up: the charcoal room with two soft boxes. */
  const bake = () => {
    const room = new THREE.Scene();
    room.background = new THREE.Color(ROOM);
    const box = (w: number, h: number, x: number, y: number, z: number, v: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(v, v, v), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    box(7, 3, -4, 8, 4, 9);
    box(2, 7, -9, 2, 3, 5);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const tex = pmrem.fromScene(room, 0.03).texture;
    pmrem.dispose();
    room.traverse((o: THREE.Object3D) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } });
    return tex;
  };
  const front = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, emissive: '#ffffff', emissiveIntensity: 0.7 });
  const side = new THREE.MeshStandardMaterial({ color: ROOM, roughness: 0.5, envMapIntensity: 0.3 });
  const lacquer = new THREE.MeshPhysicalMaterial({ color: PALETTE.signal, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.3, emissive: PALETTE.signal, emissiveIntensity: 0.3 });
  const wallMat = new THREE.MeshStandardMaterial({ color: ROOM, roughness: 1, vertexColors: true, dithering: true });
  const light = () => { side.envMap = lacquer.envMap = bake(); };
  light();

  const key = new THREE.DirectionalLight('#ffffff', 3);
  key.position.set(-2.5, 3.5, 4.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 1024);
  key.shadow.radius = 5;
  key.shadow.blurSamples = 14;
  key.shadow.bias = -0.0006;
  Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 2.2, bottom: -2.2, near: 0.5, far: 11 });
  scene.add(key, key.target, new THREE.HemisphereLight('#ffffff', '#9aa3b5', 1.1));

  /* The room: floor, a wide curve, wall; a shade darker away from the light. */
  {
    const prof: [number, number][] = [[0.02, 0], [-0.75, 0]];
    for (let i = 1; i <= 14; i++) { const a = (i / 14) * (Math.PI / 2); prof.push([-0.75 - Math.sin(a) * 0.6, 0.6 - Math.cos(a) * 0.6]); }
    for (let y = 0.8; y <= 6; y += 0.2) prof.push([-1.35, y]);
    const xs = 80, pos: number[] = [], col: number[] = [], idx: number[] = [];
    prof.forEach(([z, y], j) => {
      for (let i = 0; i <= xs; i++) {
        const x = (i / xs - 0.5) * 12;
        const d = Math.min(1, Math.hypot(x + 0.7, (y - 0.9) * 0.9) / 4.2);
        const v = 1 - 0.13 * d * d;
        pos.push(x, y, z); col.push(v, v, v);
        if (i < xs && j < prof.length - 1) { const a = j * (xs + 1) + i, b = a + xs + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const room = new THREE.Mesh(g, wallMat);
    room.receiveShadow = true;
    scene.add(room);
  }

  /* The letters. `top` is where a ball comes to rest on each. */
  type Letter = { i: number; mesh: THREE.Mesh; x: number; topX: number; topY: number; min: number; max: number; y: number; v: number };
  const cache = new Map<string, { g: THREE.BufferGeometry; topX: number; topY: number; min: number; max: number }>();
  const letter = (ch: string) => {
    let s = cache.get(ch);
    if (!s) {
      const sh = outline(GLYPHS[ch]);
      const g = solid(sh, DEPTH);
      const pts = sh.flatMap((q) => q.getPoints(9));
      const topY = Math.max(...pts.map((p) => p.y));
      const high = pts.filter((p) => p.y > topY - 0.012).map((p) => p.x);
      const all = pts.map((p) => p.x);
      s = { g, topY, topX: (Math.min(...high) + Math.max(...high)) / 2, min: Math.min(...all), max: Math.max(...all) };
      cache.set(ch, s);
    }
    return s;
  };
  const letters: Letter[] = [];
  chars.forEach((el, i) => {
    const ch = (el.textContent || '').trim();
    if (!GLYPHS[ch]) return;
    const { g, ...m } = letter(ch);
    const mesh = new THREE.Mesh(g, [front, side]);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    letters.push({ i, mesh, x: 0, y: 0, v: 0, ...m });
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), lacquer);
  ball.castShadow = ball.receiveShadow = true;
  ball.visible = false;
  scene.add(ball);

  /* Stops along the words: every letter, and the gap in its place between them. */
  type Stop = { x: number; y: () => number; letter?: Letter };
  let stops: Stop[] = [], home = 0;
  let W = 0, H = 0, w = 1, h = 1;
  const layout = () => {
    W = host.clientWidth; H = host.clientHeight;
    const em = parseFloat(getComputedStyle(chars[0]).fontSize);
    if (!W || !H || !em) return;
    w = W / em; h = H / em;
    renderer.setSize(W, H, false);
    for (const l of letters) { l.x = chars[l.i].offsetLeft / em - w / 2; l.mesh.position.x = l.x; }
    const gapAfter = letters.findIndex((l, n) => letters[n + 1] && letters[n + 1].i - l.i > 1);
    stops = letters.map((l) => ({ x: l.x + l.topX, y: () => l.topY + l.y, letter: l }));
    const a = letters[gapAfter], b = letters[gapAfter + 1];
    home = gapAfter + 1;
    stops.splice(home, 0, { x: (a.x + a.max + b.x + b.min) / 2 + 0.012, y: () => 0 });
    if (!hop && at >= 0) rest();
  };

  /* The ball: one ballistic hop at a time. */
  type Hop = { x0: number; y0: number; x1: number; to: number; t: number; up: number; dur: number; v: number; skew: number };
  let hop: Hop | null = null, at = -1, goal = -1, small = 0;
  const pos = new THREE.Vector2();
  const rest = () => { pos.set(stops[at].x, stops[at].y() + R); };
  const jump = (to: number, lift = 0.24) => {
    const y0 = pos.y, y1 = stops[to].y() + R;
    const peak = Math.max(y0, y1) + lift;
    const v = Math.sqrt(2 * G * (peak - y0)), up = v / G, down = Math.sqrt((2 * (peak - y1)) / G);
    // in and out of the gap it moves sideways only above the letters, so it never cuts a corner
    const skew = to === home && at !== home ? 0.55 : at === home && to !== home ? 1.9 : 1;
    hop = { x0: pos.x, y0, x1: stops[to].x, to, t: 0, up, dur: up + down, v, skew };
  };
  const land = (to: number, speed: number) => {
    at = to; hop = null;
    const l = stops[to].letter;
    if (l) l.v -= LAND * Math.min(1, speed / 2.4);
    rest();
    if (goal !== at) {
      // one letter at a time, two when it has far to go
      const gap = goal - at, step = Math.sign(gap) * (Math.abs(gap) > 3 ? 2 : 1);
      small = 0;
      jump(at + step);
    } else if (at === home && small < 2) jump(home, [0.07, 0.018][small++]);
  };

  const want = { x: 0, over: false }, eye = { x: 0 };
  const place = () => {
    camera.position.set(eye.x, EYE, DIST);
    const n = 0.5, k = n / DIST;
    camera.projectionMatrix.makePerspective((-w / 2 - eye.x) * k, (w / 2 - eye.x) * k, (h - BASE - EYE) * k, (-BASE - EYE) * k, n, 14);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };
  const draw = () => {
    place();
    for (const l of letters) l.mesh.position.y = l.y - drop(l.i);
    ball.position.set(pos.x, pos.y, BALL_Z);
    renderer.render(scene, camera);
  };

  let raf = 0, last = 0, live = false, started = false, clock = 0;
  const step = (dt: number) => {
    clock += dt;
    let busy = false;
    for (const l of letters) {
      l.v += (-420 * l.y - 17 * l.v) * dt; l.y += l.v * dt;
      if (Math.abs(l.y) > 1e-4 || Math.abs(l.v) > 1e-3) busy = true; else l.y = l.v = 0;
      if (drop(l.i) > 1e-4) busy = true;
    }
    if (at < 0 && !hop) {
      busy = true;
      if (clock > 1.05) { // the letters are up: drop in from the top left
        ball.visible = true; goal = home;
        pos.set(stops[0].x - 0.75, h + R * 2);
        hop = { x0: pos.x, y0: pos.y, x1: stops[0].x, to: 0, t: 0, up: 0, v: 0, dur: Math.sqrt((2 * (pos.y - stops[0].y() - R)) / G), skew: 1 };
      }
    }
    if (hop) {
      busy = true;
      hop.t += dt;
      const u = Math.min(1, hop.t / hop.dur);
      pos.set(hop.x0 + (hop.x1 - hop.x0) * Math.pow(u, hop.skew), hop.y0 + hop.v * hop.t - (G / 2) * hop.t * hop.t);
      if (u >= 1) land(hop.to, G * (hop.dur - hop.up));
    } else if (at >= 0) {
      if (goal !== at) { small = 0; jump(at + Math.sign(goal - at)); busy = true; } else rest();
    }
    const dx = want.x * 0.62 - eye.x;
    if (Math.abs(dx) > 5e-4) { eye.x += dx * (1 - Math.exp(-dt * 5)); busy = true; }
    return busy;
  };
  const frame = (now: number) => {
    const dt = Math.min(0.04, last ? (now - last) / 1000 : 0.016);
    last = now;
    // two half steps keep the springs steady at low frame rates
    const a = step(dt / 2), b = step(dt / 2);
    draw();
    if (a || b) raf = requestAnimationFrame(frame); else raf = last = 0;
  };
  const wake = () => { if (started && live && !reduce && !raf) { last = 0; raf = requestAnimationFrame(frame); } };

  if (!reduce) {
    area.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !stops.length) return;
      const box = host.getBoundingClientRect();
      want.x = ((e.clientX - box.left) / box.width) * 2 - 1;
      if (at >= 0) {
        const x = (want.x * w) / 2;
        let best = home, d = Infinity;
        stops.forEach((s, n) => { const q = Math.abs(s.x - x); if (q < d) { d = q; best = n; } });
        goal = best;
      }
      wake();
    }, { passive: true });
    area.addEventListener('pointerleave', () => { want.x = 0; if (at >= 0) goal = home; wake(); });
  }
  renderer.domElement.addEventListener('webglcontextrestored', () => { light(); if (started) draw(); });

  return {
    /** Lay out, put the canvas on the page and begin (or draw the settled scene once). */
    start() {
      if (started) return;
      started = true;
      layout();
      if (reduce) { at = goal = home; ball.visible = true; rest(); }
      draw();
      host.appendChild(renderer.domElement);
      // the letters as well as the panel: during a resize the type can settle after the panel does
      const sized = new ResizeObserver(() => { layout(); draw(); });
      [host, ...chars].forEach((el) => sized.observe(el));
      wake();
    },
    /** Run only while it can be seen. */
    live(on: boolean) {
      live = on;
      if (on) wake(); else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    },
  };
}

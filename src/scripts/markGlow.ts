/**
 * Hero: the O of the OVM mark in points of light, in the hand of the Earth further down the page
 * (growth.ts): neat rows of dots on black, a fine bright edge, glowing nodes joined by dotted arcs,
 * orange where it starts (the ball) turning to white with distance.
 *
 * On landing the light runs out from the ball round the three arcs (Build, Automate, Market). After
 * that the mark holds its place, as the logo does: the dots roll slowly round each arc, the way the
 * Earth turns, and pulses run along the links. It leans toward the pointer, points flare under it,
 * and the arcs ease apart as the page scrolls on.
 *
 * Lengths are radii of the O. Drawing runs only while live; prefers-reduced-motion gets one still frame.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PALETTE } from '../styles/palette';
import { heroFit } from './mark3d';

const DEG = Math.PI / 180;
/* The logo's O, as in mark3d.ts: arcs in degrees clockwise from +x, the ball at -45. */
const ARCS = [[-11, 61.6], [98.7, 171.3], [208.4, 281]] as const;
const TUBE = 0.235, BALL = 0.285, REACH = 1.36, DIST = 9, FOV = 28;
const GAP = 0.04; // between dots

const COMMON = /* glsl */ `
  uniform float uTime, uReach, uPx, uGain, uOver, uAspect, uOpen;
  uniform vec2 uMouse;
  uniform vec3 uWhite, uSilver, uOrange, uAmber;
  varying vec3 vColor;
  varying float vAlpha;
  const vec2 SUN = vec2(0.7071, 0.7071);
  float sm(float a, float b, float x) { return smoothstep(a, b, x); }
  vec3 heat(vec3 cool, float h, float glow) { // white -> amber -> orange, as on the Earth
    vec3 warm = mix(uOrange, uAmber, 0.12 + 0.35 * glow);
    return mix(mix(cool, uAmber, sm(0.0, 0.55, h)), warm, sm(0.35, 1.0, h));
  }
  float near(vec4 clip) { vec2 s = (clip.xy / clip.w - uMouse) * vec2(uAspect, 1.0); return uOver * exp(-dot(s, s) / 0.02); }
  void put(vec4 mv, float size, float a) {
    size *= uPx * ${DIST.toFixed(1)} / -mv.z;
    if (size < 1.1) { a *= size / 1.1; size = 1.1; }
    gl_PointSize = size; vAlpha = a * uGain;
  }
`;
/* Everything on the arcs. aT: angle on the O, angle round the tube, lean of the surface along the arc
   (its round ends), lift off the surface. aK: kind (0 edge light, 1 row, 2 node, 3 link), seed, along the link, middle of its arc. */
const ARC_VERT = /* glsl */ `
  ${COMMON}
  attribute vec4 aT;
  attribute vec4 aK;
  void main() {
    float kind = aK.x, seed = aK.y, b = aT.y + (kind < 1.5 ? uTime * 0.10 : 0.0);
    vec3 N = vec3(cos(aT.x), sin(aT.x), 0.0), T = vec3(-N.y, N.x, 0.0), Z = vec3(0.0, 0.0, 1.0);
    vec3 n = T * aT.z + (N * cos(b) + Z * sin(b)) * sqrt(max(0.0, 1.0 - aT.z * aT.z));
    vec3 p = N + n * (${TUBE.toFixed(3)} + aT.w);
    float d = length(p.xy - SUN) / 2.3;                       // how far from the ball, 0..1
    p.xy += vec2(cos(aK.w), sin(aK.w)) * uOpen * 0.42;
    vec4 wp = modelMatrix * vec4(p, 1.0), mv = viewMatrix * wp;
    gl_Position = projectionMatrix * mv;
    vec3 wn = normalize(mat3(modelMatrix) * n), V = normalize(cameraPosition - wp.xyz);
    float facing = dot(wn, V), rim = pow(1.0 - abs(facing), 2.4), lift = near(gl_Position);
    float on = sm(d - 0.03, d + 0.02, uReach), front = exp(-pow((uReach - d) / 0.06, 2.0)) * step(uReach, 1.1);
    float hot = clamp(1.0 - sm(0.12, 0.62, d), 0.0, 1.0) * (1.0 - 0.6 * front);
    vColor = heat(mix(uSilver, uWhite, 0.4 + 0.6 * max(rim, front)), hot, max(rim, front));
    float back = facing < 0.0 ? 0.0 : 1.0, a, size;
    float side = 0.62 + 0.38 * dot(wn, normalize(vec3(-0.35, 0.8, 0.5)));  // a light from above
    if (kind > 2.5) {
      float pulse = exp(-pow(fract(aK.z - uTime * 0.22 + seed) - 0.5, 2.0) / 0.004);
      a = on * (0.40 + 1.8 * pulse + 1.5 * front + lift); size = 0.62 + 0.5 * pulse; back = facing < -0.3 ? 0.0 : 1.0;
    } else if (kind > 1.5) {
      a = 0.1 + on * (2.0 * (0.8 + 0.2 * sin(uTime * 1.6 + seed * 40.0)) + 2.5 * front + 2.0 * lift); size = 1.0 + on * (1.7 + 1.2 * front + lift);
    } else if (kind > 0.5) {
      a = (0.1 + on * (0.95 * side + 1.4 * front + 1.2 * lift) + 0.9 * rim * (0.3 + 0.7 * on)) * (0.85 + 0.15 * sin(uTime * 1.7 + seed * 50.0));
      size = (0.86 + 0.26 * fract(seed * 13.7)) * (1.0 + 0.35 * rim + 0.4 * lift);
    } else { // seen only along the outline
      a = 0.95 * pow(rim, 1.6) * (0.25 + 0.75 * on + front); size = 0.42 + 0.35 * fract(seed * 13.7);
    }
    put(mv, size, a * back);
  }
`;
const BALL_VERT = /* glsl */ `
  ${COMMON}
  attribute vec2 aB; // kind, seed
  void main() {
    float c = cos(uTime * 0.16), s = sin(uTime * 0.16);
    vec3 n = vec3(position.x * c + position.z * s, position.y, position.z * c - position.x * s);
    vec3 p = vec3(SUN * (1.0 + uOpen * 0.5), uOpen * 0.4) + n * ${BALL.toFixed(3)};
    vec4 wp = modelMatrix * vec4(p, 1.0), mv = viewMatrix * wp;
    gl_Position = projectionMatrix * mv;
    vec3 wn = normalize(mat3(modelMatrix) * n);
    float facing = dot(wn, normalize(cameraPosition - wp.xyz)), rim = pow(1.0 - abs(facing), 2.0), lift = near(gl_Position), on = sm(0.0, 0.12, uReach);
    vColor = mix(uOrange, uAmber, 0.10 + 0.5 * rim + 0.4 * lift);
    float a = aB.x > 0.5 ? (1.25 + 1.2 * rim + 1.2 * lift) * (0.85 + 0.15 * sin(uTime * 1.9 + aB.y * 50.0)) : 1.5 * pow(rim, 1.6);
    put(mv, aB.x > 0.5 ? 1.08 + 0.25 * aB.y : 0.45 + 0.35 * aB.y, a * (0.12 + 0.88 * on) * (facing < 0.0 ? 0.0 : 1.0));
  }
`;
const DUST_VERT = /* glsl */ `
  ${COMMON}
  attribute vec4 aD;
  void main() {
    vec3 p = aD.xyz + 0.05 * vec3(sin(uTime * 0.1 + aD.w * 20.0), cos(uTime * 0.13 + aD.w * 30.0), 0.0);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vColor = mix(uSilver, uAmber, step(0.86, fract(aD.w * 7.0)));
    put(mv, 0.35 + 0.45 * fract(aD.w * 13.7), 0.42 * (0.6 + 0.4 * sin(uTime * 1.1 + aD.w * 60.0)) * sm(0.0, 0.5, uReach));
  }
`;
const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5), a = (smoothstep(0.5, 0.3, d) * 0.55 + smoothstep(0.3, 0.0, d) * 0.45) * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * max(1.0, a), min(a, 1.0));
    #include <colorspace_fragment>
  }
`;

type Opts = { copy: HTMLElement; area: HTMLElement; reduce: boolean };

export function mountMarkGlow(host: HTMLElement, { copy, area, reduce }: Opts) {
  const coarse = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); // throws without WebGL
  const ratio = Math.min(window.devicePixelRatio || 1, coarse ? 2 : 1.75);
  renderer.setPixelRatio(ratio);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60), mark = new THREE.Group();
  const [cr, cg, cb] = getComputedStyle(host.closest('section')!).backgroundColor.match(/[\d.]+/g)!.map((v) => +v / 255);
  scene.background = new THREE.Color().setRGB(cr, cg, cb, THREE.SRGBColorSpace);
  camera.position.z = DIST;
  scene.add(mark);

  const color = (h: string) => ({ value: new THREE.Color(h) }), R = Math.random;
  const u = {
    uTime: { value: 0 }, uReach: { value: 0 }, uPx: { value: 2 }, uGain: { value: 1 }, uOver: { value: 0 }, uAspect: { value: 1 }, uOpen: { value: 0 },
    uMouse: { value: new THREE.Vector2(9, 9) }, uWhite: color(PALETTE.white), uSilver: color(PALETTE.silver), uOrange: color(PALETTE.signal), uAmber: color(PALETTE.amber),
  };
  const points = (attrs: [string, number[], number][], vertexShader: string, parent: THREE.Object3D) => {
    const g = new THREE.BufferGeometry(), n = attrs[0][1].length / attrs[0][2];
    if (attrs[0][0] !== 'position') g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (const [name, data, size] of attrs) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false;
    parent.add(pts);
  };

  /* The arcs: rows round the tube, every other one shifted half a step, closed by rings on the round ends. */
  const T: number[] = [], K: number[] = [];
  const add = (a: number, b: number, along: number, lift: number, kind: number, k: number, mid: number) => { T.push(a, b, along, lift); K.push(kind, R(), k, mid); };
  const TAU = Math.PI * 2, nodes: { a: number; b: number; mid: number }[] = [];
  ARCS.forEach(([p, q], i) => {
    const a0 = -q * DEG, a1 = -p * DEG, mid = (a0 + a1) / 2;
    const rings = Math.round((a1 - a0) / GAP), round = Math.round((TAU * TUBE) / GAP);
    for (let k = 0; k <= rings; k++) for (let j = 0; j < round; j++) add(a0 + ((a1 - a0) * k) / rings, ((j + (k % 2) / 2) / round) * TAU, 0, 0, 1, 0, mid);
    const steps = Math.round((Math.PI / 2) * (TUBE / GAP));
    for (const [a, s] of [[a0, -1], [a1, 1]]) for (let k = 1; k <= steps; k++) {
      const t = (k / steps) * (Math.PI / 2), n = Math.max(1, Math.round((TAU * TUBE * Math.cos(t)) / GAP));
      for (let j = 0; j < n; j++) add(a, ((j + (k % 2) / 2) / n) * TAU, s * Math.sin(t), 0, 1, 0, mid);
    }
    for (let k = 0; k < 5200; k++) { // light along the outline, ends included
      const x = R() * (a1 - a0 + 2 * TUBE) - TUBE;
      if (x < 0) add(a0, R() * TAU, x / TUBE, 0, 0, 0, mid); else if (x > a1 - a0) add(a1, R() * TAU, (x - (a1 - a0)) / TUBE, 0, 0, 0, mid); else add(a0 + x, R() * TAU, 0, 0, 0, 0, mid);
    }
    for (const [f, b] of [[0.10, 1.0], [0.36, 2.3], [0.62, 0.9], [0.90, 1.9]]) nodes.push({ a: a0 + (a1 - a0) * f, b: b + i * 0.25, mid });
  });
  nodes.sort((x, y) => x.a - y.a).forEach((n) => add(n.a, n.b, 0, 0.004, 2, 0, n.mid));
  nodes.forEach((n, i) => { // each joined to the next, over the gaps too; the links rise off the surface
    const m = nodes[(i + 1) % nodes.length], to = m.a < n.a ? m.a + TAU : m.a, span = to - n.a, count = Math.round(span / 0.017), seed = R();
    if (Math.abs(((n.a + to) / 2) % TAU - Math.PI / 4) < 0.5 && span > 0.5) return; // not across the ball
    let dm = m.mid - n.mid; dm -= TAU * Math.round(dm / TAU);
    for (let k = 1; k < count; k++) { const t = k / count; add(n.a + span * t, n.b + (m.b - n.b) * t, 0, 0.16 * Math.min(1, span) * Math.sin(Math.PI * t) + 0.01, 3, t, n.mid + dm * t); K[K.length - 3] = seed; }
  });
  points([['aT', T, 4], ['aK', K, 4]], ARC_VERT, mark);

  const P: number[] = [], B: number[] = [], many = Math.round((4 * Math.PI * BALL * BALL) / (0.031 * 0.031));
  for (let i = 0; i < many; i++) { const y = 1 - (2 * (i + 0.5)) / many, q = Math.sqrt(1 - y * y), a = i * 2.399963; P.push(Math.cos(a) * q, y, Math.sin(a) * q); B.push(1, R()); }
  for (let i = 0; i < 2600; i++) { const y = 2 * R() - 1, q = Math.sqrt(1 - y * y), a = R() * TAU; P.push(Math.cos(a) * q, y, Math.sin(a) * q); B.push(0, R()); }
  points([['position', P, 3], ['aB', B, 2]], BALL_VERT, mark);
  const D: number[] = [];
  for (let i = 0; i < (coarse ? 110 : 260); i++) D.push((R() - 0.5) * 11, (R() - 0.5) * 5.4, -2 + R() * 2.5, R());
  points([['aD', D, 4]], DUST_VERT, scene);

  /* A soft light behind the ball; on phones, which go without the bloom, it does more of the work. */
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.ShaderMaterial({
    uniforms: { ...u, uSoft: { value: coarse ? 0.26 : 0.09 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uOrange; uniform float uSoft, uReach; varying vec2 vP;
      void main() { float d = length(vP); gl_FragColor = vec4(uOrange, uSoft * smoothstep(1.3, 0.2, d) * exp(-d * 2.2) * smoothstep(0.0, 0.15, uReach)); }`,
  }));
  halo.position.set(Math.SQRT1_2, Math.SQRT1_2, -0.1);
  mark.add(halo);

  let composer: EffectComposer | null = null;
  if (!coarse && window.innerWidth >= 900) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    composer.setPixelRatio(ratio);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.42, 0.22));
    composer.addPass(new OutputPass());
  }

  const fit = heroFit(copy);
  let W = 0, H = 0;
  const layout = () => {
    const box = host.getBoundingClientRect();
    if (!box.width || !box.height) return;
    if (box.width !== W || box.height !== H) {
      W = box.width; H = box.height;
      renderer.setSize(W, H, false);
      composer?.setSize(W, H);
      camera.aspect = u.uAspect.value = W / H;
      camera.updateProjectionMatrix();
    }
    const { x, y, r } = fit(box), unit = (2 * DIST * Math.tan((FOV / 2) * DEG)) / H;
    mark.position.set((x - W / 2) * unit, (H / 2 - y) * unit, 0);
    mark.scale.setScalar(Math.max(0.05, (r * unit) / REACH));
    const px = r / REACH; // css pixels in one radius of the O
    u.uPx.value = Math.max(1.5, px * GAP * 0.30) * renderer.getPixelRatio();
    u.uGain.value = composer ? 0.95 : 1.15;
  };

  const want = { x: 0, y: 0, over: 0 }, now = { x: 0, y: 0, over: 0 };
  let clock = 0, open = 0;
  const step = (dt: number) => {
    clock += dt;
    const k = 1 - Math.exp(-dt * 3.2);
    now.x += (want.x - now.x) * k; now.y += (want.y - now.y) * k; now.over += (want.over - now.over) * k;
    u.uOpen.value += (open - u.uOpen.value) * (1 - Math.exp(-dt * 7));
    u.uTime.value = clock; u.uOver.value = now.over;
    u.uReach.value = Math.max(0, (clock - 0.25) / 2.1) * 1.05;
    mark.rotation.set(0.20 + now.y * 0.24 + 0.04 * Math.sin(clock * 0.45), -0.42 + now.x * 0.36 + 0.06 * Math.cos(clock * 0.36), 0);
  };
  const render = () => { if (W && H) { if (composer) composer.render(); else renderer.render(scene, camera); } };

  let raf = 0, last = 0, live = false, started = false;
  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    step(last ? Math.min(0.05, (t - last) / 1000) : 0.016); // only drawn frames count
    last = t;
    render();
  };
  const sync = () => {
    const run = started && live && !reduce;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const still = () => { if (reduce) clock = 9; step(0); render(); };
  const sized = new ResizeObserver(() => { layout(); if (started && !raf) still(); });
  sized.observe(host);
  sized.observe(copy);
  if (!reduce) {
    area.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const b = host.getBoundingClientRect();
      want.x = ((e.clientX - b.left) / b.width) * 2 - 1; want.y = ((e.clientY - b.top) / b.height) * 2 - 1; want.over = 1;
      u.uMouse.value.set(want.x, -want.y);
    }, { passive: true });
    area.addEventListener('pointerleave', () => { want.x = want.y = want.over = 0; });
  }
  layout();
  return {
    start() { started = true; layout(); if (reduce) still(); else sync(); },
    /** Draw only while it can be seen. */
    live(on: boolean) { live = on; sync(); },
    /** 0..1: ease the arcs apart. */
    open(p: number) { open = p; },
  };
}

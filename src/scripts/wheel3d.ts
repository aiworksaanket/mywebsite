/**
 * Home, below the headline: a big wheel of OVM marks. Each is the O of the logo drawn in particles
 * (the clouds of markPoints.ts, lit for a dark field). They come up small on the left, pass over
 * the top and tip toward the viewer on the right, larger and larger, overlapping and running past
 * the edges, in an endless loop; each O also turns in its own plane.
 *
 * The path is a row of stations (PATH) one step apart, in half heights of the band, so the wheel
 * keeps its shape on any screen. Drawing runs only while the band can be seen;
 * prefers-reduced-motion gets one still frame.
 */
import * as THREE from 'three';
import { PALETTE } from '../styles/palette';
import { arcCloud, cloud, spread } from './markPoints';

const DEG = Math.PI / 180;
/* The logo's O, as in mark3d.ts. */
const ARCS = [[-11, 61.6], [98.7, 171.3], [208.4, 281]] as const;
const TUBE = 0.235, BALL = 0.285, OUTER = 1 + TUBE;
const FOV = 28, DIST = 1 / Math.tan((FOV / 2) * DEG); // the band is 2 high at z = 0
const STEP = 3.6; // seconds from one station to the next

/* Stations: middle x, y, outer radius, tip (x) and turn (y) in degrees, nearness. */
const PATH = [
  [-1.86, -1.62, 0.34, 66, 8, -2.6],
  [-1.66, -0.70, 0.42, 42, 24, -2.1],
  [-1.30, 0.16, 0.50, 14, 34, -1.6],
  [-0.46, 0.43, 0.61, -8, 24, -1.0],
  [0.50, 0.12, 0.72, -28, 4, -0.35],
  [1.26, -0.74, 0.86, -48, -12, 0.3],
  [1.62, -1.90, 1.0, -66, -18, 0.9],
  [1.60, -3.10, 1.14, -78, -20, 1.4],
];
const COUNT = 8;
const FULL = 54000, DOT = 15000; // points of the largest mark: arcs, ball

const VERT = /* glsl */ `
  attribute vec3 aN;
  attribute vec4 aS;
  uniform float uTime, uSize, uAspect, uOver, uLoose, uFade, uBall, uHaze;
  uniform vec2 uMouse;
  uniform vec3 uDim, uBody, uLit;
  varying vec3 vColor;
  varying float vA;
  void main() {
    vec3 n = normalize(mat3(modelMatrix) * aN);
    vec3 w = (modelMatrix * vec4(position, 1.0)).xyz;
    float scale = length(modelMatrix[0].xyz);
    float stray = pow(aS.x, 18.0) * 0.17; // a few float just off the surface
    w += (aS.yzw - 0.5) * scale * (0.035 + 0.10 * uHaze); // no hard skin; looser still further back
    w += n * scale * (stray + 0.006 * sin(uTime * (0.7 + aS.y) + aS.z * 40.0));
    vec3 from = normalize(aS.yzw - 0.5) * (0.35 + aS.x);
    float c = uLoose * (1.0 + aS.w);
    w += scale * (from * c + vec3(-from.y, from.x, 0.0) * c * 0.6 * sin(c * 2.0 + aS.x * 6.0));
    // under the pointer they part and lift
    vec4 q = projectionMatrix * viewMatrix * vec4(w, 1.0);
    vec2 d = (q.xy / q.w - uMouse) * vec2(uAspect, 1.0);
    float r = length(d), near = exp(-r * r / 0.035) * uOver;
    w += near * (vec3(d / max(r, 0.001), 0.0) * 0.10 + n * 0.10 * (0.3 + aS.y));

    vec3 V = normalize(cameraPosition - w), L = normalize(vec3(-3.4, 5.0, 4.2));
    float lit = max(dot(n, L), 0.0), facing = max(dot(n, V), 0.0), rim = pow(1.0 - facing, 2.0);
    float shine = pow(max(dot(reflect(-L, n), V), 0.0), 16.0);
    float light = clamp(0.14 + lit * 0.74 + shine * 0.35 + rim * 0.26, 0.0, 1.0);
    vColor = mix(mix(uDim, uBody, smoothstep(0.05, 0.6, light)), uLit, smoothstep(0.6, 1.1, light));
    float size = mix(0.95, 1.3, light) * (1.0 + 0.7 * uHaze) * (0.8 + 0.4 * aS.z) * (1.0 - 0.4 * step(0.02, stray));
    size = mix(size, 2.5 + 0.6 * uHaze, uBall * 0.9);
    vec4 mv = viewMatrix * vec4(w, 1.0);
    gl_Position = projectionMatrix * mv;
    float px = uSize * size;
    vA = min(1.0, px / 1.2) * uFade * mix((0.18 + 0.68 * light) * (0.35 + 0.65 * smoothstep(0.0, 0.45, facing)), 0.2 + 0.65 * smoothstep(0.0, 0.7, facing), uBall) // the outline fades instead of drawing a line
      * (1.0 - 0.35 * uHaze) * (1.0 - 0.75 * smoothstep(0.0, 1.6, uLoose * aS.x));
    gl_PointSize = max(px, 1.2);
  }
`;
const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0, a = exp(-d * d * 3.2) * smoothstep(1.0, 0.7, d) * vA; // a soft-edged dot
    if (a < 0.008) discard;
    gl_FragColor = vec4(vColor, a);
    #include <colorspace_fragment>
  }
`;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** The path between stations, smooth through each. */
const along = (s: number, k: number) => {
  const i = clamp(Math.floor(s), 0, PATH.length - 2), t = s - i, p = (j: number) => PATH[clamp(j, 0, PATH.length - 1)][k];
  const a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
};

/** The three arcs as one cloud, taken in turns so any first part of it still covers all three. */
function ringCloud() {
  const each = ARCS.map(([a, b]) => arcCloud(FULL / 3, -b * DEG, -a * DEG, TUBE)), g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['aN', 3], ['aS', 4]] as const) {
    const from = each.map((e) => e.getAttribute(name).array), out = new Float32Array(FULL * size);
    for (let i = 0; i < FULL; i++) for (let k = 0; k < size; k++) out[i * size + k] = from[i % 3][Math.floor(i / 3) * size + k];
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  each.forEach((e) => e.dispose());
  return g;
}

export function mountWheel(host: HTMLElement, { reduce }: { reduce: boolean }) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true }); // throws without WebGL
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 20), wheel = new THREE.Group();
  camera.position.z = DIST;
  scene.add(wheel);

  const ringPts = ringCloud();
  const ballPts = cloud(DOT, (i, p, m) => {
    const z = 1 - 2 * spread(i, 0.7548776662), q = Math.sqrt(1 - z * z), a = spread(i, 0.569840291) * Math.PI * 2;
    m.set(Math.cos(a) * q, Math.sin(a) * q, z);
    p.copy(m).multiplyScalar(BALL);
  });
  /* Unseen solid shapes inside the clouds: they hide the points behind them. */
  const hide = new THREE.MeshBasicMaterial({ colorWrite: false });
  const inner = 0.92, end = new THREE.SphereGeometry(TUBE * inner, 24, 16), core = new THREE.SphereGeometry(BALL * inner, 28, 20);
  const bodies = ARCS.map(([a, b]) => new THREE.TorusGeometry(1, TUBE * inner, 20, 48, (b - a) * DEG));

  const color = (h: string) => new THREE.Color(h);
  const shared = { uTime: { value: 0 }, uAspect: { value: 1 }, uOver: { value: 0 }, uMouse: { value: new THREE.Vector2(9, 9) } };
  const skin = (dim: string, body: string, lit: string, ball: number) => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    uniforms: { ...shared, uSize: { value: 2 }, uLoose: { value: 0 }, uFade: { value: 1 }, uBall: { value: ball }, uHaze: { value: 0 }, uDim: { value: color(dim) }, uBody: { value: color(body) }, uLit: { value: color(lit) } },
  });
  const marks = Array.from({ length: COUNT }, () => {
    const at = new THREE.Group(), spin = new THREE.Group();
    const ring = new THREE.Points(ringPts.clone(), skin('#6b7280', '#c3c7d0', '#eef0f4', 0));
    const ball = new THREE.Points(ballPts.clone(), skin('#d9491f', '#ff6a3d', '#ffa468', 1));
    ball.position.set(Math.SQRT1_2, Math.SQRT1_2, 0);
    const dark = new THREE.Mesh(core, hide);
    dark.position.copy(ball.position);
    ARCS.forEach(([a, b], k) => {
      const m = new THREE.Mesh(bodies[k], hide);
      m.rotation.z = -b * DEG;
      spin.add(m);
      for (const q of [a, b]) { const e = new THREE.Mesh(end, hide); e.position.set(Math.cos(q * DEG), -Math.sin(q * DEG), 0); spin.add(e); }
    });
    ring.frustumCulled = ball.frustumCulled = false;
    ring.renderOrder = ball.renderOrder = 1;
    spin.add(dark, ring, ball);
    at.add(spin);
    wheel.add(at);
    return { at, spin, ring, ball };
  });

  let W = 0, H = 0, wide = 1;
  const layout = () => {
    const box = host.getBoundingClientRect();
    if (!box.width || !box.height) return;
    W = box.width; H = box.height;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    shared.uAspect.value = W / H;
    wide = clamp(W / H / 1.68, 0.62, 1.5); // the wheel opens on wide bands and closes up on narrow ones
  };

  const want = { x: 0, y: 0, over: 0 }, now = { x: 0, y: 0, over: 0 };
  const pose = (t: number) => {
    now.x += (want.x - now.x) * 0.05; now.y += (want.y - now.y) * 0.05; now.over += (want.over - now.over) * 0.08;
    shared.uTime.value = t; shared.uOver.value = now.over;
    wheel.rotation.set(now.y * 0.07, now.x * 0.1, 0);
    const big = Math.sqrt(wide), ratio = renderer.getPixelRatio();
    marks.forEach(({ at, spin, ring, ball }, i) => {
      const s = (t / STEP + 0.35 + i) % COUNT;
      at.visible = s < PATH.length - 1;
      if (!at.visible) return;
      const z = along(s, 5), k = (DIST - z) / DIST, r = along(s, 2) * big; // placed so it looks right from the camera
      at.position.set(along(s, 0) * wide * k, along(s, 1) * k, z);
      at.rotation.set(along(s, 3) * DEG, along(s, 4) * DEG, 0);
      at.scale.setScalar((r / OUTER) * k);
      spin.rotation.z = -t * 0.22 - i * 2.4;
      const px = (r / OUTER) * (H / 2), share = clamp((px * px) / (270 * 270), 0.2, 1); // even grain at every size
      const loose = 1.6 * Math.pow(1 - clamp((t - 0.12 * Math.abs(s - 3)) / 2.2, 0, 1), 4), fade = clamp(s * 1.6, 0, 1) * clamp(0.5 + s * 0.14, 0, 1), haze = clamp((3.4 - s) / 2.6, 0, 1);
      ring.geometry.setDrawRange(0, Math.round(FULL * share)); ball.geometry.setDrawRange(0, Math.round(DOT * share));
      for (const m of [ring.material, ball.material]) { m.uniforms.uSize.value = clamp(1.75 + px / 300, 1.9, 3.1) * ratio; m.uniforms.uHaze.value = haze; m.uniforms.uLoose.value = loose; m.uniforms.uFade.value = fade; }
    });
  };
  const render = () => { if (W && H) renderer.render(scene, camera); };

  let raf = 0, clock = 0, last = 0, live = false, started = false, slow = 0, seen = 0;
  const frame = (time: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? time - last : 16;
    last = time;
    clock += Math.min(50, dt); // only drawn frames count
    if (dpr > 1 && dt < 250 && ++seen > 20) { // a struggling device draws fewer pixels instead of dropping frames
      slow = dt > 26 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45) { dpr = Math.max(1, dpr * 0.7); renderer.setPixelRatio(dpr); layout(); slow = 0; }
    }
    pose(clock / 1000);
    render();
  };
  const sync = () => {
    const run = started && live && !reduce;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const still = () => { pose(reduce ? 12 : clock / 1000); render(); };
  new ResizeObserver(() => { layout(); if (started && !raf) still(); }).observe(host);
  new IntersectionObserver(([e]) => { live = e.isIntersecting; sync(); }).observe(host);
  if (!reduce) {
    host.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const b = host.getBoundingClientRect();
      want.x = ((e.clientX - b.left) / b.width) * 2 - 1; want.y = ((e.clientY - b.top) / b.height) * 2 - 1; want.over = 1;
      shared.uMouse.value.set(want.x, -want.y);
    }, { passive: true });
    host.addEventListener('pointerleave', () => { want.x = want.y = want.over = 0; });
  }
  layout();
  return { start() { started = true; layout(); if (reduce) still(); else sync(); } };
}

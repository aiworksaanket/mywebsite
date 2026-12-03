import * as THREE from 'three';
import { PALETTE } from '../styles/palette';
import { LAND } from '../data/land';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * "Make your business grow": a stream of particles reaches the Earth and lights up a network
 * across it. One business, growing into a connected, global one.
 *
 *  - A particle stream flows in from the left, white turning orange (the site's white-to-orange),
 *    converging onto the Earth's edge and spraying where it lands.
 *  - The Earth is drawn in points: dense dots on the continents (Natural Earth's land, rasterised
 *    by scripts/build-land.mjs), a sparse scatter on the oceans, glowing city nodes joined by
 *    dotted arcs, and a bright rim. Its left side, where the stream lands, burns orange; its right
 *    side is white. Its upper half rises from the bottom of the frame, like a planet's horizon.
 *  - Growth follows the scroll through the section (the circle opening): the network lights up
 *    outward from where the stream lands, behind a white-hot front, until the whole Earth is lit.
 * The pointer makes the points under it flare, and the Earth leans toward it. It turns slowly on
 * its axis. All motion runs in vertex shaders.
 */

type Opts = { reduce: boolean };

const C = { bg: PALETTE.night, white: PALETTE.white, silver: PALETTE.silver, signal: PALETTE.signal, amber: PALETTE.amber };

// World layout (the camera looks at the origin): the Earth's centre sits on the bottom edge of the
// frame, so its upper half faces the viewer, its top just under the headline; the stream comes in
// from the left and lands on its left flank.
const CENTER = new THREE.Vector3(0.45, -4.0, -1.2);
const RADIUS = 3.95;
const IMPACT_DIR = new THREE.Vector3(-0.78, 0.55, 0.3).normalize();
const IMPACT = CENTER.clone().addScaledVector(IMPACT_DIR, RADIUS);

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rng(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const v3 = (v: THREE.Vector3) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;

/* ------------------------------------------------------------------ shaders */

const COMMON = /* glsl */ `
  uniform float uTime, uReach, uFlow, uPR, uSize, uGain, uStrength, uAspect;
  uniform vec2 uMouse;
  uniform vec3 uWhite, uSilver, uOrange, uAmber;
  varying vec3 vColor;
  varying float vAlpha;
  float sm(float a, float b, float x) { return smoothstep(a, b, x); }
  // white -> amber -> orange, as everywhere on the site (no pink in between)
  vec3 heat(vec3 cool, float h, float glow) {
    vec3 warm = mix(uOrange, uAmber, 0.2 + 0.4 * glow);
    return mix(mix(cool, uAmber, sm(0.0, 0.55, h)), warm, sm(0.35, 1.0, h));
  }
  float near(vec3 w) {
    vec4 c = projectionMatrix * viewMatrix * vec4(w, 1.0);
    vec2 s = c.xy / c.w - uMouse;
    s.x *= uAspect;
    return uStrength * exp(-dot(s, s) / 0.02);
  }
`;

// Everything on the Earth. aG: kind (0 ocean, 1 land, 2 city, 3 arc), seed, along the arc
const GLOBE_VERT = /* glsl */ `
  ${COMMON}
  uniform vec3 uCenter;
  attribute vec3 aG;
  void main() {
    float kind = aG.x, seed = aG.y;
    vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
    vec3 n = normalize(wp - uCenter);
    vec3 V = normalize(cameraPosition - wp);
    float facing = dot(n, V);
    float rim = pow(1.0 - abs(facing), 2.4);
    // how far this point is from where the stream lands, 0..1 round the globe
    float d = acos(clamp(dot(n, ${v3(IMPACT_DIR)}), -1.0, 1.0)) / 3.14159;
    float on = sm(d - 0.03, d + 0.005, uReach);
    float front = exp(-pow((uReach - d) / 0.045, 2.0)) * step(0.001, uReach) * step(uReach, 1.02);
    float lift = near(wp);

    vec4 mv = viewMatrix * vec4(wp, 1.0);
    gl_Position = projectionMatrix * mv;

    // orange on the side the stream lands on (left), white on the far side (right)
    float warmSide = sm(0.45, -0.55, n.x);
    float hot = clamp(warmSide * (1.0 - 0.6 * front), 0.0, 1.0);
    vColor = heat(mix(uSilver, uWhite, 0.4 + 0.6 * max(rim, front)), hot, max(rim, front));

    float back = facing < 0.0 ? 0.0 : 1.0;   // the Earth is solid: its far side stays hidden
    float a, size;
    if (kind > 2.5) {        // arc between cities, with a pulse running along it
      float pulse = exp(-pow(fract(aG.z - uTime * 0.25 + seed) - 0.5, 2.0) / 0.004);
      a = on * (0.45 + 1.8 * pulse + 1.5 * front + 1.0 * lift);
      size = uSize * (0.6 + 0.5 * pulse);
      back = facing < -0.15 ? 0.0 : 1.0;
    } else if (kind > 1.5) { // city
      float tw = 0.8 + 0.2 * sin(uTime * 1.6 + seed * 40.0);
      a = 0.1 + on * (2.0 * tw + 2.5 * front + 2.0 * lift);
      size = uSize * (1.0 + on * (1.5 + 1.2 * front + 1.0 * lift));
    } else if (kind > 0.5) { // land
      a = 0.1 + on * (0.75 + 1.4 * front + 1.0 * lift) + 0.8 * rim * (0.3 + 0.7 * on);
      a *= 0.85 + 0.15 * sin(uTime * 1.7 + seed * 50.0);
      size = uSize * (0.75 + 0.3 * fract(seed * 13.7)) * (1.0 + 0.4 * rim + 0.4 * lift);
    } else {                 // ocean
      a = 0.05 + on * (0.07 + 0.4 * front) + 1.1 * rim * (0.4 + 0.6 * on);
      size = uSize * (0.4 + 0.2 * fract(seed * 13.7)) * (1.0 + 0.9 * rim);
    }
    a *= back * uGain;
    size *= uPR / -mv.z;
    if (size < 1.1) { a *= size / 1.1; size = 1.1; }
    gl_PointSize = size;
    vAlpha = a;
  }
`;

// The Earth's outline: a fine ring of points round its silhouette (it faces the camera, so it
// doesn't turn with the Earth). aR = angle, offset out from the edge, seed
const RIM_VERT = /* glsl */ `
  ${COMMON}
  uniform vec3 uCenter;
  uniform float uRadius;
  attribute vec3 aR;
  void main() {
    float ang = aR.x, seed = aR.z;
    vec3 n = vec3(cos(ang), sin(ang), 0.0);
    vec3 p = uCenter + n * uRadius * (1.0 + aR.y);
    float d = acos(clamp(dot(n, normalize(${v3(IMPACT_DIR)} * vec3(1.0, 1.0, 0.0))), -1.0, 1.0)) / 3.14159;
    float on = sm(d - 0.03, d + 0.005, uReach);
    float front = exp(-pow((uReach - d) / 0.045, 2.0)) * step(0.001, uReach) * step(uReach, 1.02);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float glow = 1.0 - abs(aR.y) / 0.016;
    vColor = heat(uWhite, sm(0.45, -0.55, n.x) * (1.0 - 0.6 * front), glow);
    float a = (0.2 + on * (1.5 + 1.5 * front)) * glow * (0.75 + 0.25 * sin(uTime * 1.5 + seed * 40.0)) * uGain;
    float size = uSize * (0.45 + 0.35 * fract(seed * 13.7)) * uPR / -mv.z;
    if (size < 1.1) { a *= size / 1.1; size = 1.1; }
    gl_PointSize = size;
    vAlpha = a;
  }
`;

// The stream: aS = along (0..1), across (-1..1), strand, seed.
const STREAM_VERT = /* glsl */ `
  ${COMMON}
  attribute vec4 aS;
  vec3 path(float u, float k) {
    vec3 a = vec3(-8.5, 0.1 + 0.45 * k, 0.4);
    vec3 b = ${v3(IMPACT)};
    float e = u * u * (3.0 - 2.0 * u);
    vec3 p = mix(a, b, vec3(u, e, e));
    float fall = 1.0 - u;
    p.y += (0.55 + 0.2 * k) * sin(u * 5.2 + 1.3 + k * 1.7 + uTime * 0.35) * fall;
    p.z += 0.7 * sin(u * 3.1 + k * 2.1 - uTime * 0.25) * fall;
    return p;
  }
  void main() {
    float v = aS.y, k = aS.z, seed = aS.w;
    float u = fract(aS.x + uTime * (0.045 + 0.01 * k));
    vec3 p = path(u, k);
    float w = 0.05 + 0.75 * pow(1.0 - u, 1.4);
    float th = u * 14.0 + k * 2.0 + uTime * 0.5;
    p += v * w * vec3(0.0, cos(th), sin(th));
    // spray: a share of the particles scatter off the stream, more of them near where it lands
    float spray = step(0.72, fract(seed * 7.7));
    vec3 jit = vec3(sin(seed * 91.0), cos(seed * 57.0), sin(seed * 33.0));
    p += spray * jit * (0.25 + 0.9 * sm(0.45, 1.0, u)) * (0.6 + 0.4 * sin(uTime * 0.7 + seed * 20.0));
    float lift = near(p);
    p += lift * 0.15 * jit;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float edge = abs(v);
    vColor = heat(mix(uSilver, uWhite, 0.4 + 0.6 * edge), sm(0.4, 0.92, u), edge);
    float shown = 1.0 - sm(uFlow - 0.04, uFlow, u);   // the stream reaches in as the section opens
    float a = (0.9 + 2.0 * pow(edge, 4.0) + 1.5 * sm(0.85, 1.0, u)) * (1.0 - 0.4 * spray);
    a *= sm(0.0, 0.12, u) * shown;
    a *= 0.7 + 0.3 * sin(uTime * 1.3 + seed * 40.0);
    a *= (1.0 + 1.2 * lift) * uGain;
    float size = uSize * (0.45 + 0.5 * fract(seed * 13.7)) * (1.0 + 0.8 * spray * fract(seed * 3.3)) * uPR / -mv.z;
    if (size < 1.1) { a *= size / 1.1; size = 1.1; }
    gl_PointSize = size;
    vAlpha = a;
  }
`;

// Splash where the stream lands: particles thrown outward and fading. aS = direction, seed.
const SPLASH_VERT = /* glsl */ `
  ${COMMON}
  attribute vec4 aS;
  void main() {
    float seed = aS.w;
    float t = fract(seed * 3.7 + uTime * (0.22 + 0.15 * fract(seed * 9.1)));
    vec3 p = ${v3(IMPACT)} + aS.xyz * (0.08 + 1.5 * pow(t, 0.8)) + vec3(0.0, 0.25 * t * t, 0.0);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vColor = heat(uWhite, 0.45 + 0.55 * t, 1.0 - t);
    float a = (1.0 - t) * (1.0 - t) * 1.4 * sm(0.9, 0.99, uFlow) * uGain;
    float size = uSize * (0.25 + 0.4 * fract(seed * 13.7)) * uPR / -mv.z;
    if (size < 1.1) { a *= size / 1.1; size = 1.1; }
    gl_PointSize = size;
    vAlpha = a;
  }
`;

const DUST_VERT = /* glsl */ `
  ${COMMON}
  attribute vec4 aD;
  void main() {
    float seed = aD.w;
    vec3 p = aD.xyz + 0.2 * vec3(sin(uTime * 0.1 + seed * 20.0), cos(uTime * 0.13 + seed * 30.0), 0.0);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vColor = heat(uSilver, sm(0.0, 6.0, p.x) * 0.9, 0.0);
    float a = 0.45 * (0.6 + 0.4 * sin(uTime * 1.1 + seed * 60.0)) * uGain;
    float size = uSize * (0.2 + 0.3 * fract(seed * 13.7)) * uPR / -mv.z;
    if (size < 1.0) { a *= size; size = 1.0; }
    gl_PointSize = size;
    vAlpha = a;
  }
`;

const POINT_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = (smoothstep(0.5, 0.3, d) * 0.55 + smoothstep(0.3, 0.0, d) * 0.45) * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * max(1.0, a), min(a, 1.0));
    #include <colorspace_fragment>
  }
`;

/* --------------------------------------------------------------- geometry */

/** Land or sea at a point on the unit sphere (y up = north). */
const landBits = Uint8Array.from(atob(LAND.bits), (c) => c.charCodeAt(0));
const isLand = (v: THREE.Vector3) => {
  const lat = Math.asin(Math.max(-1, Math.min(1, v.y))), lon = Math.atan2(-v.z, v.x);
  const x = Math.min(LAND.w - 1, Math.floor(((lon + Math.PI) / (2 * Math.PI)) * LAND.w));
  const y = Math.min(LAND.h - 1, Math.floor(((Math.PI / 2 - lat) / Math.PI) * LAND.h));
  const i = y * LAND.w + x;
  return ((landBits[i >> 3] >> (i & 7)) & 1) === 1;
};

function buildGlobe(count: number) {
  const r = rng(17);
  const pos: number[] = [], g: number[] = [];
  const land: THREE.Vector3[] = [];
  const v = new THREE.Vector3();
  // points spread evenly over the sphere (Fibonacci spiral): every land point, a few at sea
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count, rr = Math.sqrt(1 - y * y), th = i * 2.399963;
    v.set(Math.cos(th) * rr, y, Math.sin(th) * rr);
    if (isLand(v)) { pos.push(v.x, v.y, v.z); g.push(1, r(), 0); if (r() < 0.02) land.push(v.clone()); }
    else if (r() < 0.22) { pos.push(v.x, v.y, v.z); g.push(0, r(), 0); }
  }
  // cities, and the arcs that join each to its nearest neighbours
  const cities = land.filter((c) => Math.abs(c.y) < 0.85).slice(0, 48);
  for (const c of cities) { const l = c.clone().multiplyScalar(1.004); pos.push(l.x, l.y, l.z); g.push(2, r(), 0); }
  const tmp = new THREE.Vector3();
  cities.forEach((a, ia) => {
    const near = cities.map((b, ib) => ({ b, ib, ang: a.angleTo(b) })).filter((o) => o.ib > ia && o.ang > 0.18 && o.ang < 0.95)
      .sort((x, y) => x.ang - y.ang).slice(0, 2);
    for (const { b, ang } of near) {
      const n = Math.max(8, Math.round(ang / 0.012)), seed = r();
      for (let k = 1; k < n; k++) {
        const t = k / n;
        tmp.copy(a).lerp(b, t).normalize().multiplyScalar(1 + 0.1 * ang * Math.sin(Math.PI * t));
        pos.push(tmp.x, tmp.y, tmp.z); g.push(3, seed, t);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aG', new THREE.Float32BufferAttribute(g, 3));
  return geo;
}

function buildRim(n: number) {
  const r = rng(53);
  const a: number[] = [];
  for (let i = 0; i < n; i++) a.push(r() * Math.PI * 2, (r() + r() - 1) * 0.015, r());
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aR', new THREE.Float32BufferAttribute(a, 3));
  return g;
}

function buildStream(n: number) {
  const r = rng(23);
  const s: number[] = [];
  for (let i = 0; i < n; i++) {
    const v = r() < 0.3 ? (r() < 0.5 ? -1 : 1) * (0.8 + 0.2 * r()) : r() * 2 - 1; // edges denser, like the hero's ribbons
    s.push(r(), v, Math.floor(r() * 3), r());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4));
  return g;
}

function buildSplash(n: number) {
  const r = rng(31);
  const s: number[] = [];
  const up = new THREE.Vector3(0, 0.35, 0.1);
  for (let i = 0; i < n; i++) {
    // thrown back out of the globe: away from it, mostly up and toward the viewer
    const d = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize().multiplyScalar(0.55).add(IMPACT_DIR).add(up).normalize();
    s.push(d.x, d.y, d.z, r());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4));
  return g;
}

function buildDust(n: number) {
  const r = rng(41);
  const d: number[] = [];
  for (let i = 0; i < n; i++) d.push(-9 + r() * 18, -4.5 + r() * 9, -5 + r() * 4, r());
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(d, 4));
  return g;
}

/* -------------------------------------------------------------------- mount */

export function mountGrowth(host: HTMLElement, { reduce }: Opts) {
  const coarse = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const w0 = host.clientWidth || window.innerWidth;
  const tier = coarse || w0 < 700 ? 0.45 : w0 < 1100 ? 0.7 : 1;
  const useBloom = !coarse && w0 >= 900;

  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); } catch { return null; }
  const pr = Math.min(window.devicePixelRatio, tier === 1 ? 1.75 : 1.5);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.bg);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(15));

  const shared = {
    uTime: { value: 0 }, uReach: { value: 0 }, uFlow: { value: 0 }, uPR: { value: pr }, uGain: { value: 1 / Math.sqrt(tier) },
    uStrength: { value: 0 }, uMouse: { value: new THREE.Vector2(0, 0) }, uAspect: { value: 1 },
    uWhite: { value: new THREE.Color(C.white) }, uSilver: { value: new THREE.Color(C.silver) },
    uOrange: { value: new THREE.Color(C.signal) }, uAmber: { value: new THREE.Color(C.amber) },
  };
  const mat = (vertexShader: string, extra: Record<string, THREE.IUniform> = {}) => new THREE.ShaderMaterial({
    vertexShader, fragmentShader: POINT_FRAG, uniforms: { ...shared, ...extra },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  });

  // the globe turns slowly in its own group; everything else is placed in world space
  const globe = new THREE.Group();
  globe.position.copy(CENTER);
  globe.scale.setScalar(RADIUS);
  scene.add(globe);
  const parts: [THREE.BufferGeometry, THREE.ShaderMaterial, THREE.Object3D][] = [
    [buildDust(Math.round(380 * tier)), mat(DUST_VERT, { uSize: { value: 20 } }), scene],
    [buildGlobe(Math.round(16000 * tier)), mat(GLOBE_VERT, { uSize: { value: 30 }, uCenter: { value: CENTER } }), globe],
    [buildRim(Math.round(2200 * tier)), mat(RIM_VERT, { uSize: { value: 30 }, uCenter: { value: CENTER }, uRadius: { value: RADIUS * 1.005 } }), scene],
    [buildStream(Math.round(5200 * tier)), mat(STREAM_VERT, { uSize: { value: 30 } }), scene],
    [buildSplash(Math.round(420 * Math.sqrt(tier))), mat(SPLASH_VERT, { uSize: { value: 30 } }), scene],
  ];
  const sizes = parts.map(([, m]) => m.uniforms.uSize.value as number);
  for (const [g, m, parent] of parts) { const pts = new THREE.Points(g, m); pts.frustumCulled = false; parent.add(pts); }

  let composer: EffectComposer | null = null, bloom: UnrealBloomPass | null = null;
  if (useBloom) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    composer.setPixelRatio(pr);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.65, 0.45, 0.2);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // Wide screens see the whole dome across the bottom; tall screens back off so it still spans
  // the width, and look a little lower.
  let dist = 12;
  const look = new THREE.Vector3();
  const layout = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    shared.uAspect.value = camera.aspect;
    const wide = camera.aspect >= 1.2;
    const halfH = wide ? Math.min(Math.max(3.4, 5.9 / camera.aspect), 6) : Math.min(5.0 / camera.aspect, 11);
    dist = halfH / tanHalf;
    look.set(0.3, wide ? 0 : -1.2, 0);
    const k = Math.pow(dist / 12.3, 0.6);
    parts.forEach(([, m], i) => { m.uniforms.uSize.value = sizes[i] * k; });
    render();
  };

  // Growth follows the scroll through the section: the stream reaches in as the section comes
  // up and lands as the circle starts to open; the network lights while it opens (the pin
  // lasts 1.2 screens, from the section's top reaching the top of the screen).
  const section = host.closest<HTMLElement>('[data-grow]') ?? host;
  const progress = () => {
    if (reduce) return 1;
    const top = section.getBoundingClientRect().top, vh = window.innerHeight;
    return Math.min(1, Math.max(0, (0.3 * vh - top) / (1.5 * vh)));
  };

  const target = { x: 0, y: 0, s: 0 }, cur = { x: 0, y: 0, s: 0 };
  const interactive = !reduce && !coarse;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = host.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    target.s = inside ? 1 : 0;
    if (!inside) return;
    target.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    target.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const onLeave = () => { target.s = 0; };
  if (interactive) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
  }

  let time = reduce ? 6 : 0, last = performance.now(), p = progress();
  function render() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduce) time += dt;
    const damp = (k: number) => 1 - Math.exp(-dt * k);
    p += (progress() - p) * (reduce ? 1 : damp(5));
    cur.x += (target.x - cur.x) * damp(8); cur.y += (target.y - cur.y) * damp(8); cur.s += (target.s - cur.s) * damp(3);
    shared.uTime.value = time;
    shared.uFlow.value = smooth(0.0, 0.28, p) + 0.0001;
    shared.uReach.value = 1.05 * smooth(0.3, 0.97, p);
    shared.uMouse.value.set(cur.x, cur.y); shared.uStrength.value = cur.s;

    // the Earth turns on its tilted axis, and leans a little toward the pointer
    // (tipped so the visible half shows Africa and Europe rather than the South Atlantic,
    // swaying slowly so land stays in view)
    globe.rotation.set(-0.5 + cur.y * cur.s * 0.05, 4.36 + 0.45 * Math.sin(time * 0.06) + cur.x * cur.s * 0.1, 0, 'XYZ');
    camera.position.set(look.x + cur.x * cur.s * 0.2, look.y + 0.35 + cur.y * cur.s * 0.15, dist);
    camera.lookAt(look);
    scene.updateMatrixWorld();
    if (composer) composer.render(dt); else renderer.render(scene, camera);
  }

  const ro = new ResizeObserver(layout);
  ro.observe(host);
  layout();

  let running = true, visible = true, raf = 0;
  const tick = () => {
    if (!running || !visible || document.hidden) { raf = 0; return; }
    render();
    raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (!reduce && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); });
  io.observe(host);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener('visibilitychange', onVis);
  if (reduce) { render(); setTimeout(render, 60); } else kick();

  host.classList.add('is-live');
  return () => {
    running = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
    window.removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', onVis);
    parts.forEach(([g, m]) => { g.dispose(); m.dispose(); });
    bloom?.dispose(); composer?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

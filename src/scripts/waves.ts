import * as THREE from 'three';
import { PALETTE } from '../styles/palette';
import type { MotionValue } from 'motion';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Particle wave ribbons flowing from silver (left) into signal orange (right), with a little
 * ambient dust for depth. All motion (ribbon flow, twinkle, pointer deformation) runs in vertex
 * shaders against stored rest positions, so particles always settle back.
 *
 * Three variants share everything but the ribbons' path and framing:
 * - hero: built like grow (a glowing knot, a gentle rise, white to pink to orange) but with the
 *   knot left of centre and the ribbons opened wider across the band, set high in the frame.
 * - grow: the same ribbons gathered into one bright twisted knot at the centre, then rising to
 *   the upper right as they turn orange, read as growth. The Grow section's circle opens on
 *   the knot first.
 * - talk (footer "Let's Talk"): a conversation. A silver ribbon from the left and an orange one
 *   from the right meet and cross in the middle, each taking the other's colour after it
 *   passes, with a thin thread between them. Hovering the panel draws them closer.
 */

type Opts = { reduce: boolean; progress: MotionValue<number>; variant?: 'hero' | 'grow' | 'talk' };

/** How closely the talk ribbons meet at rest; hovering the panel adds TALK_LEAN. */
const TALK_PINCH = 0.55, TALK_LEAN = 0.3;
/** The hero is built like Grow: ribbons gather into a glowing knot (left of centre, under the
 *  headline's start), then rise gently to the right as they turn orange. */
// Pinch and glow match the grow knot. The home band is full-bleed, so the same
// light is spread thinner; the extra glow and bloom bring that knot back up.
const HERO_KNOT = -1.0, HERO_PINCH = 1, HERO_RISE = 0.08, HERO_GLOW = 1.55;

// The same colours as the hero (src/styles/palette.ts), so every particle scene matches.
const COLORS = { bg: PALETTE.night, white: PALETTE.white, silver: PALETTE.silver, signal: PALETTE.signal, amber: PALETTE.amber };

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A little ambient dust in the room, for depth. */
function buildDust(count: number) {
  const rand = mulberry32(7);
  const pos: number[] = [], info: number[] = [];
  for (let i = 0; i < count; i++) {
    pos.push(-7 + rand() * 14, -2.5 + rand() * 7, -4 + rand() * 5.5);
    info.push(rand(), 0.8 + rand() * 1.1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 2));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 20);
  return g;
}

/** Ribbons: each is a band of parallel dotted strands; the shape itself lives in the shader. */
function buildRibbons(spec: [strands: number, points: number][]) {
  const rand = mulberry32(11);
  const rib: number[] = [], jit: number[] = [];
  spec.forEach(([strands, points], r) => {
    for (let s = 0; s < strands; s++) {
      const v = strands === 1 ? 0 : (s / (strands - 1)) * 2 - 1;
      for (let p = 0; p < points; p++) {
        rib.push((p + rand() * 0.6) / points, v + (rand() - 0.5) * 0.015, r, rand());
        // Gaussian-ish jitter used for the dust that frays the ribbon ends.
        jit.push((rand() + rand() - 1) * 1.3, (rand() + rand() - 1), (rand() + rand() - 1) * 0.8);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  // `position` is unused by the shader but required by three for draw counts.
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((rib.length / 4) * 3), 3));
  g.setAttribute('aRib', new THREE.Float32BufferAttribute(rib, 4));
  g.setAttribute('aJit', new THREE.Float32BufferAttribute(jit, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 20);
  return g;
}

/* ------------------------------------------------------------------ shaders */

const POINTER_GLSL = /* glsl */ `
  uniform vec3 uMouse;
  uniform float uStrength, uRadius, uTime;
  float pointer(inout vec3 p, vec3 n, float seed) {
    vec3 d = p - uMouse;
    float dist = length(d.xy);
    float f = exp(-dist * dist / (uRadius * uRadius)) * uStrength;
    vec2 dir = d.xy / max(dist, 1e-3);
    p.xy += dir * f * 0.11 + vec2(-dir.y, dir.x) * f * 0.025 * sin(uTime * 1.3 + seed * 6.0);
    p += n * f * 0.035;
    p += 0.01 * f * vec3(sin(uTime * 4.0 + seed * 50.0), cos(uTime * 3.6 + seed * 70.0), sin(uTime * 3.1 + seed * 90.0));
    return f;
  }
`;

const POINT_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.08, d) * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor, a);
    #include <colorspace_fragment>
  }
`;

const DUST_VERT = /* glsl */ `
  uniform float uPR, uSize, uGain, uTime;
  uniform vec3 uColor;
  attribute vec2 aInfo;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float seed = aInfo.x, t = uTime;
    vec3 p = position;
    p += 0.01 * vec3(sin(t * 0.5 + seed * 21.0), cos(t * 0.43 + seed * 37.0), sin(t * 0.37 + seed * 13.0));
    p += vec3(sin(t * 0.05 + seed * 9.0) * 0.6, sin(t * 0.07 + seed * 17.0) * 0.4, 0.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float a = 0.16 * (0.72 + 0.28 * sin(t * (0.5 + fract(seed * 7.3) * 1.5) + seed * 40.0)) * uGain;
    float size = uSize * aInfo.y * uPR / -mv.z;
    if (size < 1.2) { a *= size / 1.2; size = 1.2; }
    gl_PointSize = size;
    vColor = uColor;
    vAlpha = a;
  }
`;

const RIBBON_VERT = /* glsl */ `
  ${POINTER_GLSL}
  uniform float uPR, uSize, uGain;
  uniform float uGlow;   // per-scene brightness lift
  uniform float uRise;   // climb of the whole wave from left to right
  uniform float uPinch;  // 0..1: how tightly the ribbons gather into a knot at x = uKnot
  uniform float uKnot;   // where along the screen the knot sits (0 = centre)
  uniform vec4 uA[3];
  uniform vec4 uB[3];
  uniform vec4 uC[3];    // x: direction (1 flows left to right, -1 right to left), y: 1 = colours reversed
  uniform vec3 uWhite, uSilver, uOrange, uAmber;
  attribute vec4 aRib;
  attribute vec3 aJit;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    int i = int(aRib.z + 0.5);
    vec4 A = uA[i], B = uB[i], C = uC[i];
    float t = uTime, seed = aRib.w, v = aRib.y;
    float u = fract(aRib.x + t * 0.004 * B.z);
    float xl = mix(-7.5, 8.5, u); // along the ribbon, from where it enters
    float x = xl * C.x;
    // near the knot the ribbons' own offsets and widths shrink, so they meet in one twist
    float kx = x - uKnot;
    float conv = mix(1.0, 0.16 + 0.84 * smoothstep(0.0, 2.2, abs(kx)), uPinch);
    float y = (A.x + 0.3 * sin(0.72 * x - t * 0.2 * B.z + A.z)) * conv + 0.55 * tanh(0.5 * kx) + uRise * kx;
    float z = A.y * cos(0.55 * x + 0.15 * sin(t * 0.1 + A.z)) * conv;
    float th = B.y * x - t * 0.16 * B.z + A.z;
    float width = A.w * (0.3 + 0.7 * sin(3.14159 * clamp(u * 1.1 - 0.05, 0.0, 1.0))) * conv;
    vec3 p = vec3(x, y, z) + v * width * vec3(0.0, cos(th), sin(th));
    float spread = 0.01 + 0.6 * pow(1.0 - smoothstep(0.0, 0.3, u), 2.0) + 0.5 * pow(smoothstep(0.72, 1.0, u), 2.0);
    p += aJit * spread;
    p += 0.012 * vec3(0.0, sin(t * 0.6 + seed * 30.0), cos(t * 0.5 + seed * 20.0));
    float f = pointer(p, vec3(0.0, 0.0, 1.0), seed);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float k = smoothstep(B.x - 1.2, B.x + 2.6, xl);
    if (C.y > 0.5) k = 1.0 - k;
    vec3 base = mix(uSilver, uWhite, smoothstep(0.2, 1.0, abs(v)));
    // warm side as in the hero: signal orange, warming toward amber at the bright edges
    vec3 warm = mix(uOrange, uAmber, 0.2 * fract(seed * 7.1) + 0.25 * smoothstep(0.2, 1.0, abs(v)));
    // white -> amber -> orange, as the hero does at the eye. A straight mix of white and the red-orange
    // passes through salmon pink, which is what made these scenes look redder than the hero.
    vColor = mix(mix(base, uAmber, smoothstep(0.0, 0.55, k)), warm, smoothstep(0.35, 1.0, k));
    float ends = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.9, 1.0, u));
    float a = (0.12 + 0.75 * pow(abs(v), 6.0)) * ends * (0.8 + 0.6 * k) * B.w;
    a *= (0.7 + 0.3 * sin(t * 0.9 + seed * 40.0)) * (1.0 + f * 0.6) * uGain * 2.1 * uGlow;
    a *= 1.0 + 1.3 * uPinch * exp(-kx * kx / 0.9); // the knot glows
    float size = uSize * (0.6 + 0.7 * fract(seed * 13.7)) * (1.0 + 0.35 * k) * uPR / -mv.z;
    if (size < 1.2) { a *= size / 1.2; size = 1.2; }
    gl_PointSize = size;
    vAlpha = a;
  }
`;

/* -------------------------------------------------------------------- mount */

export function mountWaves(host: HTMLElement, { reduce, progress, variant = 'hero' }: Opts) {
  const grow = variant === 'grow', talk = variant === 'talk', HERO = !grow && !talk;
  const coarse = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const w0 = host.clientWidth || window.innerWidth;
  const tier = coarse || w0 < 700 ? 0.38 : w0 < 1100 ? 0.65 : 1;
  const useBloom = !coarse && w0 >= 900;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  const pr = Math.min(window.devicePixelRatio, tier === 1 ? 1.75 : 1.5);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.bg);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(15));

  // The waves sit in the upper part of the band (their middle 30% down, 22% on portrait
  // screens), so the top of the design is already in view under the headline on first load.
  // Narrow screens back the camera off.
  const WAVES_Y = 0.2; // world height of the middle of the waves
  // Grow keeps the knot dead centre, under the circle that opens on it.
  // Talk keeps the meeting point in the upper part of the panel, above the big letters.
  const framing = (aspect: number) => {
    if (talk) {
      const halfH = Math.min(6, Math.max(2.4, 5.8 / aspect));
      return { dist: halfH / tanHalf, cy: -0.26 * halfH };
    }
    if (grow) {
      let halfH = 2.6;
      if (halfH * aspect < 3.4) halfH = Math.min(3.4 / aspect, 7);
      return { dist: halfH / tanHalf, cy: 0.05 };
    }
    // Backed off a little so the rising orange stays in the band, and the knot set high enough
    // to glow in the first screen, just under the headline.
    let halfH = 2.8;
    if (halfH * aspect < 2.9) halfH = Math.min(2.9 / aspect, 6.4);
    const fromTop = aspect < 1 ? 0.22 : 0.24;
    return { dist: halfH / tanHalf, cy: WAVES_Y - (1 - 2 * fromTop) * halfH };
  };
  const group = new THREE.Group();
  scene.add(group);

  const dustGeo = buildDust(Math.round(700 * tier));
  const shared = {
    uTime: { value: 0 },
    uPR: { value: pr },
    uMouse: { value: new THREE.Vector3(0, 0, 50) },
    uStrength: { value: 0 },
    uRadius: { value: 0.7 },
    // Fewer points on smaller tiers: lift each one so the scene keeps its brightness.
    uGain: { value: 1 / Math.sqrt(tier) },
  };
  const dustMat = new THREE.ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: POINT_FRAG,
    uniforms: { uTime: shared.uTime, uPR: shared.uPR, uGain: shared.uGain, uSize: { value: 14 }, uColor: { value: new THREE.Color(COLORS.silver) } },
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
  });
  const dustPts = new THREE.Points(dustGeo, dustMat);
  dustPts.frustumCulled = false;
  group.add(dustPts);

  const ribGeo = buildRibbons([
    [Math.round(54 * Math.sqrt(tier)), Math.round(900 * Math.sqrt(tier))],
    [Math.round(34 * Math.sqrt(tier)), Math.round(720 * Math.sqrt(tier))],
    [Math.round(18 * Math.sqrt(tier)), Math.round(560 * Math.sqrt(tier))],
  ]);
  const ribMat = new THREE.ShaderMaterial({
    vertexShader: RIBBON_VERT,
    fragmentShader: POINT_FRAG,
    uniforms: {
      ...shared,
      uSize: { value: 13 },
      // A: base y, depth swing (+ toward the viewer first), phase, width
      uA: { value: talk
        ? [new THREE.Vector4(0.35, 0.9, 0.3, 0.55), new THREE.Vector4(-0.3, -1.0, 2.0, 0.5), new THREE.Vector4(0.0, 0.6, 4.0, 0.16)]
        : grow
        ? [new THREE.Vector4(0.55, 1.1, 0.4, 0.7), new THREE.Vector4(-0.5, -1.0, 2.3, 0.5), new THREE.Vector4(0.05, 0.9, 4.1, 0.3)]
        // hero: Grow's ribbons, opened a little wider and flowing longer either side of the knot
        : [new THREE.Vector4(0.35, 1.15, 0.2, 0.72), new THREE.Vector4(-0.55, -1.05, 2.1, 0.52), new THREE.Vector4(0.1, 0.9, 3.8, 0.3)] },
      // B: x where orange begins, twist rate, speed, brightness
      uB: { value: talk
        ? [new THREE.Vector4(2.0, 0.9, 0.9, 1.0), new THREE.Vector4(2.0, 1.05, 0.8, 0.95), new THREE.Vector4(0.0, 1.4, 1.3, 0.6)]
        : grow
        ? [new THREE.Vector4(-0.4, 0.95, 1.0, 1.0), new THREE.Vector4(0.3, 1.2, 0.85, 0.85), new THREE.Vector4(1.0, 0.75, 1.2, 0.75)]
        // hero: Grow's colour mix, shifted with the knot (white before it, pink in it, orange after)
        : [new THREE.Vector4(HERO_KNOT - 0.4, 0.95, 1.0, 1.0), new THREE.Vector4(HERO_KNOT + 0.3, 1.2, 0.85, 0.85), new THREE.Vector4(HERO_KNOT + 1.0, 0.75, 1.2, 0.75)] },
      // C: direction, colours reversed (talk: the orange ribbon enters from the right)
      uC: { value: talk
        ? [new THREE.Vector4(1, 0, 0, 0), new THREE.Vector4(-1, 1, 0, 0), new THREE.Vector4(1, 0, 0, 0)]
        : [new THREE.Vector4(1, 0, 0, 0), new THREE.Vector4(1, 0, 0, 0), new THREE.Vector4(1, 0, 0, 0)] },
      uRise: { value: grow ? 0.16 : HERO ? HERO_RISE : 0 },
      uKnot: { value: HERO ? HERO_KNOT : 0 },
      uGlow: { value: HERO ? HERO_GLOW : 1 },
      uPinch: { value: grow ? 1 : talk ? TALK_PINCH : HERO_PINCH },
      uWhite: { value: new THREE.Color(COLORS.white) },
      uSilver: { value: new THREE.Color(COLORS.silver) },
      uOrange: { value: new THREE.Color(COLORS.signal) },
      uAmber: { value: new THREE.Color(COLORS.amber) },
    },
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
  });
  const ribPts = new THREE.Points(ribGeo, ribMat);
  ribPts.frustumCulled = false;
  group.add(ribPts);

  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  if (useBloom) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    composer.setPixelRatio(pr);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), HERO ? 0.7 : 0.45, HERO ? 0.42 : 0.35, 0.08);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  let view = framing(1);
  const layout = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view = framing(camera.aspect);
    // Keep points visible when the camera backs off on narrow screens.
    const grow = Math.pow(view.dist / framing(16 / 9).dist, 0.6);
    dustMat.uniforms.uSize.value = 14 * grow;
    ribMat.uniforms.uSize.value = 13 * grow;
    render();
  };

  /* ---- pointer: projected onto a plane through the scene, in the group's local space */
  const ndc = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.4);
  const inv = new THREE.Matrix4();
  const hit = new THREE.Vector3();
  const target = { x: 0, y: 0, mx: 0, my: 0, strength: 0 };
  const cur = { x: 0, y: 0, mx: 0, my: 0, strength: 0 };
  let pointerKnown = false;
  const interactive = !reduce && !coarse;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = host.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    target.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    target.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    target.strength = inside ? 1 : 0;
    if (!inside) return;
    ndc.set(target.x, -target.y);
    ray.setFromCamera(ndc, camera);
    inv.copy(group.matrixWorld).invert();
    ray.ray.applyMatrix4(inv);
    if (ray.ray.intersectPlane(plane, hit)) {
      target.mx = hit.x; target.my = hit.y;
      if (!pointerKnown) { cur.mx = hit.x; cur.my = hit.y; pointerKnown = true; }
    }
  };
  const onLeave = () => { target.strength = 0; target.x = 0; target.y = 0; };
  if (interactive) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
  }

  let time = reduce ? 8 : 0;
  let last = performance.now();
  function render() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduce) time += dt;
    const damp = (k: number) => 1 - Math.exp(-dt * k);
    const a = damp(3.2), b = damp(6), c = damp(2.2);
    cur.x += (target.x - cur.x) * c;
    cur.y += (target.y - cur.y) * c;
    cur.mx += (target.mx - cur.mx) * b;
    cur.my += (target.my - cur.my) * b;
    cur.strength += (target.strength - cur.strength) * a;

    shared.uTime.value = time;
    shared.uMouse.value.set(cur.mx, cur.my, 0.4);
    shared.uStrength.value = cur.strength;
    if (talk) ribMat.uniforms.uPinch.value = TALK_PINCH + TALK_LEAN * cur.strength;

    // Gentle parallax and a slow breath; scroll eases the camera in a touch.
    group.rotation.set(cur.y * 0.04 + Math.sin(time * 0.21) * 0.008, cur.x * 0.1 + Math.sin(time * 0.13) * 0.02, 0);
    group.position.y = Math.sin(time * 0.35) * 0.025;
    const p = reduce ? 0 : Math.min(1, Math.max(0, progress.get()));
    camera.position.set(cur.x * 0.18, view.cy - cur.y * 0.1, view.dist * (1 - 0.05 * p));
    camera.lookAt(0, view.cy, 0);
    group.updateMatrixWorld();

    if (composer) composer.render(dt);
    else renderer.render(scene, camera);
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
    dustGeo.dispose(); ribGeo.dispose(); dustMat.dispose(); ribMat.dispose();
    bloom?.dispose(); composer?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

export const canWebGL = () => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
};

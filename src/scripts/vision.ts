import * as THREE from 'three';
import { PALETTE } from '../styles/palette';
import type { MotionValue } from 'motion';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Hero: "human vision". A three-quarter head, turned right and looking slightly up, made only
 * of points. White particle ribbons enter from the left, gather into a bright pinch beside the
 * head and cross the temple into the eye, where they end; from the eye one orange wave leaves to
 * the right: many inputs, one vision. Nothing orbits the head: the ribbons are energy passing
 * through it.
 *
 * The head is sampled from a neutral sculpted base mesh (Blender Foundation's Human Base Meshes,
 * CC0; exported by scripts/export-head.py, packed into public/models/head.bin by
 * scripts/build-head.mjs).
 * The mesh itself is only drawn into the depth buffer, slightly shrunk, so the far side of the
 * head and the ribbon strands passing behind it stay hidden.
 *
 * Ribbon centrelines are built on the CPU and stored in small float textures; particles slide
 * along them in the vertex shader. All motion (flow, twinkle, pointer response) runs on the GPU
 * against rest positions, so everything settles back on its own.
 *
 * Pointer, after ingrassiadaniel.it: the head turns a little toward the cursor and eases back
 * when it leaves; a soft warm light follows it, strongest while the mouse moves. On top of that,
 * moving the mouse pushes nearby points gently apart; they drift home once it stops.
 */

type Opts = { reduce: boolean; progress: MotionValue<number> };

const COLORS = { bg: PALETTE.night, white: PALETTE.white, silver: PALETTE.silver, grey: PALETTE.steel, signal: PALETTE.signal, amber: PALETTE.amber };

/* World units: 1 unit = 100 px of the 1938 x 811 reference artwork, origin at its centre. */
const HEAD = {
  center: new THREE.Vector3(0, 1.6, 0.15), // pivot inside the model (model units)
  scale: 1.18,
  pos: new THREE.Vector3(0, 0.2, 0), // where that pivot sits in the scene
  // three-quarter turn to the right, chin well up: matched to the reference's skull, nose,
  // chin and eye positions
  yaw: 0.85, pitch: -0.45, roll: -0.12,
};
/** The near (visible) eye, in model units. */
const EYE_MODEL = new THREE.Vector3(-0.68, 1.6, 2.2);

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ head mesh */

async function loadHead(url: string) {
  const buf = await (await fetch(url)).arrayBuffer();
  const dv = new DataView(buf);
  const n = dv.getUint32(0, true), ni = dv.getUint32(4, true);
  const min = [dv.getFloat32(8, true), dv.getFloat32(12, true), dv.getFloat32(16, true)];
  const sc = dv.getFloat32(20, true);
  const q = new Int16Array(buf, 24, n * 3);
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = min[i % 3] + (q[i] / 32767) * sc;
  const idx = new Uint16Array(buf.slice(24 + n * 6, 24 + n * 6 + ni * 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  // the base mesh is low-poly; one gentle smoothing pass evens its quads without softening the
  // features
  const graph = meshGraph(pos, idx);
  const S = taubin(pos, graph, 1);
  g.setAttribute('position', new THREE.BufferAttribute(S, 3));
  g.userData.graph = graph;
  g.computeVertexNormals();
  return g;
}

/** Vertex neighbours, with seam duplicates (same position, split for UVs) welded together. */
function meshGraph(P: Float32Array, I: Uint16Array) {
  const nv = P.length / 3;
  const weld = new Int32Array(nv), key = new Map<string, number>();
  for (let i = 0; i < nv; i++) {
    const k = `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`;
    const w = key.get(k);
    if (w === undefined) { key.set(k, i); weld[i] = i; } else weld[i] = w;
  }
  const sets: Set<number>[] = Array.from({ length: nv }, () => new Set());
  for (let t = 0; t < I.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = weld[I[t + e]], b = weld[I[t + ((e + 1) % 3)]];
      if (a !== b) { sets[a].add(b); sets[b].add(a); }
    }
  }
  return { weld, nbs: sets.map((s) => Int32Array.from(s)) };
}

/** Taubin smoothing (alternating shrink and inflate passes, so the volume holds). */
function taubin(P: Float32Array, { weld, nbs }: ReturnType<typeof meshGraph>, iters: number) {
  const nv = P.length / 3;
  const S = Float32Array.from(P), T = new Float32Array(P.length);
  for (let it = 0; it < iters * 2; it++) {
    const lam = it % 2 ? -0.53 : 0.5;
    for (let i = 0; i < nv; i++) {
      const nb = nbs[i];
      if (weld[i] !== i || !nb.length) continue;
      let x = 0, y = 0, z = 0;
      for (let j = 0; j < nb.length; j++) { x += S[nb[j] * 3]; y += S[nb[j] * 3 + 1]; z += S[nb[j] * 3 + 2]; }
      const n = nb.length;
      T[i * 3] = S[i * 3] + lam * (x / n - S[i * 3]);
      T[i * 3 + 1] = S[i * 3 + 1] + lam * (y / n - S[i * 3 + 1]);
      T[i * 3 + 2] = S[i * 3 + 2] + lam * (z / n - S[i * 3 + 2]);
    }
    for (let i = 0; i < nv; i++) if (weld[i] === i && nbs[i].length) S.set(T.subarray(i * 3, i * 3 + 3), i * 3);
  }
  for (let i = 0; i < nv; i++) if (weld[i] !== i) S.set(S.subarray(weld[i] * 3, weld[i] * 3 + 3), i * 3);
  return S;
}

/**
 * Relief per vertex: how far the surface stands out from (+) or sinks into (-) a smoothed copy
 * of itself, in [-1, 1], at a fine scale (eyelids, lip line, nostril, ear rim) and a broad one
 * (brow, socket, under the nose and the lip). Taubin smoothing keeps the skull itself near
 * zero, so only the features register.
 */
function relief(P: Float32Array, N: Float32Array, graph: ReturnType<typeof meshGraph>) {
  const nv = P.length / 3;
  return [6, 22].map((iters) => {
    const S = taubin(P, graph, iters), d = new Float32Array(nv), mags: number[] = [];
    for (let i = 0; i < nv; i++) {
      d[i] = (P[i * 3] - S[i * 3]) * N[i * 3] + (P[i * 3 + 1] - S[i * 3 + 1]) * N[i * 3 + 1] + (P[i * 3 + 2] - S[i * 3 + 2]) * N[i * 3 + 2];
    }
    // the smoothing leaves a slight overall bias; centre on the typical surface so the plain
    // skull and cheek sit at zero
    const med = Float32Array.from(d).sort()[Math.floor(nv / 2)];
    for (let i = 0; i < nv; i++) {
      d[i] -= med;
      // scaled by the face's own relief, not the ear's or the eyelids' deeper folds
      if (faceMask(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) > 0.5) mags.push(Math.abs(d[i]));
    }
    mags.sort((x, y) => x - y);
    const q = mags[Math.floor(mags.length * 0.9)] || 1;
    for (let i = 0; i < nv; i++) d[i] = Math.max(-1, Math.min(1, d[i] / q));
    return d;
  });
}

/** How much of the face (rather than skull, ear or neck) a model-space point belongs to. */
const faceMask = (x: number, y: number, z: number) => smooth(0.2, 1.3, z) * smooth(-1.5, -0.5, y) * (1 - smooth(3.0, 4.0, y)) * (1 - smooth(2.4, 3.2, Math.abs(x)));

/**
 * Points on the head surface. Density follows area, raised on the face and along its relief
 * (so the brow, eye, nose, lips, chin, jaw and ear are drawn as fine outlines), lowered on the
 * side facing away from the viewer, and thinned down the neck.
 */
function sampleHead(mesh: THREE.BufferGeometry, count: number, viewDir: THREE.Vector3) {
  const rand = mulberry32(5);
  const P = mesh.attributes.position.array as Float32Array;
  const N = mesh.attributes.normal.array as Float32Array;
  const I = mesh.index!.array as Uint16Array;
  const [fine, broad] = relief(P, N, (mesh.userData.graph ||= meshGraph(P, I)));

  const tris = I.length / 3;
  const cdf = new Float64Array(tris);
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), cr = new THREE.Vector3();
  let total = 0;
  for (let t = 0; t < tris; t++) {
    const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2];
    va.fromArray(P, a * 3); vb.fromArray(P, b * 3); vc.fromArray(P, c * 3);
    cr.subVectors(vb, va).cross(vc.clone().sub(va));
    const area = cr.length() * 0.5;
    cr.normalize();
    const k = (fine[a] + fine[b] + fine[c]) / 3;
    const y = (va.y + vb.y + vc.y) / 3;
    const fm = faceMask((va.x + vb.x + vc.x) / 3, y, (va.z + vb.z + vc.z) / 3);
    const facing = cr.dot(viewDir);
    // the face gets more points than the skull; ridges a few extra, so their lines stay fine
    let w = area * (0.8 + 0.9 * smooth(0.3, 0.9, k)) * (0.6 + 2.0 * fm);
    w *= facing > 0 ? 1 : 0.18; // the far side is mostly hidden anyway
    w *= 0.12 + 0.88 * smooth(-2.2, -0.5, y); // the neck fades out
    total += w; cdf[t] = total;
  }

  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), info = new Float32Array(count * 4), rel2 = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = rand() * total;
    let lo = 0, hi = tris - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < r) lo = m + 1; else hi = m; }
    const a = I[lo * 3], b = I[lo * 3 + 1], c = I[lo * 3 + 2];
    let u = rand(), v = rand();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = P[a * 3 + k] * w + P[b * 3 + k] * u + P[c * 3 + k] * v;
      nor[i * 3 + k] = N[a * 3 + k] * w + N[b * 3 + k] * u + N[c * 3 + k] * v;
    }
    const kk = fine[a] * w + fine[b] * u + fine[c] * v;
    const kb = broad[a] * w + broad[b] * u + broad[c] * v;
    const big = rand() < 0.008;
    const size = big ? 1.4 + rand() * 0.5 : 0.5 + 0.55 * rand() * rand();
    // a few points come loose and drift off the surface, dissolving into the room
    const drift = rand() < 0.035 ? 0.2 + rand() * 1.0 : 0;
    info.set([rand(), size, kk, drift], i * 4);
    rel2[i] = kb;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  g.setAttribute('aBroad', new THREE.BufferAttribute(rel2, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 10);
  return g;
}

/** The depth-only stand-in: the head mesh pulled in a little along its normals. */
function occluder(mesh: THREE.BufferGeometry, inset: number) {
  const g = mesh.clone();
  const P = g.attributes.position.array as Float32Array, N = g.attributes.normal.array as Float32Array;
  for (let i = 0; i < P.length; i++) P[i] -= N[i] * inset;
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false }));
}

/* -------------------------------------------------------------------- ribbons */

/** A control point: position, ribbon half-width, orange amount, sway, eye weight, fray. */
type CP = [x: number, y: number, z: number, width: number, orange: number, sway: number, eye: number, fray: number];
const SAMPLES = 512;

/** Bakes each centreline into float textures, resampled to even spacing along its length. */
function bakeRibbons(paths: CP[][]) {
  const rows = paths.length;
  const tex = [0, 1, 2, 3].map(() => new Float32Array(SAMPLES * rows * 4));
  const Z = new THREE.Vector3(0, 0, 1);
  paths.forEach((cps, r) => {
    const curve = new THREE.CatmullRomCurve3(cps.map((c) => new THREE.Vector3(c[0], c[1], c[2])), false, 'centripetal');
    const M = 2048;
    const pts: THREE.Vector3[] = [], props: number[][] = [], len = [0];
    for (let i = 0; i <= M; i++) {
      const t = i / M;
      pts.push(curve.getPoint(t));
      // props: smooth interpolation between neighbouring control points
      const f = t * (cps.length - 1), i0 = Math.min(cps.length - 2, Math.floor(f)), e = f - i0;
      const s = e * e * (3 - 2 * e);
      props.push([3, 4, 5, 6, 7].map((k) => cps[i0][k] + (cps[i0 + 1][k] - cps[i0][k]) * s));
      if (i) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
    }
    const L = len[M];
    let j = 0;
    const T = new THREE.Vector3(), Nn = new THREE.Vector3(), B = new THREE.Vector3();
    for (let k = 0; k < SAMPLES; k++) {
      const target = (k / (SAMPLES - 1)) * L;
      while (j < M - 1 && len[j + 1] < target) j++;
      const e = (target - len[j]) / Math.max(1e-6, len[j + 1] - len[j]);
      const p = pts[j].clone().lerp(pts[j + 1], e);
      const pr = props[j].map((v, q) => v + (props[j + 1][q] - v) * e);
      T.subVectors(pts[Math.min(M, j + 1)], pts[Math.max(0, j - 1)]).normalize();
      Nn.crossVectors(Z, T).normalize(); // in the picture plane, across the ribbon
      B.crossVectors(T, Nn).normalize(); // toward the viewer
      const o = (r * SAMPLES + k) * 4;
      tex[0].set([p.x, p.y, p.z, pr[0]], o);
      tex[1].set([Nn.x, Nn.y, Nn.z, (k / SAMPLES) * L * 0.55], o); // twist grows with length
      tex[2].set([B.x, B.y, B.z, pr[2]], o);
      tex[3].set([pr[1], pr[3], pr[4], L], o);
    }
  });
  return tex.map((d) => {
    const t = new THREE.DataTexture(d, SAMPLES, rows, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
  });
}

function buildRibbonPoints(spec: [strands: number, points: number, speed: number][]) {
  const rand = mulberry32(11);
  const rib: number[] = [], jit: number[] = [];
  spec.forEach(([strands, points, speed], r) => {
    // Points spread freely across the ribbon (no even lanes, which read as wireframe). About a
    // fifth of them gather into a few loose threads, and the two edges stay the brightest.
    const threads = Array.from({ length: Math.max(2, Math.round(strands / 4)) }, () => rand() * 1.6 - 0.8);
    for (let s = 0; s < strands; s++) {
      const phase = rand();
      for (let p = 0; p < points; p++) {
        const q = rand();
        const v = q < 0.2 ? threads[Math.floor(rand() * threads.length)] + (rand() - 0.5) * 0.05
          : q < 0.38 ? (rand() < 0.5 ? -1 : 1) * (0.9 + 0.1 * rand())
          : rand() * 2 - 1;
        rib.push((p + rand() * 0.7) / points + phase, v, r + speed / 10, rand());
        jit.push((rand() + rand() - 1) * 1.4, (rand() + rand() - 1), (rand() + rand() - 1) * 0.8);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((rib.length / 4) * 3), 3));
  g.setAttribute('aRib', new THREE.Float32BufferAttribute(rib, 4));
  g.setAttribute('aJit', new THREE.Float32BufferAttribute(jit, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 30);
  return g;
}

/** The focal light in the eye: a tight hot core and a thin horizontal streak through it. */
function buildFlare(count: number) {
  const rand = mulberry32(31);
  const g = () => (rand() + rand() + rand() - 1.5) / 1.5;
  const a: number[] = [];
  for (let i = 0; i < count; i++) {
    const streak = rand() < 0.55;
    a.push(streak ? rand() : g() * 0.5, streak ? g() : g(), streak ? 1 : 0, rand());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((a.length / 4) * 3), 3));
  geo.setAttribute('aF', new THREE.Float32BufferAttribute(a, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 30);
  return geo;
}

function buildDust(count: number) {
  const rand = mulberry32(7);
  const pos: number[] = [], info: number[] = [];
  const g = () => (rand() + rand() + rand() - 1.5) / 1.5;
  for (let i = 0; i < count; i++) {
    const near = rand() < 0.65; // most of it hangs around the figure
    if (near) pos.push(g() * 4.5 + 0.8, g() * 3.2 + 0.3, g() * 2.5);
    else pos.push(-11 + rand() * 22, -5 + rand() * 10, -4 + rand() * 6);
    info.push(rand(), 0.6 + rand() * 1.0, rand() < 0.7 ? 1 : 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 30);
  return geo;
}

/* -------------------------------------------------------------------- shaders */

/** Shared pointer response, in world space. `f` comes back for brightening. */
const POINTER_GLSL = /* glsl */ `
  uniform vec2 uMouse;      // NDC
  uniform float uAspect, uPresence, uEnergy, uRadius, uTime;
  uniform vec3 uCamR, uCamU;
  float pointer(inout vec3 wp, vec3 n, float seed, float push) {
    vec4 c = projectionMatrix * viewMatrix * vec4(wp, 1.0);
    vec2 d = (c.xy / c.w - uMouse) * vec2(uAspect, 1.0);
    float r = length(d);
    float f = exp(-r * r / (uRadius * uRadius));
    vec2 dir = d / max(r, 1e-3);
    float e = f * uEnergy * push;
    // part apart in the picture plane, lift off the surface, a little swirl
    wp += (uCamR * dir.x + uCamU * dir.y) * e * 0.32;
    wp += (uCamR * -dir.y + uCamU * dir.x) * e * 0.08 * sin(seed * 31.0);
    wp += n * e * 0.18 * (0.5 + fract(seed * 7.7));
    return f * uPresence;
  }
`;

const POINT_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    // a crisp bright core with only a short falloff, so points read as points, not haze
    float a = (smoothstep(0.5, 0.32, d) * 0.55 + smoothstep(0.3, 0.0, d) * 0.45) * vAlpha;
    if (a < 0.004) discard;
    // past full opacity the colour itself gets hotter, so dense spots burn bright
    gl_FragColor = vec4(vColor * max(1.0, a), min(a, 1.0));
    #include <colorspace_fragment>
  }
`;

const HEAD_VERT = /* glsl */ `
  ${POINTER_GLSL}
  uniform float uPR, uSize, uGain, uBright, uHeadX;
  uniform vec3 uEye, uKey, uWarm, uSpec;
  uniform vec3 uWhite, uSilver, uGrey, uOrange, uAmber;
  attribute vec4 aInfo; // seed, size, fine relief (-1 hollow .. 1 ridge), drift
  attribute float aBroad; // broad relief
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float seed = aInfo.x, t = uTime, drift = aInfo.w;
    vec3 p = position;
    p += normal * 0.006 * sin(t * 0.8 + seed * 40.0);
    vec4 wp4 = modelMatrix * vec4(p, 1.0);
    vec3 wp = wp4.xyz;
    vec3 wn = normalize(mat3(modelMatrix) * normal);
    // loose points drift off the surface and fade as they go
    float life = fract(t * 0.05 * (0.6 + seed) + seed * 3.0);
    wp += (wn * 0.9 + vec3(0.25, 0.35, 0.0)) * drift * life;
    float f = pointer(wp, wn, seed, 1.0);

    vec4 mv = viewMatrix * vec4(wp, 1.0);
    gl_Position = projectionMatrix * mv;

    // Two lights: cool white from the upper left (skull, brow, ear), signal orange from the
    // front right where the ribbons leave (face, lips, jaw, neck). Surfaces facing neither stay
    // dim, which is what draws the eye socket, the nostril and the line of the lips.
    vec3 V = normalize(cameraPosition - wp);
    float facing = clamp(dot(wn, V), 0.0, 1.0);
    float rim = pow(1.0 - facing, 2.5);
    float lw = pow(clamp(dot(wn, uKey), 0.0, 1.0), 1.4);
    float lo = pow(clamp(dot(wn, uWarm), 0.0, 1.0), 2.6);
    float de = distance(wp, uEye);
    float eyeLight = exp(-de * de / 0.8);
    // orange takes the whole front of the face (brow, nose, lips, chin, throat); the skull and
    // the ear stay white
    float front = smoothstep(uHeadX - 1.1, uHeadX + 0.5, wp.x);
    float warm = clamp(max(lo * 1.2 / (lw + lo * 1.2 + 0.12), front) + eyeLight * 0.8 + f * 0.4, 0.0, 1.0);
    warm *= smoothstep(uHeadX - 1.9, uHeadX - 0.7, wp.x);

    // The face reads by its form: a warm key from the front right models the brow, nose, lips
    // and chin; a cool key from the upper left draws the skull; the rim outlines the profile.
    // Broad hollows (socket, under the nose and lip, the ear bowl) sink into shadow, ridges get a
    // fine bright line, and the middle of the face, which looks straight at the viewer, is kept
    // a little darker so those lines carry it.
    float ridge = smoothstep(0.3, 0.9, aInfo.z);
    float hollow = smoothstep(0.1, 0.75, -aBroad);
    vec3 mp = position;
    float faceM = smoothstep(0.2, 1.3, mp.z) * smoothstep(-1.5, -0.5, mp.y) * (1.0 - smoothstep(3.0, 4.0, mp.y));
    float lit = lo;
    // a glossy highlight from the warm key picks out the nose tip and bridge, the lips, the brow
    // and the point of the chin, the way a sculpted face catches light
    float spec = pow(clamp(dot(wn, normalize(uSpec + V)), 0.0, 1.0), 24.0);
    float a = 0.06 + 0.1 * faceM + 0.4 * lw * (1.0 - faceM) + 2.0 * lo + 1.0 * rim + 2.0 * eyeLight + 2.6 * spec * (0.3 + 0.7 * faceM);
    a *= mix(1.0, 0.6, faceM * pow(facing, 3.0));
    a *= 1.0 - 0.65 * hollow;
    a += ridge * (1.3 * faceM * (0.35 + 0.65 * lo) + 0.35 * (1.0 - faceM));
    // the convex forms (nose, lips, chin, brow, cheekbone) catch the light; flat cheek stays low
    a += 5.0 * faceM * smoothstep(0.0, 0.7, aBroad) * (0.35 + 0.65 * max(lo, facing));
    vec3 cool = mix(uSilver, uWhite, lw);
    vec3 hot = mix(uOrange, uAmber, eyeLight * 0.6 + 0.35 * lit * fract(seed * 5.3));
    vColor = mix(cool, hot, warm);
    vColor = mix(vColor, vec3(1.0, 0.85, 0.66), exp(-de * de / 0.05) * 0.7); // white-hot at the eye

    a *= 0.82 + 0.18 * fract(seed * 91.7);               // natural variation
    a *= 0.9 + 0.1 * sin(t * (0.6 + seed) + seed * 50.0); // twinkle
    a *= smoothstep(-1.9, -0.4, position.y) * 0.95 + 0.05; // the neck fades out
    a *= 1.0 - life * step(0.001, drift);
    a *= (1.0 + f * 0.9) * uGain * uBright;
    float size = uSize * aInfo.y * uPR / -mv.z;
    if (size < 1.1) { a *= size / 1.1; size = 1.1; }
    gl_PointSize = size;
    vAlpha = a;
  }
`;

const RIBBON_VERT = /* glsl */ `
  ${POINTER_GLSL}
  uniform float uPR, uSize, uGain, uBright;
  uniform sampler2D tPos, tFrame, tSide, tProp;
  uniform float uRows;
  uniform vec3 uEyeShift, uEye, uHeadC;
  uniform vec3 uWhite, uSilver, uOrange, uAmber;
  attribute vec4 aRib; // s, v (across), row + speed/10, seed
  attribute vec3 aJit;
  varying vec3 vColor;
  varying float vAlpha;
  vec4 fetch(sampler2D tx, float s, float row) {
    float x = s * ${SAMPLES - 1}.0;
    float i0 = floor(x);
    float y = (row + 0.5) / uRows;
    vec4 a = texture2D(tx, vec2((i0 + 0.5) / ${SAMPLES}.0, y));
    vec4 b = texture2D(tx, vec2((min(i0 + 1.0, ${SAMPLES - 1}.0) + 0.5) / ${SAMPLES}.0, y));
    return mix(a, b, x - i0);
  }
  void main() {
    float row = floor(aRib.z), speed = fract(aRib.z) * 10.0;
    float seed = aRib.w, v = aRib.y, t = uTime;
    float s = fract(aRib.x + t * 0.0045 * speed);
    vec4 P = fetch(tPos, s, row);   // centre, half-width
    vec4 F = fetch(tFrame, s, row); // across, twist
    vec4 S = fetch(tSide, s, row);  // toward viewer, sway
    vec4 K = fetch(tProp, s, row);  // orange, eye weight, fray, length
    float th = F.w + row * 1.7 + t * 0.12;
    vec3 p = P.xyz + (F.xyz * cos(th) + S.xyz * sin(th)) * v * P.w;
    // slow sway, none where the ribbons are pinned (the pinch and the eye)
    p += (F.xyz * sin(s * 17.0 - t * 0.45 + row * 1.3) + S.xyz * 0.7 * cos(s * 11.0 + t * 0.33 + row * 2.1)) * S.w;
    p += aJit * K.z;
    p += 0.008 * vec3(sin(t * 0.7 + seed * 30.0), cos(t * 0.6 + seed * 20.0), 0.0);
    p += uEyeShift * K.y;
    vec4 wp4 = modelMatrix * vec4(p, 1.0);
    vec3 wp = wp4.xyz;
    float f = pointer(wp, S.xyz, seed, 0.8);
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    gl_Position = projectionMatrix * mv;

    float k = K.x;
    float edge = pow(abs(v), 6.0);
    vec3 cool = mix(uSilver, uWhite, 0.4 + 0.6 * edge);
    vec3 warm = mix(uOrange, uAmber, 0.2 * fract(seed * 7.1) + 0.4 * K.y + 0.15 * edge);
    vColor = mix(cool, warm, k);
    float ends = smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.95, 1.0, s));
    float a = (0.3 + 1.7 * edge) * ends;
    a *= 0.62 + 0.38 * fract(seed * 53.1);
    a *= 0.75 + 0.25 * sin(t * 1.1 + seed * 40.0);
    a *= 1.0 + 0.8 * K.y; // brighter where it runs through the eye
    a *= 1.0 + 0.7 * k * (1.0 - step(5.0, row)) + 0.15 * step(5.0, row); // orange glows hotter; the single wave stays even
    // where the strands cross in front of the face they thin out, so the face stays readable;
    // they only burn again as they reach the eye
    float overHead = (1.0 - smoothstep(1.3, 2.3, distance(wp.xy, uHeadC.xy))) * step(0.0, wp.z - uHeadC.z);
    float de = distance(wp, uEye);
    a *= 1.0 - 0.55 * overHead * (1.0 - exp(-de * de / 0.25));
    float spark = step(0.975, fract(seed * 71.3));
    a *= 1.0 + 1.5 * spark;
    a *= (1.0 + f * 0.9 * k) * uGain * uBright;
    float size = uSize * (0.55 + 0.6 * fract(seed * 13.7)) * (1.0 + 0.25 * k) * (1.0 + 0.45 * edge + 0.9 * spark) * uPR / -mv.z;
    if (size < 1.1) { a *= size / 1.1; size = 1.1; }
    gl_PointSize = size;
    vAlpha = a;
  }
`;

const FLARE_VERT = /* glsl */ `
  uniform float uPR, uSize, uGain, uBright, uTime;
  uniform vec3 uEye, uDir;
  uniform vec3 uWhite, uOrange, uAmber;
  attribute vec4 aF; // along (streak: 0..1 / core: gaussian), across, streak?, seed
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float seed = aF.w, t = uTime;
    vec3 up = vec3(0.0, 1.0, 0.0);
    vec3 p;
    float a, heat;
    if (aF.z > 0.5) {
      // energy travelling through the eye: points run left to right along a thin line
      float u = fract(aF.x + t * 0.11 * (0.6 + 0.8 * fract(seed * 3.3)));
      float x = mix(-1.6, 2.4, u);
      p = uEye + uDir * x + up * aF.y * 0.045 * (1.0 + abs(x) * 0.6);
      heat = exp(-x * x / 0.35);
      a = (0.45 + 1.6 * heat) * smoothstep(0.0, 0.2, u) * (1.0 - smoothstep(0.75, 1.0, u));
    } else {
      p = uEye + uDir * aF.x * 0.9 + up * aF.y * 0.26 + vec3(0.0, 0.0, 0.05);
      float r2 = aF.x * aF.x + aF.y * aF.y;
      heat = exp(-r2 * 6.0);
      a = 0.35 + 1.4 * heat;
    }
    a *= 0.8 + 0.2 * sin(t * 2.3 + seed * 70.0);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vColor = mix(uOrange, mix(uAmber, uWhite, smoothstep(0.55, 1.0, heat)), heat);
    float size = uSize * (0.5 + 0.6 * fract(seed * 11.3)) * uPR / -mv.z;
    if (size < 1.1) { a *= size / 1.1; size = 1.1; }
    gl_PointSize = size;
    vAlpha = a * uGain * uBright;
  }
`;

const DUST_VERT = /* glsl */ `
  uniform float uPR, uSize, uGain, uBright, uTime;
  uniform vec3 uSilver, uOrange;
  attribute vec3 aInfo; // seed, size, orange?
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float seed = aInfo.x, t = uTime;
    vec3 p = position;
    p += vec3(sin(t * 0.05 + seed * 9.0) * 0.5, sin(t * 0.07 + seed * 17.0) * 0.35 + t * 0.0, 0.0);
    p += 0.02 * vec3(sin(t * 0.5 + seed * 21.0), cos(t * 0.43 + seed * 37.0), 0.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float a = (aInfo.z > 0.5 ? 0.75 : 0.4) * (0.6 + 0.4 * sin(t * (0.5 + seed * 1.5) + seed * 40.0)) * uGain * uBright;
    float size = uSize * aInfo.y * uPR / -mv.z;
    if (size < 1.1) { a *= size / 1.1; size = 1.1; }
    gl_PointSize = size;
    vColor = aInfo.z > 0.5 ? uOrange : uSilver;
    vAlpha = a;
  }
`;

/* ---------------------------------------------------------------------- mount */

export async function mountVision(host: HTMLElement, { reduce, progress }: Opts) {
  const coarse = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const w0 = host.clientWidth || window.innerWidth;
  const tier = coarse || w0 < 700 ? 0.4 : w0 < 1100 ? 0.7 : 1;
  const useBloom = !coarse && w0 >= 900;

  const meshP = loadHead('/models/head.bin');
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

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.bg);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(15));
  const group = new THREE.Group();
  scene.add(group);

  /* ---- head */
  const headPivot = new THREE.Group();
  headPivot.position.copy(HEAD.pos);
  headPivot.rotation.order = 'YXZ';
  const headInner = new THREE.Group();
  headInner.scale.setScalar(HEAD.scale);
  headInner.position.copy(HEAD.center).multiplyScalar(-HEAD.scale);
  headPivot.add(headInner);
  group.add(headPivot);
  const setHeadTurn = (yaw: number, pitch: number) => {
    headPivot.rotation.set(HEAD.pitch + pitch, HEAD.yaw + yaw, HEAD.roll);
    headPivot.updateMatrixWorld(true);
  };
  setHeadTurn(0, 0);
  const eyeRest = EYE_MODEL.clone().applyMatrix4(headInner.matrixWorld); // group space (group is at identity here)
  // the viewer's direction, in the head model's own frame
  const viewDirModel = new THREE.Vector3(0, 0, 1).applyQuaternion(headPivot.quaternion.clone().invert());

  let mesh: THREE.BufferGeometry;
  try { mesh = await meshP; } catch { renderer.dispose(); return null; }
  host.appendChild(renderer.domElement);

  const shared = {
    uTime: { value: 0 },
    uPR: { value: pr },
    uGain: { value: 1 / Math.sqrt(tier) },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uAspect: { value: 1 },
    uPresence: { value: 0 },
    uEnergy: { value: 0 },
    uRadius: { value: 0.22 },
    uCamR: { value: new THREE.Vector3(1, 0, 0) },
    uCamU: { value: new THREE.Vector3(0, 1, 0) },
    uWhite: { value: new THREE.Color(COLORS.white) },
    uSilver: { value: new THREE.Color(COLORS.silver) },
    uGrey: { value: new THREE.Color(COLORS.grey) },
    uOrange: { value: new THREE.Color(COLORS.signal) },
    uAmber: { value: new THREE.Color(COLORS.amber) },
  };
  const pointsMat = (vertexShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
    vertexShader, fragmentShader: POINT_FRAG, uniforms: { ...shared, ...uniforms },
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
  });
  const disposables: { dispose(): void }[] = [mesh];

  const occ = occluder(mesh, 0.06);
  occ.renderOrder = -1;
  headInner.add(occ);
  disposables.push(occ.geometry, occ.material as THREE.Material);

  const eyeU = { value: eyeRest.clone() };
  const headGeo = sampleHead(mesh, Math.round(160000 * tier), viewDirModel);
  const headMat = pointsMat(HEAD_VERT, {
    uSize: { value: 11 },
    uBright: { value: 0.95 },
    uHeadX: { value: HEAD.pos.x },
    uEye: eyeU,
    uKey: { value: new THREE.Vector3(-0.7, 0.55, 0.45).normalize() },
    uWarm: { value: new THREE.Vector3(0.95, 0.12, 0.32).normalize() },
    uSpec: { value: new THREE.Vector3(0.8, 0.35, 0.5).normalize() },
  });
  const headPts = new THREE.Points(headGeo, headMat);
  headPts.frustumCulled = false;
  headInner.add(headPts);
  disposables.push(headGeo, headMat);

  /* ---- ribbons: white from the left into a bright pinch behind the head, a fan across the
     temple into the eye, then orange out past the bridge of the nose to the right. Placed on
     the reference artwork's coordinates; the eye end follows the eye itself. */
  const ex = eyeRest.x, ey = eyeRest.y, ez = eyeRest.z + 0.15;
  const pin: [number, number, number] = [-2.1, 0.0, 1.7];
  // [x, y, z, half-width, orange, sway, eye, fray]
  const mid = (dy: number, dz: number): CP[] => [
    [pin[0], pin[1], pin[2], 0.025, 0.0, 0.0, 0.0, 0.0],
    [-0.9, 0.55 + dy, 2.5 + dz, 0.15, 0.3, 0.0, 0.2, 0.0],
    [ex - 0.3, ey - 0.02, ez + 0.25, 0.07, 0.85, 0.0, 0.9, 0.0],
    [ex + 0.35, ey + 0.08, ez + 0.15, 0.05, 1.0, 0.0, 1.0, 0.0],
    [2.3, 1.55 + dy * 0.5, 1.5, 0.12, 1.0, 0.02, 0.5, 0.0],
  ];
  const left = (pts: [number, number, number, number][]): CP[] => pts.map(([x, y, z, w], i) => [x, y, z, w, 0, i === pts.length - 1 ? 0.05 : 0.18, 0, i === 0 ? 0.5 : 0.0]);
  // White in: several ribbons from the left gather into the pinch and run into the eye, where
  // they end. One vision out: a single orange wave leaves the eye and rolls away to the right.
  const into = (pts: [number, number, number, number][], dy: number, dz: number): CP[] => [...left(pts), ...mid(dy, dz).slice(0, 4)];
  const paths: CP[][] = [
    into([[-11, -0.4, -1, 0.9], [-7.6, 0.2, 0, 0.55], [-5.5, 1.25, 0.5, 0.42], [-3.6, 0.5, 1.0, 0.2]], 0.15, 0.1),
    into([[-11, -2.5, -0.5, 1.0], [-7.6, -1.2, 0.3, 0.6], [-6.0, -1.9, 0.8, 0.45], [-4.0, -0.8, 1.2, 0.22]], -0.05, 0.2),
    into([[-11, -3.2, 0.5, 0.8], [-8, -2.6, 0, 0.6], [-5.5, -2.2, -0.4, 0.45], [-3.5, -0.9, 1.0, 0.2]], 0.3, 0.0),
    into([[-11, 0.9, 0.3, 0.7], [-8.6, -0.6, 0.5, 0.5], [-6.5, -0.2, -0.5, 0.4], [-4.5, 0.3, 1.0, 0.2]], -0.2, 0.3),
    [[-11, -1.4, -0.5, 0.8, 0, 0.18, 0, 0.5], [-7.5, -0.5, 0.2, 0.5, 0, 0.18, 0, 0], [-4.6, -0.9, 0.9, 0.3, 0, 0.12, 0, 0],
      ...mid(0.05, 0.15).slice(0, 4)],
    // the one orange wave: born thin in the eye, it opens into a broad twisting ribbon that
    // rolls away to the right in long, calm swells, rising a little as it goes
    [[ex + 0.15, ey + 0.04, ez + 0.12, 0.03, 1, 0.0, 1.0, 0.0],
      [2.2, 1.6, 1.45, 0.12, 1, 0.0, 0.6, 0.0],
      [4.2, 2.3, 0.9, 0.4, 1, 0.06, 0.0, 0.0],
      [6.8, 1.6, 0.3, 0.68, 1, 0.1, 0, 0.0],
      [9.4, 2.45, -0.2, 0.86, 1, 0.12, 0, 0.1],
      [12.4, 2.0, -0.5, 0.95, 1, 0.12, 0, 0.5]],
  ];
  const ribTex = bakeRibbons(paths);
  const rt = Math.sqrt(tier);
  // the white ribbons stop at the eye, so they need fewer points; the orange wave gets the most,
  // for a dense, crisp ribbon
  const ribGeo = buildRibbonPoints([
    [Math.round(16 * rt), Math.round(1500 * rt), 1.0],
    [Math.round(14 * rt), Math.round(1400 * rt), 0.85],
    [Math.round(12 * rt), Math.round(1350 * rt), 1.15],
    [Math.round(10 * rt), Math.round(1250 * rt), 0.95],
    [Math.round(10 * rt), Math.round(1200 * rt), 0.9],
    [Math.round(32 * rt), Math.round(2300 * rt), 0.8],
  ]);
  const ribMat = pointsMat(RIBBON_VERT, {
    uSize: { value: 11 },
    uBright: { value: 0.8 },
    tPos: { value: ribTex[0] }, tFrame: { value: ribTex[1] }, tSide: { value: ribTex[2] }, tProp: { value: ribTex[3] },
    uRows: { value: paths.length },
    uEyeShift: { value: new THREE.Vector3() },
    uEye: eyeU,
    uHeadC: { value: HEAD.pos.clone().add(new THREE.Vector3(0.3, -0.2, 0)) },
  });
  const ribPts = new THREE.Points(ribGeo, ribMat);
  ribPts.frustumCulled = false;
  group.add(ribPts);
  disposables.push(ribGeo, ribMat, ...ribTex);

  /* ---- the eye's focal light */
  const flareGeo = buildFlare(Math.round(4200 * rt));
  const flareMat = pointsMat(FLARE_VERT, {
    uSize: { value: 10 },
    uBright: { value: 0.6 },
    uEye: eyeU,
    uDir: { value: new THREE.Vector3(1, 0.12, -0.1).normalize() },
  });
  const flarePts = new THREE.Points(flareGeo, flareMat);
  flarePts.frustumCulled = false;
  group.add(flarePts);
  disposables.push(flareGeo, flareMat);

  const dustGeo = buildDust(Math.round(2800 * tier));
  const dustMat = pointsMat(DUST_VERT, { uSize: { value: 30 }, uBright: { value: 0.6 } });
  const dustPts = new THREE.Points(dustGeo, dustMat);
  dustPts.frustumCulled = false;
  group.add(dustPts);
  disposables.push(dustGeo, dustMat);


  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  if (useBloom) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    composer.setPixelRatio(pr);
    composer.addPass(new RenderPass(scene, camera));
    // restrained: only the hottest spots (pinch, eye) get a halo
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.24, 0.15, 0.6);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  /* ---- framing: as much of the artwork's width as fits, the head never cropped */
  // The About section slides up over this band once it reaches the top of the screen
  // (About.astro: margin-top -130svh, -145svh at 760px and below), so only the band's top 70%
  // (55% on phones) is ever seen whole. The artwork is framed into that window: on a wide
  // screen the window is about the reference's 2.4:1 shape and shows all of it; narrower
  // windows keep its full height, or on portrait screens the head across the width.
  const framing = (aspect: number) => {
    const vis = host.clientWidth <= 760 ? 0.55 : 0.7;
    const visAspect = aspect / vis;
    const halfHv = Math.max(4.2, 4.3 / visAspect);
    const halfH = halfHv / vis;
    const yc = visAspect >= 1.3 ? 0 : 0.6;
    return { dist: halfH / tanHalf, cy: yc - halfH * (1 - vis), halfH };
  };
  let view = framing(1);
  const REF_DIST = (4.2 / 0.7) / tanHalf; // point sizes are tuned at this distance
  // base point sizes (world-scaled; about 1-1.5 px at the reference distance on a 1x screen)
  const sizes: [THREE.ShaderMaterial, number][] = [[headMat, 25], [ribMat, 30], [flareMat, 28], [dustMat, 30]];
  const layout = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    shared.uAspect.value = camera.aspect;
    view = framing(camera.aspect);
    const k = Math.pow(view.dist / REF_DIST, 0.6);
    sizes.forEach(([m, s]) => (m.uniforms.uSize.value = s * k));
    render();
  };

  /* ---- pointer */
  const target = { x: 0, y: 0, presence: 0 };
  const cur = { x: 0, y: 0, mx: 0, my: 0, presence: 0, energy: 0 };
  let lastMove = { x: 0, y: 0 }, impulse = 0;
  const interactive = !reduce && !coarse;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = host.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    // the head follows the cursor anywhere on the page, like the reference
    target.x = Math.max(-1, Math.min(1, nx));
    target.y = Math.max(-1, Math.min(1, ny));
    target.presence = inside ? 1 : 0;
    if (inside) {
      const d = Math.hypot(e.clientX - lastMove.x, e.clientY - lastMove.y);
      impulse += Math.min(d, 80) / 260;
      if (cur.presence < 0.05) { cur.mx = nx; cur.my = -ny; }
    }
    lastMove = { x: e.clientX, y: e.clientY };
  };
  const onLeave = () => { target.presence = 0; target.x = 0; target.y = 0; };
  if (interactive) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
  }

  const camR = new THREE.Vector3(), camU = new THREE.Vector3();
  const eyeNow = new THREE.Vector3();
  let time = reduce ? 6 : 0;
  let last = performance.now();
  function render() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduce) time += dt;
    const damp = (k: number) => 1 - Math.exp(-dt * k);
    // turn toward the cursor quickly (~0.35 s), ease back slowly (~1.1 s) once it leaves
    const follow = damp(target.presence > 0 ? 7 : 2.6);
    cur.x += (target.x - cur.x) * follow;
    cur.y += (target.y - cur.y) * follow;
    cur.presence += (target.presence - cur.presence) * damp(target.presence > cur.presence ? 5 : 1.6);
    cur.mx += (target.x - cur.mx) * damp(9);
    cur.my += (-target.y - cur.my) * damp(9);
    // movement energy: builds while the mouse moves, settles within about a second of stopping
    cur.energy = Math.min(1, cur.energy * Math.exp(-dt * 1.6) + impulse);
    impulse = 0;

    shared.uTime.value = time;
    shared.uMouse.value.set(cur.mx, cur.my);
    shared.uPresence.value = cur.presence;
    shared.uEnergy.value = cur.energy * cur.presence;

    const sway = reduce ? 0 : Math.sin(time * 0.31) * 0.025;
    setHeadTurn(cur.x * 0.16 + sway, cur.y * 0.07 + Math.sin(time * 0.23) * 0.012);
    headPivot.position.y = HEAD.pos.y + Math.sin(time * 0.4) * 0.03;
    headPivot.updateMatrixWorld(true);
    eyeNow.copy(EYE_MODEL).applyMatrix4(headInner.matrixWorld);
    // group is the identity, so world space is the ribbons' space
    eyeU.value.copy(eyeNow);
    ribMat.uniforms.uEyeShift.value.subVectors(eyeNow, eyeRest);

    const p = reduce ? 0 : Math.min(1, Math.max(0, progress.get()));
    camera.position.set(cur.x * 0.25, view.cy - cur.y * 0.12, view.dist * (1 - 0.06 * p));
    camera.lookAt(0, view.cy, 0);
    camera.updateMatrixWorld();
    camR.setFromMatrixColumn(camera.matrixWorld, 0);
    camU.setFromMatrixColumn(camera.matrixWorld, 1);
    shared.uCamR.value.copy(camR);
    shared.uCamU.value.copy(camU);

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
    disposables.forEach((d) => d.dispose());
    bloom?.dispose(); composer?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

export const canWebGL = () => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
};

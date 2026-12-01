import * as THREE from 'three';
import type { MotionValue } from 'motion';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Hero: a faceless head-and-shoulders bust made only of luminous points, with particle
 * ribbons flowing around the neck from silver (left) into signal orange (right).
 *
 * The bust is a procedural signed-distance sculpture. Points are sampled on its surface
 * (each keeps its surface normal), so brightness can follow a fresnel term: bright along
 * the silhouette, faint dust across the face. Hair is thousands of tiny point loops.
 * All motion (idle float, twinkle, escaping dust, ribbon flow, pointer deformation and
 * head turn) runs in vertex shaders against the stored rest positions, so particles
 * always settle back where they started.
 */

type Opts = { reduce: boolean; progress: MotionValue<number> };

const COLORS = {
  bg: '#0b0c10',
  white: '#f2f2f2',
  silver: '#bfc3cc',
  signal: '#ff4a1c',
};

/* ------------------------------------------------------------ sculpture SDF */

const ell = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2 + (pz / rz) ** 2);
  const k1 = Math.sqrt((px / (rx * rx)) ** 2 + (py / (ry * ry)) ** 2 + (pz / (rz * rz)) ** 2);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
const cap = (x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number) => {
  const pax = x - ax, pay = y - ay, paz = z - az, bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = Math.min(1, Math.max(0, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r;
};
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

// Head pivot for the subtle head turn (shared by the shader and the occluders).
const PIVOT = new THREE.Vector3(0, 0.55, -0.1);

const PARTS = {
  cranium: [0, 1.78, -0.08, 0.8, 0.92, 0.92],
  face: [0, 1.28, 0.12, 0.64, 0.84, 0.74],
  jaw: [0, 0.86, 0.24, 0.4, 0.3, 0.44],
  chest: [0, -2.1, 0.02, 2.35, 1.25, 0.82],
  deltoid: [2.55, -1.8, -0.02, 0.72, 0.85, 0.7],
} as const;

function bust(x: number, y: number, z: number) {
  const ax = Math.abs(x);
  let head = smin(ell(x, y, z, ...PARTS.cranium), ell(x, y, z, ...PARTS.face), 0.3);
  head = smin(head, ell(x, y, z, ...PARTS.jaw), 0.25);
  head = smin(head, ell(x, y, z, 0, 1.62, 0.66, 0.5, 0.12, 0.18), 0.12); // brow, very soft
  head = smin(head, ell(x, y, z, 0, 1.36, 0.84, 0.085, 0.19, 0.1), 0.08); // hint of a nose
  head = smin(head, ell(ax, y, z, 0.78, 1.4, -0.04, 0.09, 0.25, 0.16), 0.06); // ears
  let body = cap(x, y, z, 0, 1.0, -0.14, 0, -0.6, -0.1, 0.42); // neck
  body = smin(body, cap(ax, y, z, 0, -0.3, -0.2, 2.3, -1.25, -0.15, 0.45), 0.6); // trapezius
  body = smin(body, ell(ax, y, z, ...PARTS.deltoid), 0.45);
  body = smin(body, ell(x, y, z, ...PARTS.chest), 0.55);
  return smin(head, body, 0.22);
}

/** Short hair: covers the cranium above a hairline that rises toward the forehead. */
const isHair = (y: number, z: number) => y > 1.0 && y > 1.62 + 0.55 * (z + 0.08);

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildBust(bodyCount: number, curlCount: number, dustCount: number, yMin: number) {
  const rand = mulberry32(7);
  const pos: number[] = [], nor: number[] = [], info: number[] = [], col: number[] = [];
  const hair: number[] = [];
  const white = new THREE.Color(COLORS.white), silver = new THREE.Color(COLORS.silver);
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, size: number, kind: number, drift: number, c: THREE.Color) => {
    pos.push(x, y, z); nor.push(nx, ny, nz); info.push(rand(), size, kind, drift); col.push(c.r, c.g, c.b);
  };

  // Surface sampling: uniform points near the surface, projected onto it by the SDF gradient.
  const e = 0.0015;
  const grad = (x: number, y: number, z: number, out: number[]) => {
    const a = bust(x + e, y - e, z - e), b = bust(x - e, y - e, z + e), c = bust(x - e, y + e, z - e), d = bust(x + e, y + e, z + e);
    const gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d;
    const l = Math.hypot(gx, gy, gz) || 1;
    out[0] = gx / l; out[1] = gy / l; out[2] = gz / l;
  };
  const n = [0, 0, 0];
  let body = 0, guard = 0;
  while (body < bodyCount && guard++ < bodyCount * 60) {
    let x = -3.4 + rand() * 6.8, y = yMin + rand() * (2.85 - yMin), z = -1.15 + rand() * 2.35;
    let d = bust(x, y, z);
    if (Math.abs(d) > 0.12) continue;
    for (let k = 0; k < 3; k++) {
      grad(x, y, z, n);
      x -= d * n[0]; y -= d * n[1]; z -= d * n[2];
      d = bust(x, y, z);
    }
    grad(x, y, z, n);
    if (y < yMin) continue;
    const onHair = isHair(y, z);
    if (onHair) { hair.push(x, y, z, n[0], n[1], n[2]); if (rand() > 0.22) continue; }
    if (n[2] < -0.3) continue; // hidden behind the bust anyway
    if (y > 0.55 && n[2] > 0.6 && !onHair && rand() < 0.4) continue; // softer face
    const j = (rand() - 0.5) * 0.03;
    const drift = rand() < 0.025 ? 0.5 + rand() * 0.7 : 0;
    push(x + n[0] * j, y + n[1] * j, z + n[2] * j, n[0], n[1], n[2], 0.55 + rand() * 0.75 + (rand() < 0.03 ? 0.6 : 0), 0, drift, rand() < 0.55 ? white : silver);
    body++;
  }

  // Hair: small standing loops of points over the scalp, so the outline reads as curls.
  const hairN = hair.length / 6;
  if (hairN) {
    const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), nn = new THREE.Vector3(), rv = new THREE.Vector3();
    for (let c = 0; c < curlCount; c++) {
      const h = Math.floor(rand() * hairN) * 6;
      nn.set(hair[h + 3], hair[h + 4], hair[h + 5]);
      if (nn.z < -0.45) { c--; if (rand() < 0.002) break; continue; }
      rv.set(rand() - 0.5, rand() - 0.5, rand() - 0.5);
      t1.crossVectors(nn, rv).normalize();
      t2.crossVectors(nn, t1);
      const r = 0.04 + rand() * 0.045;
      const lift = 0.025 + rand() * 0.09 + r * 0.6;
      const cx = hair[h] + nn.x * lift, cy = hair[h + 1] + nn.y * lift, cz = hair[h + 2] + nn.z * lift;
      const m = 18 + Math.floor(rand() * 10);
      const a0 = rand() * Math.PI * 2;
      for (let i = 0; i < m; i++) {
        const a = a0 + (i / m) * Math.PI * 2 * (0.85 + rand() * 0.2);
        const ca = Math.cos(a), sa = Math.sin(a), s = (i / m - 0.5) * 0.03;
        const px = cx + r * (ca * nn.x + sa * t1.x) + t2.x * s + (rand() - 0.5) * 0.008;
        const py = cy + r * (ca * nn.y + sa * t1.y) + t2.y * s + (rand() - 0.5) * 0.008;
        const pz = cz + r * (ca * nn.z + sa * t1.z) + t2.z * s + (rand() - 0.5) * 0.008;
        const ox = nn.x + 0.6 * (ca * nn.x + sa * t1.x), oy = nn.y + 0.6 * (ca * nn.y + sa * t1.y), oz = nn.z + 0.6 * (ca * nn.z + sa * t1.z);
        const ol = Math.hypot(ox, oy, oz) || 1;
        push(px, py, pz, ox / ol, oy / ol, oz / ol, 0.6 + rand() * 0.6, 1, 0, rand() < 0.7 ? white : silver);
      }
    }
  }

  // A little ambient dust in the room, for depth.
  for (let i = 0; i < dustCount; i++) {
    push(-7 + rand() * 14, -2.5 + rand() * 7, -4 + rand() * 5.5, 0, 0, 1, 0.8 + rand() * 1.1, 2, 0, silver);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aNormal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4));
  g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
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
    p.xy += dir * f * 0.22 + vec2(-dir.y, dir.x) * f * 0.05 * sin(uTime * 1.3 + seed * 6.0);
    p += n * f * 0.07;
    p += 0.02 * f * vec3(sin(uTime * 4.0 + seed * 50.0), cos(uTime * 3.6 + seed * 70.0), sin(uTime * 3.1 + seed * 90.0));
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

const BUST_VERT = /* glsl */ `
  ${POINTER_GLSL}
  uniform float uPR, uSize, uHover, uGain;
  uniform vec2 uRot;
  uniform vec3 uPivot, uWarm;
  attribute vec3 aNormal;
  attribute vec4 aInfo;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;
  mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
  void main() {
    float seed = aInfo.x, kind = aInfo.z, drift = aInfo.w, t = uTime;
    vec3 p = position, n = aNormal;
    if (kind < 1.5) {
      float w = smoothstep(0.35, 1.15, p.y);
      mat3 R = rotY(uRot.x * w) * rotX(uRot.y * w);
      p = uPivot + R * (p - uPivot);
      n = R * n;
    }
    p += 0.01 * vec3(sin(t * 0.5 + seed * 21.0), cos(t * 0.43 + seed * 37.0), sin(t * 0.37 + seed * 13.0));
    if (kind > 1.5) p += vec3(sin(t * 0.05 + seed * 9.0) * 0.6, sin(t * 0.07 + seed * 17.0) * 0.4, 0.0);
    float esc = 0.0;
    if (drift > 0.0) {
      esc = pow(max(0.0, sin(t * 0.18 + seed * 61.0)), 8.0);
      p += (n * 0.55 + vec3(0.15, 0.25, 0.0)) * esc * drift;
    }
    float f = kind > 1.5 ? 0.0 : pointer(p, n, seed);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vec3 nv = normalize(normalMatrix * n);
    float rim = 1.0 - abs(dot(nv, normalize(-mv.xyz)));
    float a = kind < 0.5 ? 0.035 + 0.95 * pow(rim, 2.6) : kind < 1.5 ? 0.32 + 0.68 * pow(rim, 1.5) : 0.16;
    float tw = 0.72 + 0.28 * sin(t * (0.5 + fract(seed * 7.3) * 1.5) + seed * 40.0);
    a *= tw * (1.0 + uHover * 0.25 + f * 0.6) * (1.0 - esc * 0.6) * uGain;
    if (kind < 1.5) a *= smoothstep(-2.9, -1.7, position.y);
    float size = uSize * aInfo.y * uPR / -mv.z * (1.0 + f * 0.3);
    if (size < 1.2) { a *= size / 1.2; size = 1.2; }
    gl_PointSize = size;
    // Warm light from the orange ribbon catches the right-hand edge.
    vColor = mix(aColor, uWarm, kind < 1.5 ? 0.4 * smoothstep(0.15, 0.9, nv.x) * rim : 0.0);
    vAlpha = a;
  }
`;

const RIBBON_VERT = /* glsl */ `
  ${POINTER_GLSL}
  uniform float uPR, uSize, uHover, uGain;
  uniform vec4 uA[3];
  uniform vec4 uB[3];
  uniform vec3 uWhite, uSilver, uOrange;
  attribute vec4 aRib;
  attribute vec3 aJit;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    int i = int(aRib.z + 0.5);
    vec4 A = uA[i], B = uB[i];
    float t = uTime, seed = aRib.w, v = aRib.y;
    float u = fract(aRib.x + t * 0.004 * B.z);
    float x = mix(-7.5, 8.5, u);
    float y = A.x + 0.55 * tanh(0.5 * x) + 0.3 * sin(0.72 * x - t * 0.2 * B.z + A.z);
    float z = A.y * cos(0.55 * x + 0.15 * sin(t * 0.1 + A.z));
    float th = B.y * x - t * 0.16 * B.z + A.z;
    float width = A.w * (0.3 + 0.7 * sin(3.14159 * clamp(u * 1.1 - 0.05, 0.0, 1.0)));
    vec3 p = vec3(x, y, z) + v * width * vec3(0.0, cos(th), sin(th));
    float spread = 0.01 + 0.6 * pow(1.0 - smoothstep(0.0, 0.3, u), 2.0) + 0.5 * pow(smoothstep(0.72, 1.0, u), 2.0);
    p += aJit * spread;
    p += 0.012 * vec3(0.0, sin(t * 0.6 + seed * 30.0), cos(t * 0.5 + seed * 20.0));
    float f = pointer(p, vec3(0.0, 0.0, 1.0), seed);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float k = smoothstep(B.x - 1.2, B.x + 2.6, x);
    vec3 base = mix(uSilver, uWhite, smoothstep(0.2, 1.0, abs(v)));
    vColor = mix(base, uOrange, k);
    float ends = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.9, 1.0, u));
    float a = (0.12 + 0.75 * pow(abs(v), 6.0)) * ends * (0.8 + 0.6 * k) * B.w;
    a *= (0.7 + 0.3 * sin(t * 0.9 + seed * 40.0)) * (1.0 + f * 0.6 + uHover * 0.15) * uGain;
    float size = uSize * (0.6 + 0.7 * fract(seed * 13.7)) * (1.0 + 0.35 * k) * uPR / -mv.z;
    if (size < 1.2) { a *= size / 1.2; size = 1.2; }
    gl_PointSize = size;
    vAlpha = a;
  }
`;

/* ----------------------------------------------------------------- occluder */

/** Depth-only stand-in for the bust, so ribbon points behind the neck and head are hidden. */
function buildOccluder() {
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false });
  const sphere = new THREE.SphereGeometry(1, 32, 20);
  const S = 0.92;
  const root = new THREE.Group();
  const head = new THREE.Group();
  head.position.copy(PIVOT);
  head.rotation.order = 'YXZ';
  root.add(head);
  const ellipsoid = (parent: THREE.Object3D, [cx, cy, cz, rx, ry, rz]: readonly number[], offset?: THREE.Vector3) => {
    const m = new THREE.Mesh(sphere, mat);
    m.position.set(cx, cy, cz);
    if (offset) m.position.sub(offset);
    m.scale.set(rx * S, ry * S, rz * S);
    parent.add(m);
  };
  const capsule = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r * S, len, 6, 16), mat);
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    root.add(m);
  };
  ellipsoid(head, PARTS.cranium, PIVOT);
  ellipsoid(head, PARTS.face, PIVOT);
  ellipsoid(head, PARTS.jaw, PIVOT);
  ellipsoid(root, PARTS.chest);
  const [dx, ...rest] = PARTS.deltoid;
  ellipsoid(root, [dx, ...rest]);
  ellipsoid(root, [-dx, ...rest]);
  capsule(new THREE.Vector3(0, 1.0, -0.14), new THREE.Vector3(0, -0.6, -0.1), 0.42);
  capsule(new THREE.Vector3(0, -0.3, -0.2), new THREE.Vector3(2.3, -1.25, -0.15), 0.45);
  capsule(new THREE.Vector3(0, -0.3, -0.2), new THREE.Vector3(-2.3, -1.25, -0.15), 0.45);
  root.traverse((o) => { o.renderOrder = -1; });
  return { root, head };
}

/* -------------------------------------------------------------------- mount */

export function mountFigure(host: HTMLElement, { reduce, progress }: Opts) {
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

  // Framing like the reference: head near the top, shoulders cropped by the bottom edge.
  // Narrow screens back the camera off to keep the shoulders in frame, centre on the chest,
  // and let the torso run down to the bottom edge.
  const framing = (aspect: number) => {
    let halfH = 2.45;
    if (halfH * aspect < 2.7) halfH = Math.min(2.7 / aspect, 6.4);
    const top = Math.max(3.3, 0.15 + halfH);
    return { dist: halfH / tanHalf, cy: top - halfH, bottom: top - 2 * halfH };
  };
  // Below the chest the bust dissolves (see uFadeY), so it never needs to go lower than this.
  const yMin = Math.max(-3.3, Math.min(-1.9, framing((host.clientWidth || 1) / (host.clientHeight || 1)).bottom - 0.3));

  const group = new THREE.Group();
  scene.add(group);

  const bustGeo = buildBust(Math.round(62000 * tier), Math.round(1500 * tier), Math.round(700 * tier), yMin);
  const shared = {
    uTime: { value: 0 },
    uPR: { value: pr },
    uMouse: { value: new THREE.Vector3(0, 0, 50) },
    uStrength: { value: 0 },
    uRadius: { value: 0.7 },
    uHover: { value: 0 },
    // Fewer points on smaller tiers: lift each one so the sculpture keeps its brightness.
    uGain: { value: 1 / Math.sqrt(tier) },
  };
  const bustMat = new THREE.ShaderMaterial({
    vertexShader: BUST_VERT,
    fragmentShader: POINT_FRAG,
    uniforms: {
      ...shared,
      uSize: { value: 14 },
      uRot: { value: new THREE.Vector2() },
      uPivot: { value: PIVOT },
      uWarm: { value: new THREE.Color(COLORS.signal) },
    },
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
  });
  const bustPts = new THREE.Points(bustGeo, bustMat);
  bustPts.frustumCulled = false;
  group.add(bustPts);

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
      // A: base y, z wrap (+ in front of the neck, - behind), phase, width
      uA: { value: [new THREE.Vector4(0.15, 1.0, 0.0, 0.62), new THREE.Vector4(0.45, -1.05, 1.9, 0.42), new THREE.Vector4(-0.1, 0.8, 3.6, 0.24)] },
      // B: x where orange begins, twist rate, speed, brightness
      uB: { value: [new THREE.Vector4(0.6, 1.05, 1.0, 1.0), new THREE.Vector4(1.4, 0.8, 0.8, 0.85), new THREE.Vector4(2.4, 1.3, 1.25, 0.7)] },
      uWhite: { value: new THREE.Color(COLORS.white) },
      uSilver: { value: new THREE.Color(COLORS.silver) },
      uOrange: { value: new THREE.Color(COLORS.signal) },
    },
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
  });
  const ribPts = new THREE.Points(ribGeo, ribMat);
  ribPts.frustumCulled = false;
  group.add(ribPts);

  const occ = buildOccluder();
  group.add(occ.root);

  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  if (useBloom) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    composer.setPixelRatio(pr);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.35, 0.08);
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
    bustMat.uniforms.uSize.value = 14 * grow;
    ribMat.uniforms.uSize.value = 13 * grow;
    render();
  };

  /* ---- pointer: projected onto a plane through the bust, in the group's local space */
  const ndc = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.4);
  const inv = new THREE.Matrix4();
  const hit = new THREE.Vector3();
  const target = { x: 0, y: 0, mx: 0, my: 0, strength: 0, hover: 0 };
  const cur = { x: 0, y: 0, mx: 0, my: 0, strength: 0, hover: 0 };
  let pointerKnown = false;
  const interactive = !reduce && !coarse;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = host.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    target.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    target.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    target.strength = inside ? 1 : 0;
    if (!inside) { target.hover = 0; return; }
    ndc.set(target.x, -target.y);
    ray.setFromCamera(ndc, camera);
    inv.copy(group.matrixWorld).invert();
    ray.ray.applyMatrix4(inv);
    if (ray.ray.intersectPlane(plane, hit)) {
      target.mx = hit.x; target.my = hit.y;
      if (!pointerKnown) { cur.mx = hit.x; cur.my = hit.y; pointerKnown = true; }
      target.hover = bust(hit.x, hit.y, 0.2) < 0.2 ? 1 : 0;
    }
  };
  const onLeave = () => { target.strength = 0; target.hover = 0; target.x = 0; target.y = 0; };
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
    cur.hover += (target.hover - cur.hover) * a;

    shared.uTime.value = time;
    shared.uMouse.value.set(cur.mx, cur.my, 0.4);
    shared.uStrength.value = cur.strength;
    shared.uHover.value = cur.hover;
    const yaw = cur.x * 0.2, pitch = cur.y * 0.09;
    (bustMat.uniforms.uRot.value as THREE.Vector2).set(yaw, pitch);
    occ.head.rotation.set(pitch, yaw, 0);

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
    bustGeo.dispose(); ribGeo.dispose(); bustMat.dispose(); ribMat.dispose();
    occ.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    bloom?.dispose(); composer?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

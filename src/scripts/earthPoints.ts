/**
 * The Earth of the Grow section in particles (earth3d.ts with look: 'points'), in the hand of the
 * hero mark (markPoints.ts): ink stippled on paper. The land is dense and dark; the sea is a light
 * grain that thickens only in the shade and toward the outline. The orange studs are small balls
 * of points that grow outward from the first one. Points gather when the globe is first seen,
 * lift off under the pointer, and make way for the headline wherever its words are.
 */
import * as THREE from 'three';
import { PALETTE } from '../styles/palette';

const COMMON = /* glsl */ `
  uniform float uTime, uSize, uLoose, uAspect, uOver;
  uniform vec2 uMouse;
  uniform vec4 uWord[2]; // middle x, y and half width, height of each half of the headline
  float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  // 0 on the words, 1 well clear of them
  float room(vec2 p) {
    float d = 9.0;
    for (int i = 0; i < 2; i++) { vec2 q = abs(p - uWord[i].xy) - uWord[i].zw; d = min(d, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)); }
    return ss(0.0, 0.085, d);
  }
  vec3 stir(vec3 w, vec3 n, vec4 s) {
    vec3 from = normalize(s.yzw - 0.5) * (0.35 + s.x);
    float c = uLoose * (1.0 + s.w);
    w += from * c + vec3(-from.y, from.x, 0.0) * c * 0.6 * sin(c * 2.0 + s.x * 6.0);
    vec4 q = projectionMatrix * viewMatrix * vec4(w, 1.0); // under the pointer they part and lift
    vec2 d = (q.xy / q.w - uMouse) * vec2(uAspect, 1.0);
    float r = length(d), near = exp(-r * r / 0.03) * uOver;
    return w + near * (vec3(d / max(r, 0.001), 0.0) * 0.12 + n * 0.10 * (0.3 + s.y));
  }
`;
const SKIN = /* glsl */ `
  attribute float aL;
  attribute vec4 aS;
  uniform vec3 uInk, uDeep, uGrey, uPale;
  varying vec3 vColor;
  varying float vA;
  ${COMMON}
  void main() {
    vec3 n = normalize(mat3(modelMatrix) * position);
    float stray = pow(aS.x, 16.0) * 0.16;
    vec3 w = stir(n * (1.0 + 0.016 * aL + stray + 0.004 * sin(uTime * (0.7 + aS.y) + aS.z * 40.0)), n, aS);
    vec3 V = normalize(cameraPosition - w), L = normalize(vec3(-3.4, 4.6, 6.0));
    float lit = max(dot(n, L), 0.0), edge = pow(1.0 - max(dot(n, V), 0.0), 3.0);
    float shine = pow(max(dot(reflect(-L, n), V), 0.0), 9.0), light = clamp(lit * 0.55 + shine * 0.5, 0.0, 1.0);
    float free = room(w.xy);
    // the sea keeps only as many points as its shade asks for
    float keep = mix(step(aS.y, 0.17 + 0.50 * pow(1.0 - lit, 1.5) + 1.2 * edge), 1.0, aL) * step(0.001, dot(n, V) + 0.12 + stray * 4.0);
    vColor = mix(mix(uPale, uGrey, clamp(1.0 - lit + edge * 1.4, 0.0, 1.0)), mix(uDeep, uInk, ss(0.0, 0.6, lit)), aL);
    vColor = mix(vColor, uDeep, edge * 0.7);
    float size = mix(mix(0.62, 0.95, clamp(1.0 - lit + edge, 0.0, 1.0)), mix(1.22, 0.80, light), aL) * (0.8 + 0.4 * aS.z) * (1.0 - 0.4 * step(0.02, stray));
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    float px = uSize * size * mix(0.35, 1.0, free);
    vA = min(1.0, px / 1.2) * keep * free * (1.0 - 0.75 * ss(0.0, 1.6, uLoose * aS.x));
    gl_PointSize = max(px, 1.2);
    if (vA < 0.02) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);
  }
`;
const STUD = /* glsl */ `
  attribute vec4 aC; // middle of its ball, and its turn to grow
  attribute float aR;
  attribute vec4 aS;
  uniform float uReach;
  uniform vec3 uInk, uDeep, uPale;
  varying vec3 vColor;
  varying float vA;
  ${COMMON}
  void main() {
    float grow = ss(aC.w - 1.0, aC.w + 5.0, uReach);
    grow *= 1.0 + 0.35 * sin(grow * 3.14159); // each swells a little past its size, then settles
    vec3 n = normalize(position), mid = mat3(modelMatrix) * aC.xyz, up = normalize(mid);
    float stray = pow(aS.x, 7.0) * 1.1;
    vec3 w = stir(mid * 1.018 + n * aR * grow * (1.0 + stray + 0.05 * sin(uTime * (1.0 + aS.y) + aS.z * 40.0)), up, aS);
    float lit = max(dot(n, normalize(vec3(-3.4, 4.6, 6.0))), 0.0), free = room(mid.xy);
    vColor = mix(mix(uDeep, uInk, ss(0.0, 0.45, lit)), uPale, ss(0.8, 1.0, lit) * 0.7);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    float px = uSize * 1.12 * (0.8 + 0.4 * aS.z) * (1.0 - 0.35 * step(0.1, stray));
    vA = min(1.0, grow * 1.6) * free * (1.0 - 0.75 * ss(0.0, 1.6, uLoose * aS.x)) * ss(-0.02, 0.10, up.z);
    gl_PointSize = max(px, 1.2);
    if (vA < 0.02) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);
  }
`;
const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vA;
  void main() {
    float a = smoothstep(0.5, 0.36, length(gl_PointCoord - 0.5)) * vA;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor, a);
    #include <colorspace_fragment>
  }
`;

const GRAIN = 175000;
type Stud = { v: THREE.Vector3; size: number };

/** `height` gives the land, 0..1, under a point of the unit sphere. */
export function makeEarthPoints(globe: THREE.Group, height: (v: THREE.Vector3) => number, studs: Stud[]) {
  const color = (h: string) => ({ value: new THREE.Color(h) }), R = Math.random;
  const word = [new THREE.Vector4(9, 9, 0, 0), new THREE.Vector4(9, 9, 0, 0)];
  const shared = {
    uTime: { value: 0 }, uSize: { value: 2 }, uLoose: { value: 0 }, uAspect: { value: 1 }, uOver: { value: 0 }, uReach: { value: 0 },
    uMouse: { value: new THREE.Vector2(9, 9) }, uWord: { value: word },
  };
  const cloud = (attrs: [string, number[], number][], vertexShader: string, order: number, colors: Record<string, THREE.IUniform>) => {
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of attrs) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { ...shared, ...colors } }));
    pts.frustumCulled = false;
    pts.renderOrder = order;
    globe.add(pts);
    return pts;
  };

  /* The skin: evenly spread, each nudged off its place, in mixed order so any first part covers it all. */
  const P: number[] = [], L: number[] = [], S: number[] = [], v = new THREE.Vector3();
  const order = Uint32Array.from({ length: GRAIN }, (_, i) => i);
  for (let i = GRAIN - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
  for (const i of order) {
    const y = 1 - (2 * (i + 0.5)) / GRAIN, q = Math.sqrt(1 - y * y), a = i * 2.399963;
    v.set(Math.cos(a) * q + (R() - 0.5) * 0.007, y + (R() - 0.5) * 0.007, Math.sin(a) * q + (R() - 0.5) * 0.007).normalize();
    const h = height(v), land = h > 0.5 ? 1 : 0;
    if (!land && R() < 0.5) continue;
    // the coast is drawn a little firmer than the land behind it
    for (let k = land && h < 0.985 ? 3 : 1; k > 0; k--) {
      P.push(v.x, v.y, v.z); L.push(land); S.push(R(), R(), R(), R());
      v.set(v.x + (R() - 0.5) * 0.008, v.y + (R() - 0.5) * 0.008, v.z + (R() - 0.5) * 0.008).normalize();
    }
  }
  const skin = cloud([['position', P, 3], ['aL', L, 1], ['aS', S, 4]], SKIN, 1, { uInk: color('#23262e'), uDeep: color(PALETTE.night), uGrey: color('#747b88'), uPale: color('#b3b7be') });
  const total = P.length / 3;

  const O: number[] = [], C: number[] = [], Z: number[] = [], T: number[] = [];
  studs.forEach(({ v: c, size }, i) => {
    const r = i ? size * 1.25 : size * 1.4, n = Math.round(30 + (r * r) / 0.0000032);
    for (let k = 0; k < n; k++) {
      const y = 1 - (2 * (k + 0.5)) / n, q = Math.sqrt(1 - y * y), a = k * 2.399963;
      O.push(Math.cos(a) * q, y, Math.sin(a) * q); C.push(c.x, c.y, c.z, i); Z.push(r); T.push(R(), R(), R(), R());
    }
  });
  cloud([['position', O, 3], ['aC', C, 4], ['aR', Z, 1], ['aS', T, 4]], STUD, 2, { uInk: color(PALETTE.signal), uDeep: color('#dd4313'), uPale: color(PALETTE.amber) });

  return {
    /** The globe's radius on the page in css pixels, the renderer's pixel ratio, the frame's shape. */
    fit(px: number, ratio: number, aspect: number) {
      skin.geometry.setDrawRange(0, Math.round(total * Math.min(1, Math.max(0.3, (px * px) / (370 * 370)))));
      shared.uSize.value = Math.min(2.6, Math.max(1.75, 1.35 + px / 300)) * ratio;
      shared.uAspect.value = aspect;
    },
    word,
    update(t: number, loose: number, reach: number, x: number, y: number, over: number) {
      shared.uTime.value = t; shared.uLoose.value = loose; shared.uReach.value = reach; shared.uOver.value = over;
      shared.uMouse.value.set(x, y);
    },
  };
}

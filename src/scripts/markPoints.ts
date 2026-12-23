/**
 * The hero mark in particles (mark3d.ts with look: 'points'). Each piece's surface is a cloud of
 * fine points that travels with the piece, so it moves exactly as the solid mark does. The points
 * draw the light the way a stipple does on paper: larger and closer to ink in the shade, small and
 * sparse where the light falls. They stream in and gather as the pieces arrive, breathe a little,
 * lift off under the pointer and loosen as the page scrolls on.
 */
import * as THREE from 'three';
import { PALETTE } from '../styles/palette';

const VERT = /* glsl */ `
  attribute vec3 aN;
  attribute vec4 aS; // four random numbers
  uniform float uTime, uSize, uLoose, uAspect, uOver, uSolid;
  uniform vec2 uMouse;
  uniform vec3 uInk, uDeep, uLit;
  varying vec3 vColor;
  varying float vA;
  void main() {
    vec3 n = normalize(mat3(modelMatrix) * aN);
    vec3 w = (modelMatrix * vec4(position, 1.0)).xyz;
    float scale = length(modelMatrix[0].xyz);
    // a few points float just off the surface; the rest breathe on it
    float stray = pow(aS.x, 14.0) * 0.2;
    w += n * scale * (stray + 0.006 * sin(uTime * (0.7 + aS.y) + aS.z * 40.0));
    // gathering: each point comes from its own side, on a slight curl
    vec3 from = normalize(aS.yzw - 0.5) * (0.35 + aS.x);
    float c = uLoose * (1.0 + aS.w);
    w += scale * (from * c + vec3(-from.y, from.x, 0.0) * c * 0.6 * sin(c * 2.0 + aS.x * 6.0));
    // under the pointer they part and lift
    vec4 q = projectionMatrix * viewMatrix * vec4(w, 1.0);
    vec2 d = (q.xy / q.w - uMouse) * vec2(uAspect, 1.0);
    float r = length(d), near = exp(-r * r / 0.03) * uOver;
    w += scale * near * (vec3(d / max(r, 0.001), 0.0) * 0.2 + n * 0.16 * (0.3 + aS.y));

    vec3 V = normalize(cameraPosition - w), L = normalize(vec3(-3.6, 5.0, 6.0));
    float lit = max(dot(n, L), 0.0);
    float shine = pow(max(dot(reflect(-L, n), V), 0.0), 14.0);
    float light = clamp(lit * 0.62 + shine * 0.9, 0.0, 1.0);
    vColor = mix(mix(uDeep, uInk, smoothstep(0.0, 0.55, lit)), uLit, clamp(shine * 1.1 + 0.25 * lit * uSolid, 0.0, 1.0));
    float size = mix(1.28, 0.5, light);
    size = mix(size, 1.32, uSolid * 0.85) * (0.8 + 0.4 * aS.z) * (1.0 - 0.45 * step(0.02, stray));
    vec4 mv = viewMatrix * vec4(w, 1.0);
    gl_Position = projectionMatrix * mv;
    // points flying in close to the camera stay points
    float px = min(uSize * size * (cameraPosition.z / -mv.z), uSize * 1.5);
    vA = min(1.0, px / 1.2) * (1.0 - 0.75 * smoothstep(0.0, 1.6, uLoose * aS.x));
    gl_PointSize = max(px, 1.2);
  }
`;
const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.36, d) * vA;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor, a);
    #include <colorspace_fragment>
  }
`;

/** Even in any prefix, so fewer points can be drawn on a small mark without holes. */
export const spread = (i: number, k: number) => (0.5 + i * k) % 1;

export function cloud(n: number, put: (i: number, p: THREE.Vector3, m: THREE.Vector3) => void) {
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), rnd = new Float32Array(n * 4);
  const p = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    put(i, p, m);
    // nudged off the even spread, so no rows or rings show
    p.x += (Math.random() - 0.5) * 0.02; p.y += (Math.random() - 0.5) * 0.02; p.z += (Math.random() - 0.5) * 0.02;
    p.toArray(pos, i * 3); m.toArray(nor, i * 3);
    for (let k = 0; k < 4; k++) rnd[i * 4 + k] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aN', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aS', new THREE.BufferAttribute(rnd, 4));
  return g;
}

/** One arc of the O: a bent tube with round ends. Angles in radians, counter-clockwise. */
export function arcCloud(n: number, a0: number, a1: number, tube: number) {
  const body = (a1 - a0) * 2 * Math.PI * tube, ends = 4 * Math.PI * tube * tube, share = body / (body + ends);
  return cloud(n, (i, p, m) => {
    const u = spread(i, 0.7548776662), v = spread(i, 0.5698402910), pick = spread(i, 0.6180339887);
    if (pick < share) {
      const a = a0 + (a1 - a0) * u, b = v * Math.PI * 2;
      m.set(Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b));
      p.set(Math.cos(a), Math.sin(a), 0).addScaledVector(m, tube);
    } else {
      // half a ball on each end, facing away from the arc
      const first = (pick - share) / (1 - share) < 0.5, a = first ? a0 : a1, s = first ? -1 : 1;
      const z = 2 * u - 1, q = Math.sqrt(1 - z * z), t = v * Math.PI, out = Math.sin(t) * q * s, side = Math.cos(t) * q;
      m.set(-Math.sin(a) * out + Math.cos(a) * side, Math.cos(a) * out + Math.sin(a) * side, z);
      p.set(Math.cos(a), Math.sin(a), 0).addScaledVector(m, tube);
    }
  });
}

export function makePoints(arcs: { g: THREE.Group; span: readonly [number, number] }[], ball: THREE.Mesh, tube: number, radius: number) {
  const ARC = 23000, BALL = 17000;
  const color = (h: string) => new THREE.Color(h);
  const shared = { uTime: { value: 0 }, uSize: { value: 2 }, uAspect: { value: 1 }, uOver: { value: 0 }, uMouse: { value: new THREE.Vector2(9, 9) } };
  const skin = (ink: string, deep: string, lit: string, solid: number) => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    uniforms: { ...shared, uLoose: { value: 1 }, uSolid: { value: solid }, uInk: { value: color(ink) }, uDeep: { value: color(deep) }, uLit: { value: color(lit) } },
  });
  const parts = arcs.map(({ g, span: [a, b] }) => {
    const pts = new THREE.Points(arcCloud(ARC, -b, -a, tube), skin('#23262e', PALETTE.night, '#8a909c', 0));
    pts.frustumCulled = false;
    g.add(pts);
    return pts;
  });
  const dot = new THREE.Points(cloud(BALL, (i, p, m) => {
    const z = 1 - 2 * spread(i, 0.7548776662), q = Math.sqrt(1 - z * z), a = spread(i, 0.5698402910) * Math.PI * 2;
    m.set(Math.cos(a) * q, Math.sin(a) * q, z);
    p.copy(m).multiplyScalar(radius);
  }), skin(PALETTE.signal, '#cf3a10', PALETTE.amber, 1));
  dot.frustumCulled = false;
  ball.add(dot);

  return {
    /** css pixels per world unit of the mark, and the renderer's pixel ratio. */
    fit(px: number, ratio: number, aspect: number) {
      // about one point for every 8 square pixels of surface, whatever the mark's size
      const share = Math.min(1, Math.max(0.12, (px * px) / (245 * 245)));
      parts.forEach((q) => q.geometry.setDrawRange(0, Math.round(ARC * share)));
      dot.geometry.setDrawRange(0, Math.round(BALL * share));
      shared.uSize.value = Math.min(2.5, Math.max(1.75, 1.5 + px / 300)) * ratio;
      shared.uAspect.value = aspect;
    },
    /** `loose` per arc and for the ball: 0 gathered, 1 scattered. */
    update(t: number, loose: number[], ballLoose: number, x: number, y: number, over: number) {
      shared.uTime.value = t;
      shared.uMouse.value.set(x, y);
      shared.uOver.value = over;
      parts.forEach((q, i) => { q.material.uniforms.uLoose.value = loose[i]; });
      dot.material.uniforms.uLoose.value = ballLoose;
    },
  };
}

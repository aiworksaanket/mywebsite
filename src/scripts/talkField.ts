/**
 * Behind the footer's "Let's Talk": a sea of fine dots, in the hand of the hero mark and the Earth
 * (markPoints.ts, earthPoints.ts) turned to white on charcoal, and the orange ball of the OVM mark
 * hopping across it. Every landing sends rings through the sea and makes the nearest grains leap:
 * say something, and it carries. The pointer presses a soft dent that ripples too.
 *
 * The dots are spread evenly over the picture, not over the sea, so the grain stays as fine far off as
 * up close; the shader finds the spot of the sea each one looks at. Drawing runs only
 * while the footer can be seen; prefers-reduced-motion gets one still frame.
 */
import * as THREE from 'three';
import { PALETTE } from '../styles/palette';

const FOV = 34, HORIZON = 1.32;               // horizon's height, the frame being -1..1: it is out of sight above
const CAM_Y = 6, CAM_Z = 9;
const T = Math.tan((FOV / 2) * (Math.PI / 180)), PITCH = Math.atan(HORIZON * T);
const R = 0.92;                               // the ball
const HITS = 5, RUN = 3.3;                    // rings remembered, and their speed

const f = (x: number) => x.toFixed(4);
const swell = (x: number, z: number, t: number) =>
  0.22 * Math.sin(x * 0.24 + z * 0.20 - t * 0.40) + 0.15 * Math.sin(-x * 0.19 + z * 0.36 + t * 0.32);

const LIGHT = 'vec3 L = normalize(vec3(-4.4, 4.2, 1.2));';
const SEA = /* glsl */ `
  attribute vec2 aUV;
  attribute vec4 aS;
  uniform float uTime, uPx, uAspect, uOver, uIn;
  uniform vec4 uHit[${HITS}]; // where, how long ago, how hard
  uniform vec4 uBall;
  uniform vec2 uMouse;
  uniform vec3 uDeep, uDim, uBody, uLit, uWarm;
  varying vec3 vColor;
  varying float vA;
  float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  float height(vec2 p) {
    float t = uTime, h = 0.22 * sin(p.x * 0.24 + p.y * 0.20 - t * 0.40) + 0.15 * sin(-p.x * 0.19 + p.y * 0.36 + t * 0.32);
    for (int i = 0; i < ${HITS}; i++) {
      float d = distance(p, uHit[i].xy), s = d - ${f(RUN)} * uHit[i].z;
      float spread = 1.5 + 0.42 * uHit[i].z; // a few rings, one inside the other, wider apart as they run
      h += uHit[i].w * 0.46 * exp(-uHit[i].z * 0.36) * exp(-s * s / (spread * spread)) * cos(s * 2.9) * ss(0.0, 0.25, uHit[i].z) * step(-0.4, ${f(RUN)} * uHit[i].z - d + spread * 1.4);
    }
    float m = distance(p, uMouse);
    return h - uOver * (0.55 * exp(-m * m / 2.2) - 0.16 * exp(-pow(abs(m - 2.9), 2.0) / 1.0) * cos(m * 2.9 - t * 4.0));
  }
  void main() {
    // the spot of the sea this dot looks at
    float y = mix(-1.10, 1.08, aUV.y);
    float down = ${f(Math.sin(PITCH))} - y * ${f(T * Math.cos(PITCH))}, away = ${f(Math.cos(PITCH))} + y * ${f(T * Math.sin(PITCH))}, k = ${f(CAM_Y)} / down;
    float span = 1.16 * uAspect * ${f(T)} * k;
    vec2 p = vec2((fract(aUV.x + uTime * 0.05 / span) * 2.0 - 1.0) * span, ${f(CAM_Z)} - away * k);
    float e = 0.05 + 0.004 * k, h = height(p), hx = height(p + vec2(e, 0.0)), hz = height(p + vec2(0.0, e));
    vec3 n = normalize(vec3((h - hx) / e, 1.0, (h - hz) / e)), w = vec3(p.x, h, p.y);
    // grains that float a little above it, and those a landing throws up
    float loose = pow(aS.x, 18.0) * 0.55, leap = 0.0;
    for (int i = 0; i < ${HITS}; i++) {
      float d = distance(p, uHit[i].xy), a = uHit[i].z, up = 2.6 * aS.w * a - 3.4 * a * a;
      leap += uHit[i].w * step(0.80, aS.z) * max(0.0, up) * exp(-d * d / 2.4) * 1.7;
    }
    w += vec3(0.0, loose + leap, 0.0);
    w.y -= (1.0 - uIn) * (0.6 + 2.4 * aS.y); // rises into place

    vec3 V = normalize(vec3(0.0, ${f(CAM_Y)}, ${f(CAM_Z)}) - w);
    ${LIGHT}
    float lit = max(dot(n, L), 0.0), facing = dot(n, V), rim = pow(1.0 - clamp(facing, 0.0, 1.0), 5.0);
    float light = clamp(0.13 + 1.02 * ss(0.655, 0.93, lit) - 0.12 * ss(0.66, 0.40, lit), 0.0, 1.0);
    light = max(light, 0.46 * ss(0.68, 0.94, dot(n, normalize(vec3(4.6, 4.2, 0.4))))); // and a weaker one from the right, so the rings close
    // the ball's shadow, and its glow when it is near
    float bd = distance(p, uBall.xz + vec2(0.55, -0.25) * uBall.y * 0.35), low = exp(-uBall.y * 0.55);
    float shade = 0.92 * exp(-bd * bd / (1.0 + 0.9 * uBall.y)) * low, glow = 0.85 * exp(-pow(distance(p, uBall.xz), 2.0) / 4.6) * low;
    light *= 1.0 - shade;
    vColor = mix(mix(uDeep, uDim, ss(0.0, 0.35, light)), mix(uBody, uLit, ss(0.55, 1.0, light)), ss(0.15, 0.7, light));
    vColor = mix(vColor, uWarm, clamp(glow * (0.35 + 0.65 * light) + leap * 0.5, 0.0, 0.9));
    float quiet = mix(0.36, 1.0, ss(-0.30, 0.12, y)); // softer behind the words
    float size = mix(0.72, 1.18, light) * (0.75 + 0.5 * aS.z) * mix(1.0, 1.25, step(0.02, leap));
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    float px = uPx * size;
    // sparse in the shade, close in the light: the light is drawn by how many dots there are
    float keep = step(aS.y, 0.14 + 1.0 * light + step(0.02, leap));
    vA = min(1.0, px / 1.15) * (0.34 + 0.66 * light) * keep * quiet * ss(-0.02, 0.05, facing) * uIn;
    gl_PointSize = max(px, 1.15);
    if (vA < 0.02) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);
  }
`;
const BALL = /* glsl */ `
  attribute vec4 aS;
  uniform float uTime, uPx;
  uniform vec3 uDeep, uBody, uLit;
  varying vec3 vColor;
  varying float vA;
  void main() {
    vec3 n = normalize(mat3(modelMatrix) * position);
    float stray = pow(aS.x, 14.0) * 0.30;
    vec3 w = (modelMatrix * vec4(position * (1.0 + stray + 0.008 * sin(uTime * (0.8 + aS.y) + aS.z * 40.0)), 1.0)).xyz;
    ${LIGHT}
    vec3 V = normalize(cameraPosition - w);
    float lit = max(dot(n, L), 0.0), shine = pow(max(dot(reflect(-L, n), V), 0.0), 14.0);
    vColor = mix(mix(uDeep, uBody, smoothstep(0.0, 0.5, lit)), uLit, clamp(shine * 1.1 + 0.22 * lit, 0.0, 1.0));
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    float px = uPx * 1.62 * (0.8 + 0.4 * aS.z) * (1.0 - 0.4 * step(0.02, stray));
    vA = min(1.0, px / 1.15) * smoothstep(-0.05, 0.1, dot(n, V) + stray * 3.0);
    gl_PointSize = max(px, 1.15);
  }
`;
const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vA;
  void main() {
    float a = smoothstep(0.5, 0.34, length(gl_PointCoord - 0.5)) * vA;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor, a);
    #include <colorspace_fragment>
  }
`;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function mountTalkField(host: HTMLElement, { area, reduce }: { area: HTMLElement; reduce: boolean }) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true }); // throws without WebGL
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  camera.position.set(0, CAM_Y, CAM_Z);
  camera.rotation.x = -PITCH;

  const color = (h: string) => ({ value: new THREE.Color(h) }), rnd = Math.random;
  const hits = Array.from({ length: HITS }, () => new THREE.Vector4(0, 0, 99, 0));
  const shared = { uTime: { value: 0 }, uPx: { value: 2 } };
  const sea = {
    ...shared, uAspect: { value: 2.5 }, uOver: { value: 0 }, uIn: { value: reduce ? 1 : 0 }, uHit: { value: hits }, uBall: { value: new THREE.Vector4(0, 9, -6, R) },
    uMouse: { value: new THREE.Vector2(0, -8) }, uDeep: color('#3a3f4a'), uDim: color('#6d7480'), uBody: color(PALETTE.silver), uLit: color(PALETTE.white), uWarm: color(PALETTE.signal),
  };
  const make = (g: THREE.BufferGeometry, vertexShader: string, uniforms: Record<string, THREE.IUniform>, order: number) => {
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false }));
    pts.frustumCulled = false;
    pts.renderOrder = order;
    return pts;
  };
  const MANY = 130000, uv = new Float32Array(MANY * 2), s4 = new Float32Array(MANY * 4);
  for (let i = 0; i < MANY; i++) { // evenly spread in any first part of the list, so small screens can draw fewer
    uv[i * 2] = (0.5 + i * 0.7548776662 + rnd() * 0.006) % 1; uv[i * 2 + 1] = (0.5 + i * 0.569840291 + rnd() * 0.006) % 1;
    for (let k = 0; k < 4; k++) s4[i * 4 + k] = rnd();
  }
  const grains = new THREE.BufferGeometry();
  grains.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MANY * 3), 3));
  grains.setAttribute('aUV', new THREE.BufferAttribute(uv, 2));
  grains.setAttribute('aS', new THREE.BufferAttribute(s4, 4));
  scene.add(make(grains, SEA, sea, 1));

  const ball = new THREE.Group(), DOTS = 9000, bp: number[] = [], bs: number[] = [];
  for (let i = 0; i < DOTS; i++) {
    const y = clamp(1 - 2 * ((0.5 + i * 0.7548776662) % 1) + (rnd() - 0.5) * 0.05, -1, 1), q = Math.sqrt(1 - y * y), a = ((0.5 + i * 0.569840291) % 1) * Math.PI * 2 + (rnd() - 0.5) * 0.05;
    bp.push(Math.cos(a) * q, y, Math.sin(a) * q); bs.push(rnd(), rnd(), rnd(), rnd());
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  skin.setAttribute('aS', new THREE.Float32BufferAttribute(bs, 4));
  ball.add(make(skin, BALL, { ...shared, uDeep: color('#c8380f'), uBody: color(PALETTE.signal), uLit: color(PALETTE.amber) }, 2));
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 24), new THREE.MeshBasicMaterial({ colorWrite: false }))); // hides the sea behind it
  scene.add(ball);

  let W = 0, H = 0, wide = 7;
  const layout = () => {
    W = host.clientWidth; H = host.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = sea.uAspect.value = W / H;
    camera.updateProjectionMatrix();
    wide = (W / H) * T * 17.5 * 0.74; // how far to each side the ball goes
    grains.setDrawRange(0, Math.round(clamp((W * H) / 5, 14000, MANY)));
    skin.setDrawRange(0, Math.round(clamp((H / 520) ** 2 * DOTS, 2200, DOTS)));
    shared.uPx.value = clamp(1.35 + H / 1100, 1.5, 2.2) * renderer.getPixelRatio();
  };

  /* The hops: each from where the last one landed to somewhere further on; it turns back near the edges. */
  let clock = 0, t0 = 0, dur = 1.5, way = 1, slot = 0, spin = 0, flat = 0;
  const from = new THREE.Vector2(), to = new THREE.Vector2();
  const hop = () => {
    from.copy(to);
    if (to.x * way > wide * 0.62) way = -way;
    const step = wide * (0.34 + 0.30 * rnd());
    to.set(clamp(from.x + way * step, -wide, wide), clamp(from.y + (rnd() - 0.5) * 3, -9.6, -7.2));
    dur = 1.35 + 0.30 * rnd(); t0 = clock;
  };
  const land = () => { hits[slot].set(to.x, to.y, 0, 1); slot = (slot + 1) % HITS; flat = 1; hop(); };
  const want = { x: 0, z: -8, over: 0 }, ray = new THREE.Vector3();
  const step = (dt: number) => {
    clock += dt;
    shared.uTime.value = clock;
    sea.uIn.value = reduce ? 1 : 1 - Math.pow(1 - Math.min(1, clock / 1.8), 3);
    hits.forEach((h) => { h.z += dt; });
    let k = (clock - t0) / dur;
    if (k >= 1) { land(); k = 0; }
    const x = from.x + (to.x - from.x) * k, z = from.y + (to.y - from.y) * k, ground = swell(from.x, from.y, clock) * (1 - k) + swell(to.x, to.y, clock) * k;
    const up = 4 * k * (1 - k) * 2.5;
    flat *= Math.exp(-dt * 9);
    const near = Math.exp(-up * 6), sq = 1 - 0.24 * Math.max(flat, 0.7 * near), tall = 1 + 0.07 * (1 - near) * Math.abs(1 - 2 * k);
    ball.position.set(x, ground + up + R * sq, z);
    ball.scale.set(R / Math.sqrt(sq * tall), R * sq * tall, R / Math.sqrt(sq * tall));
    spin -= way * dt * 1.2;
    ball.children[0].rotation.z = 0; // the light must stay up, so only the grain turns
    ball.children[0].rotation.y = spin;
    sea.uBall.value.set(x, up, z, R);
    const e = 1 - Math.exp(-dt * 5);
    sea.uMouse.value.x += (want.x - sea.uMouse.value.x) * e; sea.uMouse.value.y += (want.z - sea.uMouse.value.y) * e;
    sea.uOver.value += (want.over - sea.uOver.value) * e;
  };
  const draw = () => { if (W && H) renderer.render(scene, camera); };

  let raf = 0, last = 0, live = false, started = false;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    step(last ? Math.min(0.05, (now - last) / 1000) : 0.016); // only drawn frames count
    last = now;
    draw();
  };
  const sync = () => {
    const run = started && live && !reduce;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  /** One frame: the ball in the air, rings running out from its last two landings. */
  const still = () => {
    from.set(wide * 0.1, -8.2); to.set(wide * 0.62, -8.6); clock = 6; t0 = clock - dur * 0.45;
    hits[0].set(from.x, from.y, 0.9, 1); hits[1].set(-wide * 0.45, -7.8, 2.3, 1);
    step(0); draw();
  };
  if (!reduce) {
    area.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const b = host.getBoundingClientRect(), y = 1 - ((e.clientY - b.top) / b.height) * 2;
      ray.set(((e.clientX - b.left) / b.width) * 2 - 1, y, 0.5).unproject(camera).sub(camera.position);
      const k = CAM_Y / -ray.y;
      want.x = ray.x * k; want.z = CAM_Z + ray.z * k; want.over = 1;
    }, { passive: true });
    area.addEventListener('pointerleave', () => { want.over = 0; });
  }
  layout();
  from.set(-wide * 1.5, -8); to.set(-wide * 0.6, -8.4);
  new ResizeObserver(() => { layout(); if (started && !raf) { if (reduce) still(); else draw(); } }).observe(host);

  return {
    start() { if (started) return; started = true; layout(); if (reduce) still(); else sync(); },
    /** Draw only while it can be seen. */
    live(on: boolean) { live = on; sync(); },
  };
}

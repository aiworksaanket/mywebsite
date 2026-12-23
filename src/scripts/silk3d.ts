/**
 * Home, below the headline: the O of the OVM mark, woven from silk. Sheets of fine dotted threads
 * come in white from the left, squeeze into one bright point on the O and run round it as three
 * folding ribbons (Build, Automate, Market), pinched together in the gaps between them; at the
 * signal ball they catch fire and leave on the right. The mark itself holds still; everything in it flows.
 *
 * All lengths are in radii of the O, its middle at 0,0. One distance `s` runs along the whole way
 * (left stream below 0, once round and on to the ball, then the right stream), so the entrance and
 * the surges that follow travel through all of it as one. Colours add up as light, written as
 * finished screen values. Drawing runs only while the band can be seen; prefers-reduced-motion
 * gets one still frame.
 */
import * as THREE from 'three';

const DEG = Math.PI / 180, FOV = 28, DIST = 1 / Math.tan((FOV / 2) * DEG); // the band is 2 high at z = 0
const JOIN = 190;                       // where the white silk meets the O, in the logo's degrees (clockwise from +x)
const AT_BALL = 125 * DEG + Math.PI * 2; // way from there to the ball: once round and on
const SPEED = 3.1, EVERY = 6.5;         // of the front and the surges, per second; seconds between surges

const VERT = /* glsl */ `
  attribute vec4 aP; // along (0..1), across (0..1), sheet, part (0 left, 1 the O, 2 right, 3 far veil, 4 dust)
  attribute vec4 aS; // random
  uniform float uTime, uPx, uSpan, uFront, uSurge, uAspect, uOver, uLit;
  uniform vec2 uMouse;
  varying vec3 vC;
  const float TAU = 6.2831853;
  float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  // how far the ribbons spread at an angle: widest in the middle of each arc, 0 in the gaps
  float arc(float deg, float mid, float half_) { float d = abs(mod(deg - mid + 180.0, 360.0) - 180.0) / half_; return max(0.0, 1.0 - pow(d, 3.2)); }
  float full(float deg) { return max(max(arc(deg, 27.0, 53.0), arc(deg, 135.0, 55.0)), arc(deg, 243.0, 53.0)); }
  // edge k of ribbon j round the O (whole waves, so it closes on itself): across, toward us
  vec2 fold(float j, float k, float ang, float t) {
    float m = 3.0 + mod(j, 3.0), a = m * ang - t * (0.45 + 0.06 * j) + j * 1.2566 + k * 2.3;
    return vec2(0.205 * sin(a) + 0.035 * sin(7.0 * ang + t * 0.6 + j + k * 3.0), 0.19 * cos(a));
  }
  float edge(float j, float k, float x, float t, float amp) {
    float a = j * 2.4 + k * 1.5;
    return amp * ((0.34 + 0.10 * sin(j * 5.1 + k)) * sin(x * (2.05 + 0.32 * sin(j * 3.7)) + t * (0.52 + 0.07 * j) + a) + 0.09 * sin(x * 4.7 + t * 0.9 + a * 2.0)) + (j - 2.0) * 0.085 * amp;
  }
  void main() {
    float part = aP.w, j = aP.z, t = uTime, w = 0.5 - 0.5 * cos(3.14159 * aP.y);
    vec3 p; float s, light = 1.0, d = 1.0, fire = 0.0, wide = 0.2;
    vec2 ball = vec2(0.7071, 0.7071);
    if (part < 0.5 || (part > 1.5 && part < 2.5)) {
      bool out_ = part > 1.0;
      float len = out_ ? uSpan - 0.7071 : uSpan - 0.766, go = mod(aP.x * len + t * 0.30, len), q = out_ ? go : len - go;
      float el = 1.0 - exp(-pow(q / 0.80, 1.6)), amp = el * min(1.45, 0.75 + q * 0.38);
      vec2 c;
      if (out_) { // away from the ball, down a little first, then up and off
        c = ball + vec2(q, -0.55 * q * exp(-q / 0.55) + 0.22 * el * sin(q * 1.5 - 0.7)); s = ${AT_BALL.toFixed(4)} + q; fire = 1.0;
      } else { c = vec2(-0.985, 0.174) + vec2(-q, 0.10 * el * sin(q * 1.4) - 0.06 * el); s = -q; }
      float a = edge(j, 0.0, q, t, amp), b = edge(j, 1.0, q, t, amp), y = mix(a, b, w) + (aP.y - 0.5) * 0.022;
      p = vec3(c + vec2(0.0, y), ((j - 2.0) * 0.13 + 0.05 * sin(q * 3.0 + j)) * el);
      wide = abs(a - b);
      light = (j < 2.5 ? 1.0 : 0.45) * mix(1.35, 0.34, ss(0.02, 0.45, wide)) * mix(0.45, 1.0, ss(0.0, 0.5, q)) * (out_ ? ss(0.16, 0.34, q) : 1.0);
      light *= 1.0 - 0.5 * ss(uSpan - 1.6, uSpan, q);
    } else if (part < 1.5) {
      float go = mod(aP.x * TAU + t * 0.13, TAU), ang = go + ${(JOIN * DEG).toFixed(4)}, deg = degrees(ang), f = full(deg);
      vec2 a = fold(j, 0.0, ang, t), b = fold(j, 1.0, ang, t), o = mix(a, b, w) * f, n = vec2(cos(ang), -sin(ang));
      o.x += (aP.y - 0.5) * 0.02 + (j - 2.0) * 0.004;
      p = vec3(n * (1.0 + o.x), o.y);
      s = go;
      wide = abs(a.x - b.x) * f;
      light = (j < 2.5 ? 1.25 : 0.6) * mix(1.25, 0.42, ss(0.015, 0.26, wide)) * mix(0.42, 1.0, ss(0.0, 0.35, f));
      light *= 0.86 + 0.3 * dot(n, vec2(-0.45, 0.89)); // a light from above
      light *= 1.0 - exp(-pow(abs(mod(deg, 360.0) - 315.0) / 17.0, 6.0)); // the ball's own place
      float near = exp(-dot(p.xy - ball, p.xy - ball) / 0.20) * uLit;
      fire = min(1.0, near * 1.5); light *= 1.0 + 0.9 * near;
    } else if (part < 3.5) { // far behind, slow and broad, so the corners are never empty
      float x = mix(-uSpan - 0.4, uSpan + 0.4, fract(aP.x + t * 0.006));
      float a = 0.75 * sin(x * 0.85 + t * 0.16 + j * 2.1) + (j - 1.0) * 0.55, b = a + 0.55 * sin(x * 1.3 - t * 0.13 + j * 1.3) + 0.25;
      p = vec3(x, mix(a, b, w), -1.1); s = x < 0.0 ? x : ${AT_BALL.toFixed(4)} + x;
      light = 0.17 * mix(1.4, 0.5, ss(0.05, 0.6, abs(a - b))); fire = ss(0.2, 1.4, x); d = 0.95;
    } else {
      float x = mix(-uSpan - 0.3, uSpan + 0.3, fract(aP.x + t * (0.004 + 0.010 * aS.x)));
      p = vec3(x, (aP.y * 2.0 - 1.0) * 1.75 + 0.05 * sin(t * 0.5 + aS.y * 40.0), (aS.z - 0.5) * 1.6);
      s = x < 0.0 ? x : ${AT_BALL.toFixed(4)} + x; light = 0.08 + 0.55 * pow(aS.w, 5.0); d = 0.9 + 0.8 * aS.w; fire = ss(0.0, 1.2, x + (aS.x - 0.5));
    }

    float g = exp(-pow((s - uSurge) / 0.42, 2.0));
    light *= (1.0 + 1.6 * g) * ss(uFront, uFront - 0.7, s) * (0.75 + 0.5 * aS.x);
    // the edge of what is arriving is still loose
    p += (aS.xyz - 0.5) * 0.9 * pow(ss(uFront - 1.3, uFront, s), 2.0);

    vec4 W = modelMatrix * vec4(p, 1.0), q4 = projectionMatrix * viewMatrix * W;
    vec2 m = (q4.xy / q4.w - uMouse) * vec2(uAspect, 1.0);
    float r = length(m), near = exp(-r * r / 0.05) * uOver;
    W.xyz += near * vec3(m / max(r, 0.001) * 0.035 * (0.3 + aS.y), 0.05 * sin(r * 22.0 - t * 4.0)); // ripples under the pointer
    gl_Position = projectionMatrix * viewMatrix * W;
    vec3 white = mix(vec3(0.80, 0.85, 0.96), vec3(1.0), ss(0.6, 1.6, light));
    vec3 hot = mix(vec3(1.0, 0.24, 0.05), vec3(1.0, 0.55, 0.20), ss(0.5, 1.7, light));
    float want = uPx * d * (0.9 + 0.35 * aS.y) * (${DIST.toFixed(4)} / gl_Position.w), size = max(want, 1.0);
    vC = mix(white, hot, fire) * light * 0.52 * min(1.0, want * want / (size * size));
    gl_PointSize = size;
    if (light < 0.004) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);
  }
`;
const FRAG = /* glsl */ `
  varying vec3 vC;
  void main() { gl_FragColor = vec4(vC * smoothstep(1.0, 0.25, length(gl_PointCoord - 0.5) * 2.0), 1.0); }
`;

/* The ball: a dense little sun of points that boils slowly, its sparks, and its glow. */
const BALL_VERT = /* glsl */ `
  attribute vec4 aS;
  uniform float uTime, uPx, uLit, uBlast;
  varying vec3 vC;
  void main() {
    float z = 2.0 * aS.x - 1.0, a = aS.y * 6.2831853 + uTime * 0.25, q = sqrt(1.0 - z * z), t = uTime;
    vec3 n = vec3(cos(a) * q, z, sin(a) * q), p;
    float light, d;
    if (aS.w < 0.86) {
      float boil = 0.012 * sin(n.x * 9.0 + t * 1.3) * sin(n.y * 8.0 - t) + 0.008 * sin(n.z * 14.0 + t * 1.9);
      p = n * (0.262 + boil + 0.02 * pow(aS.z, 8.0));
      light = (0.20 + 0.55 * max(0.0, dot(n, normalize(vec3(-0.45, 0.65, 0.7))))) * smoothstep(0.0, 0.6, n.z); d = 1.5;
    } else {
      float life = fract(t * (0.18 + 0.25 * aS.z) + aS.y * 7.0);
      p = n * (0.27 + (0.16 + 0.55 * uBlast) * aS.z * (1.0 - pow(1.0 - life, 2.0))) + vec3(life * 0.10, 0.0, 0.0);
      light = pow(1.0 - life, 2.0) * (0.5 + 1.2 * uBlast); d = 1.25;
    }
    p *= mix(0.2, 1.0, uLit); p.xy += 0.7071; 
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float want = uPx * d, size = max(want, 1.0);
    vC = mix(vec3(1.0, 0.25, 0.06), vec3(1.0, 0.62, 0.32), smoothstep(0.45, 1.0, light)) * light * uLit * (1.0 + 0.7 * uBlast) * min(1.0, want * want / (size * size));
    gl_PointSize = size;
  }
`;
const GLOW_VERT = /* glsl */ `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GLOW_FRAG = /* glsl */ `
  uniform float uLit, uBlast, uTime;
  varying vec2 vP;
  void main() {
    float d = length(vP), breathe = 1.0 + 0.05 * sin(uTime * 1.7);
    float soft = 0.16 * exp(-d * d / 0.16) + 0.17 * exp(-d / 0.34) * smoothstep(1.7, 0.5, d);
    float lamp = length(vP - vec2(-0.07, 0.09)), body = smoothstep(0.275, 0.235, d); // the ball itself, brighter toward the light
    vec3 sun = mix(vec3(0.95, 0.25, 0.08), vec3(1.0, 0.60, 0.30), exp(-lamp * lamp / 0.030)) * body * uLit * (0.86 + 0.3 * uBlast);
    float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 200.0; // no bands in the dark
    gl_FragColor = vec4(sun + (1.0 - 0.6 * body) * vec3(1.0, 0.25, 0.06) * max(0.0, soft * breathe * uLit * (1.0 + 1.1 * uBlast) + grain * smoothstep(1.7, 0.8, d)), 1.0);
  }
`;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function mountSilk(host: HTMLElement, { reduce }: { reduce: boolean }) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false }); // throws without WebGL
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders write finished colours
  const [r, g, b] = getComputedStyle(host.parentElement!).backgroundColor.match(/[\d.]+/g)!.map((v) => +v / 255);
  renderer.setClearColor(new THREE.Color(r, g, b), 1);
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 20), mark = new THREE.Group();
  camera.position.z = DIST;
  scene.add(mark);

  const u = {
    uTime: { value: 0 }, uPx: { value: 1 }, uSpan: { value: 3 }, uFront: { value: -99 }, uSurge: { value: -99 }, uAspect: { value: 1 },
    uOver: { value: 0 }, uLit: { value: 0 }, uBlast: { value: 0 }, uMouse: { value: new THREE.Vector2(9, 9) },
  };
  const light: Partial<THREE.ShaderMaterialParameters> = {
    uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  };
  const P: number[] = [], S: number[] = [], R = Math.random;
  const add = (along: number, across: number, sheet: number, part: number) => { P.push(along, across, sheet, part); S.push(R(), R(), R(), R()); };
  const weave = (part: number, sheets: number, rows: number, dots: number) => {
    for (let j = 0; j < sheets; j++) for (let k = 0; k < rows; k++) { const off = R(); for (let i = 0; i < dots; i++) add((i + off) / dots, (k + 0.5) / rows, j, part); }
  };
  // about 330,000 dots, or 150,000 on small screens, where they sit closer anyway
  if (window.innerWidth < 760) { weave(0, 5, 32, 200); weave(1, 5, 34, 420); weave(2, 5, 32, 200); weave(3, 3, 20, 240); }
  else { weave(0, 5, 44, 330); weave(1, 5, 46, 640); weave(2, 5, 44, 330); weave(3, 3, 26, 420); }
  for (let i = 0; i < 2600; i++) add(R(), R(), 0, 4);
  const points = (attrs: [string, number[], number][], vertexShader: string) => {
    const geo = new THREE.BufferGeometry(), n = attrs[0][1].length / attrs[0][2];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (const [name, data, size] of attrs) geo.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ ...light, vertexShader, fragmentShader: FRAG }));
    pts.frustumCulled = false;
    mark.add(pts);
  };
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.ShaderMaterial({ ...light, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG }));
  glow.position.set(Math.SQRT1_2, Math.SQRT1_2, 0);
  mark.add(glow);
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.ShaderMaterial({ ...light, uniforms: { ...u, uLit: { value: 0 }, uBlast: { value: 0 } }, vertexShader: GLOW_VERT, fragmentShader: /* glsl */ `
    uniform float uLit, uBlast, uTime;
    varying vec2 vP;
    void main() {
      float d = length(vP), k = uLit * (1.0 + 0.04 * sin(uTime * 2.1) + 1.2 * uBlast);
      gl_FragColor = vec4(vec3(0.78, 0.86, 1.0) * k * smoothstep(0.7, 0.2, d) * (0.42 * exp(-d * d / 0.0022) + 0.10 * exp(-d / 0.10)), 1.0);
    }` }));
  flare.position.set(-0.985, 0.174, 0);
  mark.add(flare);
  points([['aP', P, 4], ['aS', S, 4]], VERT);
  points([['aS', Array.from({ length: 9000 * 4 }, R), 4]], BALL_VERT);

  let W = 0, H = 0;
  const layout = () => {
    const box = host.getBoundingClientRect();
    if (!box.width || !box.height) return;
    W = box.width; H = box.height;
    renderer.setSize(W, H, false);
    camera.aspect = u.uAspect.value = W / H;
    camera.updateProjectionMatrix();
    const size = Math.min(0.68, (W / H) * 0.62); // radius of the O, in half heights
    mark.scale.setScalar(size);
    mark.position.y = -0.02;
    u.uSpan.value = W / H / size + 0.25;
    u.uPx.value = clamp((size * H) / 2 / 150, 0.95, 2.1) * renderer.getPixelRatio();
  };

  const want = { x: 0, y: 0, over: 0 }, now = { x: 0, y: 0, over: 0 };
  let clock = 0, next = 0, lit = 0, since = 99, sinceIn = 99;
  const step = (dt: number) => {
    clock += dt;
    const from = -u.uSpan.value - 0.8, was = u.uFront.value, gone = u.uSurge.value;
    u.uFront.value = from + clock * SPEED * 1.7;
    if (gone > 90 || gone < -90) { if (clock > next && next) u.uSurge.value = from; }
    else { u.uSurge.value = gone + dt * SPEED; if (gone > AT_BALL + u.uSpan.value + 1) { u.uSurge.value = -99; next = clock + EVERY * (0.5 + 0.4 * R()); } }
    if (u.uFront.value > AT_BALL + u.uSpan.value && !next) next = clock + 1.5;
    if ((was < AT_BALL && u.uFront.value >= AT_BALL) || (gone > -90 && gone < AT_BALL && u.uSurge.value >= AT_BALL)) since = 0;
    since += dt;
    if (u.uFront.value > AT_BALL - 0.4) lit += (1 - lit) * (1 - Math.exp(-dt * 3.5));
    const strikes = (x: number, y: number) => x < 0 && y >= 0 && y < 50, f = flare.material.uniforms;
    if (strikes(was, u.uFront.value) || strikes(gone, u.uSurge.value)) sinceIn = 0;
    sinceIn += dt;
    if (u.uFront.value > 0) f.uLit.value += (1 - f.uLit.value) * (1 - Math.exp(-dt * 5));
    f.uBlast.value += ((sinceIn < 0.12 ? 1 : 0) - f.uBlast.value) * (1 - Math.exp(-dt * (sinceIn < 0.12 ? 22 : 2)));
    u.uLit.value = lit;
    u.uBlast.value += ((since < 0.14 ? 1 : 0) - u.uBlast.value) * (1 - Math.exp(-dt * (since < 0.14 ? 20 : 1.6)));
    u.uTime.value = clock;
    const k = 1 - Math.exp(-dt * 3);
    now.x += (want.x - now.x) * k; now.y += (want.y - now.y) * k; now.over += (want.over - now.over) * k;
    u.uOver.value = now.over;
    mark.rotation.set(0.10 + now.y * 0.12 + 0.03 * Math.sin(clock * 0.41), -0.16 + now.x * 0.20 + 0.04 * Math.sin(clock * 0.33), 0);
  };
  const render = () => { if (W && H) renderer.render(scene, camera); };

  let raf = 0, last = 0, live = false, started = false, slow = 0, seen = 0;
  const frame = (time: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? time - last : 16;
    last = time;
    if (dpr > 1 && dt < 250 && ++seen > 20) { // a struggling device draws fewer pixels instead of dropping frames
      slow = dt > 26 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45) { dpr = Math.max(1, dpr * 0.7); renderer.setPixelRatio(dpr); layout(); slow = 0; }
    }
    step(Math.min(0.05, dt / 1000)); // only drawn frames count
    render();
  };
  const sync = () => {
    const run = started && live && !reduce;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const still = () => { step(0); if (reduce) { u.uTime.value = 14; u.uFront.value = 99; u.uLit.value = flare.material.uniforms.uLit.value = 1; } render(); };
  new ResizeObserver(() => { layout(); if (started && !raf) still(); }).observe(host);
  new IntersectionObserver(([e]) => { live = e.isIntersecting; sync(); }).observe(host);
  if (!reduce) {
    host.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const box = host.getBoundingClientRect();
      want.x = ((e.clientX - box.left) / box.width) * 2 - 1; want.y = ((e.clientY - box.top) / box.height) * 2 - 1; want.over = 1;
      u.uMouse.value.set(want.x, -want.y);
    }, { passive: true });
    host.addEventListener('pointerleave', () => { want.x = want.y = want.over = 0; });
  }
  layout();
  return { start() { started = true; layout(); if (reduce) still(); else sync(); } };
}

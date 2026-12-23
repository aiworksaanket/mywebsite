/**
 * Behind the footer's "Let's Talk": two people talking, in the hand of the hero mark and the Earth
 * (markPoints.ts, earthPoints.ts). A white face on the left, an orange one on the right, stippled in
 * fine dots; they take turns. The mouth moves, each syllable leaves it as an arc of dots, crosses the
 * gap and lights up the listener. The backs of the heads come loose and drift off.
 *
 * Both are the CC0 head in public/models/head.bin, sampled into points here; the same mesh, unseen,
 * hides what is behind it. Drawing runs only while the footer can be seen; prefers-reduced-motion
 * gets one still frame.
 */
import * as THREE from 'three';
import { PALETTE } from '../styles/palette';

const FOV = 20, DIST = 1 / Math.tan((FOV / 2) * (Math.PI / 180)); // the panel is 2 high at z = 0
const CROWN = 3.97, CHIN = -0.85, MOUTH = 0.02;                   // heights on the head model; it looks along +z
const LIPS = new THREE.Vector3(0, MOUTH, 2.62);
const TURN = 7.4, SAY = 9, BEAT = 0.29, FLY = 1.25;               // a round of the talk; syllables a turn, seconds apart; seconds to cross

const HEAD = /* glsl */ `
  uniform float uOpen;
  float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  // the lower jaw swings about a hinge in front of the ear
  vec3 jaw(vec3 p) {
    float w = ss(${(MOUTH + 0.05).toFixed(2)}, ${(MOUTH - 0.05).toFixed(2)}, p.y) * ss(0.3, 1.7, p.z) * ss(-1.9, -0.9, p.y);
    float a = uOpen * 0.15 * w, c = cos(a), s = sin(a); vec2 q = p.zy - vec2(0.2, 1.0);
    return vec3(p.x, q.y * c - q.x * s + 1.0, q.x * c + q.y * s + 0.2);
  }
`;
const SKIN = /* glsl */ `
  attribute vec3 aN;
  attribute vec4 aS;
  uniform float uTime, uPx, uIn, uHear, uAspect, uOver, uSide;
  uniform vec2 uMouse;
  uniform vec3 uDeep, uBody, uLit;
  varying vec3 vColor;
  varying float vA;
  ${HEAD}
  void main() {
    vec3 p = jaw(position), n0 = aN;
    // the back of the head comes loose and drifts away
    float back = ss(0.5, -2.2, p.z) * ss(-1.6, 0.6, p.y), go = fract(aS.x + uTime * (0.03 + 0.04 * aS.y));
    float off = step(0.34, aS.z) * pow(back, 1.3) * go;
    p += n0 * (pow(aS.w, 16.0) * 0.34 + off * (0.5 + 1.3 * aS.w)) + vec3(0.2 * sin(p.y * 2.0 + uTime * 0.5 + aS.w * 6.0), 0.55 * sin(p.y * 1.4 + uTime * 0.4), -1.6) * off;
    p += n0 * 0.012 * sin(uTime * (0.8 + aS.y) + aS.z * 40.0);
    p += normalize(aS.xyz - 0.5) * (0.4 + aS.w) * 3.4 * pow(1.0 - clamp(uIn * 1.35 - 0.35 * aS.y, 0.0, 1.0), 2.0);
    vec3 w = (modelMatrix * vec4(p, 1.0)).xyz, n = normalize(mat3(modelMatrix) * n0), V = normalize(cameraPosition - w);
    vec4 c = projectionMatrix * viewMatrix * vec4(w, 1.0);
    vec2 d = (c.xy / c.w - uMouse) * vec2(uAspect, 1.0);
    float r = length(d), near = exp(-r * r / 0.03) * uOver;
    w.xy += near * d / max(r, 0.001) * 0.07;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    // light from above and from the other one; the words that arrive add to it
    float key = max(0.0, dot(n, normalize(vec3(uSide * 0.45, 0.80, 0.42)))), fill = max(0.0, dot(n, normalize(vec3(uSide * 0.95, 0.05, 0.30))));
    float face = ss(0.6, 2.4, p.z), rim = pow(1.0 - max(0.0, dot(n, V)), 3.0);
    float light = off * 0.5 + clamp(0.07 + 0.60 * pow(key, 1.4) + fill * fill * (0.46 + 0.75 * uHear) + 0.62 * rim * (0.25 + 0.75 * face) + 0.10 * uHear * face, 0.0, 1.0);
    vColor = mix(mix(uDeep, uBody, ss(0.04, 0.5, light)), uLit, ss(0.55, 1.0, light));
    float px = uPx * mix(0.80, 1.22, light) * (0.8 + 0.4 * aS.y) * (1.0 - 0.3 * step(0.01, off));
    float words = mix(0.30, 1.0, ss(-0.36, -0.12, gl_Position.y / gl_Position.w)); // quiet behind the letters
    vA = min(1.0, px / 1.15) * step(fract(aS.w * 7.3), 0.17 + 1.15 * light) * ss(-2.9, -1.3, p.y) * ss(-0.02, 0.08, dot(n, V) + off * 3.0) * (1.0 - pow(go, 1.6) * step(0.01, off) * 0.92) * words * min(1.0, uIn * 2.0);
    gl_PointSize = max(px, 1.15);
    if (vA < 0.02) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);
  }
`;
/* What is said: arcs of dots that open from one mouth and reach the other face. */
const SPEECH = /* glsl */ `
  attribute vec4 aP; // who, syllable, place on the arc, depth
  attribute vec4 aS;
  uniform float uTime, uClock, uPx, uAspect, uOver;
  uniform vec2 uMouse, uFrom[2];
  uniform float uSaid[${SAY * 2}];
  uniform vec3 uWhite, uSilver, uHot, uAmber;
  varying vec3 vColor;
  varying float vA;
  float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  void main() {
    int who = int(aP.x + 0.5), k = int(aP.y + 0.5);
    float t = mod(uClock - aP.x * ${(TURN / 2).toFixed(2)}, ${TURN.toFixed(2)}) - aP.y * ${BEAT} - 0.20 * pow(aS.x, 2.2);
    float loud = uSaid[who * ${SAY} + k], dir = who == 0 ? 1.0 : -1.0;
    vec2 a = who == 0 ? uFrom[0] : uFrom[1], b = who == 0 ? uFrom[1] : uFrom[0];
    float gap = distance(a, b), g = t / ${FLY.toFixed(2)}, reach = gap * g * (1.0 - 0.10 * abs(aP.z)), f = aP.z * (0.50 + 0.10 * loud);
    vec3 w = vec3(a + vec2(dir * cos(f), sin(f)) * reach, aP.w * 0.22 * reach);
    w.xy += (aS.yz - 0.5) * (0.014 + 0.16 * g * gap * pow(aS.w, 3.0));
    w.y += 0.022 * sin(w.x * 7.0 - uTime * 2.4 + aS.x * 2.0) * min(1.0, g * 3.0);
    vec4 c = projectionMatrix * viewMatrix * vec4(w, 1.0);
    vec2 d = (c.xy / c.w - uMouse) * vec2(uAspect, 1.0);
    float r = length(d), near = exp(-r * r / 0.03) * uOver;
    w.xy += near * d / max(r, 0.001) * 0.07;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    vec3 mine = who == 0 ? mix(uSilver, uWhite, aS.y) : mix(uHot, uAmber, aS.y * 0.7), theirs = who == 0 ? uAmber : uSilver;
    vColor = mix(mine, theirs, ss(0.80, 1.0, g) * 0.8);
    float px = uPx * (0.80 + 0.75 * aS.w * aS.w) * (0.7 + 0.5 * loud);
    float words = mix(0.25, 1.0, ss(-0.36, -0.12, gl_Position.y / gl_Position.w));
    vA = min(1.0, px / 1.15) * step(0.0, g) * ss(0.0, 0.06, g) * ss(1.04, 0.88, g) * step(aS.z, 0.15 + loud) * (1.0 - 0.55 * abs(aP.z) * abs(aP.z)) * words;
    gl_PointSize = max(px, 1.15);
    if (vA < 0.02) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);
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

/** The head as a mesh with smooth normals (its file splits vertices, so they are welded first). */
async function loadHead(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const buf = await res.arrayBuffer(), v = new DataView(buf), n = v.getUint32(0, true), ni = v.getUint32(4, true);
  const min = [8, 12, 16].map((o) => v.getFloat32(o, true)), size = v.getFloat32(20, true), raw = new Int16Array(buf, 24, n * 3), index = new Uint16Array(buf, 24 + n * 6, ni);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), first = new Map<string, number>(), same = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = (raw[i * 3 + k] / 32767) * size + min[k];
    const key = `${raw[i * 3]},${raw[i * 3 + 1]},${raw[i * 3 + 2]}`;
    if (!first.has(key)) first.set(key, i);
    same[i] = first.get(key)!;
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), area = new Float32Array(ni / 3);
  let total = 0;
  for (let t = 0; t < ni; t += 3) {
    a.fromArray(pos, index[t] * 3); b.fromArray(pos, index[t + 1] * 3).sub(a); c.fromArray(pos, index[t + 2] * 3).sub(a);
    b.cross(c); total += b.length(); area[t / 3] = total;
    for (let k = 0; k < 3; k++) { const o = same[index[t + k]] * 3; nor[o] += b.x; nor[o + 1] += b.y; nor[o + 2] += b.z; }
  }
  for (let i = 0; i < n; i++) { a.fromArray(nor, same[i] * 3).normalize(); if (same[i] === i) a.toArray(nor, i * 3); }
  for (let i = 0; i < n; i++) if (same[i] !== i) for (let k = 0; k < 3; k++) nor[i * 3 + k] = nor[same[i] * 3 + k];
  /** Points spread evenly over the skin, in mixed order, so any first part of them covers it all. */
  const sample = (count: number) => {
    const P = new Float32Array(count * 3), N = new Float32Array(count * 3), S = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const at = ((i * 0.6180339887) % 1) * total;
      let lo = 0, hi = area.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (area[mid] < at) lo = mid + 1; else hi = mid; }
      let u = Math.random(), w = Math.random();
      if (u + w > 1) { u = 1 - u; w = 1 - w; }
      const [x, y, z] = [index[lo * 3] * 3, index[lo * 3 + 1] * 3, index[lo * 3 + 2] * 3];
      for (let k = 0; k < 3; k++) { P[i * 3 + k] = pos[x + k] * (1 - u - w) + pos[y + k] * u + pos[z + k] * w; N[i * 3 + k] = nor[x + k] * (1 - u - w) + nor[y + k] * u + nor[z + k] * w; }
      for (let k = 0; k < 4; k++) S[i * 4 + k] = Math.random();
    }
    return { P, N, S };
  };
  return { pos, nor, index, sample };
}

export async function mountTalkFaces(host: HTMLElement, { area, reduce }: { area: HTMLElement; reduce: boolean }) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true }); // throws without WebGL
  const head = await loadHead('/models/head.bin');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
  camera.position.z = DIST;

  const color = (h: string) => ({ value: new THREE.Color(h) }), R = Math.random;
  const shared = { uTime: { value: 0 }, uPx: { value: 2 }, uIn: { value: 0 }, uAspect: { value: 2.5 }, uOver: { value: 0 }, uMouse: { value: new THREE.Vector2(9, 9) } };
  const MANY = window.innerWidth < 760 ? 30000 : 105000, { P, N, S } = head.sample(MANY);
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.BufferAttribute(P, 3));
  skin.setAttribute('aN', new THREE.BufferAttribute(N, 3));
  skin.setAttribute('aS', new THREE.BufferAttribute(S, 4));
  const solid = new THREE.BufferGeometry();
  solid.setAttribute('position', new THREE.BufferAttribute(head.pos, 3));
  solid.setAttribute('aN', new THREE.BufferAttribute(head.nor, 3));
  solid.setIndex(new THREE.BufferAttribute(head.index, 1));

  const looks = [
    { uDeep: color('#474c57'), uBody: color(PALETTE.silver), uLit: color(PALETTE.white) },
    { uDeep: color('#7a2408'), uBody: color(PALETTE.signal), uLit: color(PALETTE.amber) },
  ];
  const heads = looks.map((look, i) => {
    const g = new THREE.Group(), side = i ? -1 : 1;
    const u = { ...shared, ...look, uOpen: { value: 0 }, uHear: { value: 0 }, uSide: { value: side } };
    const hide = new THREE.Mesh(solid, new THREE.ShaderMaterial({
      uniforms: u, colorWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 aN; ${HEAD} void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(jaw(position - aN * 0.07), 1.0); }`,
      fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
    }));
    const pts = new THREE.Points(skin, new THREE.ShaderMaterial({ vertexShader: SKIN, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false }));
    hide.frustumCulled = pts.frustumCulled = false;
    pts.renderOrder = 1;
    g.rotation.order = 'YXZ';
    g.add(hide, pts);
    scene.add(g);
    return { g, u, side };
  });

  /* The talk. Every turn has its own rhythm: some syllables loud, some soft, some left out. */
  const said = new Float32Array(SAY * 2), from = [new THREE.Vector2(), new THREE.Vector2()];
  const line = (who: number, turn: number) => {
    for (let k = 0; k < SAY; k++) {
      const r = Math.abs(Math.sin((turn * 31 + who * 17 + k) * 12.9898) * 43758.5453) % 1;
      said[who * SAY + k] = r < 0.2 && k ? 0 : 0.35 + 0.65 * r;
    }
  };
  const talk = { ...shared, uClock: { value: 0 }, uSaid: { value: said }, uFrom: { value: from }, uWhite: color(PALETTE.white), uSilver: color(PALETTE.silver), uHot: color(PALETTE.signal), uAmber: color(PALETTE.amber) };
  const EACH = window.innerWidth < 760 ? 620 : 1900, A: number[] = [], B: number[] = [];
  for (let who = 0; who < 2; who++) for (let k = 0; k < SAY; k++) for (let i = 0; i < EACH; i++) {
    A.push(who, k, clamp((R() + R() + R() - 1.5) / 1.1, -1, 1), R() * 2 - 1); B.push(R(), R(), R(), R());
  }
  const words = new THREE.BufferGeometry();
  words.setAttribute('position', new THREE.BufferAttribute(new Float32Array((A.length / 4) * 3), 3));
  words.setAttribute('aP', new THREE.Float32BufferAttribute(A, 4));
  words.setAttribute('aS', new THREE.Float32BufferAttribute(B, 4));
  const speech = new THREE.Points(words, new THREE.ShaderMaterial({ vertexShader: SPEECH, fragmentShader: FRAG, uniforms: talk, transparent: true, depthWrite: false }));
  speech.frustumCulled = false;
  speech.renderOrder = 2;
  scene.add(speech);

  let W = 0, H = 0, unit = 0.27, at = 1.4;
  const layout = () => {
    W = host.clientWidth; H = host.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = shared.uAspect.value = W / H;
    camera.updateProjectionMatrix();
    // crown just under the panel's top edge, chin by the tops of the letters; the faces a good way apart
    const top = 2 - (0.224 * W * 0.76) / (H / 2);
    unit = Math.min((top * 1.02) / (CROWN - CHIN), (W / H) * 0.118);
    at = (W / H) * 0.60;
    skin.setDrawRange(0, Math.round(clamp((unit * H) ** 2 * 6.4, 14000, MANY)));
    shared.uPx.value = clamp(1.3 + H / 1150, 1.45, 2.2) * renderer.getPixelRatio();
  };

  const want = { x: 0, y: 0, over: 0 }, look = { x: 0, y: 0 }, lips = new THREE.Vector3(), rounds = [-1, -1];
  let clock = 0;
  const pulse = (x: number) => Math.exp(-x * x);
  const step = (dt: number) => {
    clock += dt;
    shared.uTime.value = clock;
    shared.uIn.value = reduce ? 1 : Math.min(1, clock / 2.2);
    const t = reduce ? 1.75 : Math.max(0, clock - 1.5), k = 1 - Math.exp(-dt * 4);
    talk.uClock.value = reduce || clock > 1.5 ? t : -1;
    look.x += (want.x - look.x) * k; look.y += (want.y - look.y) * k;
    shared.uOver.value += (want.over - shared.uOver.value) * k;
    heads.forEach(({ g, u, side }, i) => {
      const mine = t - (i * TURN) / 2, round = Math.floor(mine / TURN);
      if (round !== rounds[i]) { rounds[i] = round; line(i, round); }
      const now = mine - round * TURN, theirs = (((t - ((1 - i) * TURN) / 2) % TURN) + TURN) % TURN;
      let open = 0, hear = 0;
      for (let s = 0; s < SAY; s++) {
        if (clock > 1.5 || reduce) open += said[i * SAY + s] * pulse((now - s * BEAT - 0.03) / 0.11);
        hear += said[(1 - i) * SAY + s] * pulse((theirs - s * BEAT - FLY * 0.93) / 0.22);
      }
      u.uOpen.value += (Math.min(1, open) - u.uOpen.value) * (reduce ? 1 : 1 - Math.exp(-dt * 30));
      u.uHear.value += (Math.min(1, hear) - u.uHear.value) * (reduce ? 1 : 1 - Math.exp(-dt * 12));
      const calm = Math.sin(clock * 0.6 + i * 2.1);
      g.scale.setScalar(unit);
      g.rotation.set(-0.05 + 0.02 * calm - 0.035 * u.uOpen.value + 0.03 * u.uHear.value + look.y * 0.05, side * (1.24 + 0.03 * Math.sin(clock * 0.43 + i)) + look.x * 0.10, 0);
      g.position.set(-side * at, 0.95 - CROWN * unit + 0.006 * calm, 0);
      g.updateMatrixWorld();
      lips.copy(LIPS).applyMatrix4(g.matrixWorld);
      from[i].set(lips.x + side * 0.02, lips.y);
    });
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
  if (!reduce) {
    area.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const b = host.getBoundingClientRect();
      want.x = ((e.clientX - b.left) / b.width) * 2 - 1; want.y = ((e.clientY - b.top) / b.height) * 2 - 1; want.over = 1;
      shared.uMouse.value.set(want.x, -want.y);
    }, { passive: true });
    area.addEventListener('pointerleave', () => { want.x = want.y = want.over = 0; });
  }
  layout();
  new ResizeObserver(() => { layout(); if (started && !raf) { step(0); draw(); } }).observe(host);

  return {
    start() { if (started) return; started = true; layout(); if (reduce) { step(0); draw(); } else sync(); },
    /** Draw only while it can be seen. */
    live(on: boolean) { live = on; sync(); },
  };
}

/**
 * Grow: the Earth as a solid object, in the hero's black lacquer and light. The oceans are gloss,
 * the continents stand up from them, matt and a shade lighter, with rounded edges. One orange stud
 * is the business; with the scroll more stud the land around it, further and further out, while the
 * globe grows and turns. With look: 'points' the same globe is drawn in particles instead, like the
 * hero mark (earthPoints.ts); the solid one stays, unseen, to hide its far side and cast the shadow.
 *
 * Lengths are in globe radii: the globe stays put and the frame around it changes, so the shadow
 * on the wall is worked out once. The relief is a normal map made here from the small land mask in
 * src/data/land.ts; nothing is downloaded.
 */
import * as THREE from 'three';
import { PALETTE } from '../styles/palette';
import { LAND } from '../data/land';
import { makeEarthPoints } from './earthPoints';

const TW = 1024, TH = 512;   // relief texture
const RISE = 0.012;          // how far the land stands up
const STUDS = 190;
const DIST = 7;
const TILT = 0.36;           // the axis, leaning as the Earth's does
const FROM = -(84 + 90) * (Math.PI / 180), TURN = { solid: 1.45, points: 0.92 }; // the side that faces us first, and the turn over the scroll
const HOME = [78, 22];       // lon, lat of the first stud: well in view at the start

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The sphere's own uv layout, so studs land on the painted continents. */
const place = (lon: number, lat: number) => {
  const p = ((lon + 180) * Math.PI) / 180, t = (lat * Math.PI) / 180;
  return new THREE.Vector3(-Math.cos(p) * Math.cos(t), Math.sin(t), Math.sin(p) * Math.cos(t));
};

/** Land as a smooth 0..1 height on a TW x TH grid: the coarse mask, blurred, then cut again. */
function relief() {
  const { w, h } = LAND;
  const bits = Uint8Array.from(atob(LAND.bits), (c) => c.charCodeAt(0));
  let a = new Float32Array(TW * TH), b = new Float32Array(TW * TH);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    const i = Math.floor((y * h) / TH) * w + Math.floor((x * w) / TW);
    a[y * TW + x] = (bits[i >> 3] >> (i & 7)) & 1;
  }
  // three box blurs each way are as good as a gaussian; sideways it widens toward the poles
  for (let n = 0; n < 3; n++) {
    for (let y = 0; y < TH; y++) {
      const r = Math.min(40, Math.round(3 / Math.max(0.08, Math.sin(((y + 0.5) / TH) * Math.PI)))), k = 1 / (2 * r + 1), o = y * TW;
      let s = 0;
      for (let x = -r; x <= r; x++) s += a[o + ((x + TW) % TW)];
      for (let x = 0; x < TW; x++) { b[o + x] = s * k; s += a[o + ((x + r + 1) % TW)] - a[o + ((x - r + TW) % TW)]; }
    }
    [a, b] = [b, a];
    const r = 3, k = 1 / (2 * r + 1);
    for (let x = 0; x < TW; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += a[Math.max(0, y) * TW + x];
      for (let y = 0; y < TH; y++) { b[y * TW + x] = s * k; s += a[Math.min(TH - 1, y + r + 1) * TW + x] - a[Math.max(0, y - r) * TW + x]; }
    }
    [a, b] = [b, a];
  }
  for (let i = 0; i < a.length; i++) a[i] = smooth(0.36, 0.62, a[i]);
  return a;
}

/** A half of the headline, from the middle of the globe, in css pixels: middle x, y (up) and half width, height. */
export type Word = [number, number, number, number];

export function mountEarth(host: HTMLElement, { area, reduce, look = 'solid' }: { area: HTMLElement; reduce: boolean; look?: 'solid' | 'points' }) {
  const drawn = look === 'points';
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); // throws without WebGL
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const bake = () => {
    const room = new THREE.Scene();
    room.background = new THREE.Color('#5b5d63');
    const box = (w: number, h: number, x: number, y: number, z: number, v: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(v, v, v), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    box(9, 3, -3, 9, 5, 9);
    box(2, 9, -10, 1, 3, 6);
    box(3, 6, 10, -1, 2, 3);
    box(12, 2, 0, -9, 3, 1.4);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const tex = pmrem.fromScene(room, 0.03).texture;
    pmrem.dispose();
    return tex;
  };

  const land = relief();
  const at = (x: number, y: number) => land[Math.min(TH - 1, Math.max(0, y)) * TW + ((x + TW) % TW)];
  const key = new THREE.DirectionalLight('#ffffff', 3.4);
  key.position.set(-3.4, 4.6, 6.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 9;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.001;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 18 });
  scene.add(key, key.target);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: drawn ? 0.12 : 0.17 }));
  wall.position.z = -1.45;
  wall.receiveShadow = true;
  scene.add(wall);

  /* Relief to textures: normals for the edges; colour, gloss and lacquer to tell land from sea. */
  const normal = new Uint8Array(TW * TH * 4), tone = new Uint8Array(TW * TH * 4), finish = new Uint8Array(TW * TH * 4);
  const sea = new THREE.Color('#14161b').convertLinearToSRGB(), ground = new THREE.Color('#434954').convertLinearToSRGB();
  for (let y = 0; y < TH; y++) {
    const squeeze = 1 / Math.max(0.12, Math.sin(((y + 0.5) / TH) * Math.PI));
    for (let x = 0; x < TW; x++) {
      const i = ((TH - 1 - y) * TW + x) * 4, v = at(x, y); // textures start at the bottom row
      let nx = -(at(x + 1, y) - at(x - 1, y)) * 2.6 * squeeze, ny = (at(x, y + 1) - at(x, y - 1)) * 2.6;
      const l = 1 / Math.hypot(nx, ny, 1); nx *= l; ny *= l;
      normal[i] = (nx * 0.5 + 0.5) * 255; normal[i + 1] = (ny * 0.5 + 0.5) * 255; normal[i + 2] = (l * 0.5 + 0.5) * 255; normal[i + 3] = 255;
      // the sea darkens a little right at the foot of the coast
      const foot = 1 - 0.55 * smooth(0, 0.12, v) * (1 - smooth(0.12, 0.6, v));
      tone[i] = (sea.r + (ground.r - sea.r) * v) * 255 * foot; tone[i + 1] = (sea.g + (ground.g - sea.g) * v) * 255 * foot; tone[i + 2] = (sea.b + (ground.b - sea.b) * v) * 255 * foot; tone[i + 3] = 255;
      finish[i] = (1 - 0.92 * v) * 255;          // clearcoat (red)
      finish[i + 1] = (0.62 + 0.16 * v) * 255;   // roughness (green); the sea's shine is its lacquer
      finish[i + 3] = 255;
    }
  }
  const tex = (data: Uint8Array, srgb = false) => {
    const t = new THREE.DataTexture(data, TW, TH);
    t.wrapS = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const finishMap = tex(finish);
  const skin = new THREE.MeshPhysicalMaterial({
    map: tex(tone, true), normalMap: tex(normal), roughness: 1, roughnessMap: finishMap, clearcoat: 0.9, clearcoatMap: finishMap, clearcoatRoughness: 0.09, envMapIntensity: 0.4,
  });
  const signal = new THREE.MeshPhysicalMaterial({ color: PALETTE.signal, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.3, emissive: PALETTE.signal, emissiveIntensity: 0.34 });
  const light = () => { skin.envMap = signal.envMap = bake(); };
  light();

  const lean = new THREE.Group(), axis = new THREE.Group(), globe = new THREE.Group();
  axis.rotation.z = -TILT;
  scene.add(lean);
  lean.add(axis);
  axis.add(globe);
  if (drawn) skin.colorWrite = false;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(drawn ? 0.985 : 1, 128, 80), skin);
  ball.castShadow = true;
  globe.add(ball);

  /* The studs: spread evenly over the land, in order of distance from the first. */
  const home = place(HOME[0], HOME[1]);
  const spots: { v: THREE.Vector3; d: number; size: number; s: number }[] = [];
  for (let i = 0; i < 1500; i++) {
    // evenly spread, then each nudged off its place so no rows show
    const j = (k: number) => (Math.abs(Math.sin(i * k + 1.3) * 43758.5) % 1) - 0.5;
    const y = 1 - (2 * (i + 0.5)) / 1500, lat = (Math.asin(y) * 180) / Math.PI + j(12.9) * 7;
    const lon = ((i * 137.508 + (j(78.2) * 7) / Math.max(0.3, Math.cos((lat * Math.PI) / 180)) + 360) % 360) - 180;
    if (lat < -56 || lat > 72) continue;
    if (at(Math.floor(((lon + 180) / 360) * TW), Math.floor(((90 - lat) / 180) * TH)) < 0.97) continue;
    const v = place(lon, lat), rnd = Math.abs(Math.sin(i * 91.7) * 43758.5) % 1;
    spots.push({ v, d: v.angleTo(home) + rnd * 0.35, size: 0.0105 + 0.0075 * rnd * rnd, s: 0 });
  }
  const skip = Math.max(1, spots.length / (drawn ? 130 : STUDS));
  const studs = [{ v: home, d: 0, size: 0.03, s: 0 }, ...spots.filter((_, i) => Math.floor(i / skip) !== Math.floor((i - 1) / skip) && spots[i].v.angleTo(home) > 0.09)].sort((a, b) => a.d - b.d);
  const pins = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), signal, studs.length);
  pins.frustumCulled = false;
  if (!drawn) globe.add(pins);
  const dots = drawn ? makeEarthPoints(globe, (v) => {
    const lat = Math.asin(v.y), lon = Math.atan2(v.z, -v.x); // place(), undone
    return at(Math.floor(((lon < 0 ? lon + 2 * Math.PI : lon) / (2 * Math.PI)) * TW), Math.floor((0.5 - lat / Math.PI) * TH));
  }, studs) : null;
  const m = new THREE.Matrix4(), q3 = new THREE.Vector3();
  /** Studs shrink out of the way where the headline crosses the globe, once it is there. */
  const clear = (v: THREE.Vector3) => (p < 0.4 ? 1 : 1 - smooth(0.4, 0.66, p) * (1 - smooth(band, band + 0.045, Math.abs(q3.copy(v).applyMatrix4(globe.matrixWorld).y))));
  const pin = (i: number) => {
    const { v, size, s } = studs[i], r = Math.max(1e-5, size * s * clear(v));
    m.makeScale(r, r, r).setPosition(v.x * (1 + RISE * 0.4), v.y * (1 + RISE * 0.4), v.z * (1 + RISE * 0.4));
    pins.setMatrixAt(i, m);
  };
  let raf = 0;
  let W = 0, H = 0, radius = 100, p = 0, clock = 0;
  let band = 0.105; // half height of the headline's strip across the globe
  studs.forEach((_, i) => pin(i));

  const want = { x: 0, y: 0, over: 0 }, now = { x: 0, y: 0, over: 0 }, mouse = { x: 9, y: 9 };
  let met = 0; // seconds it has been seen for: its points gather then
  const layout = () => {
    W = host.clientWidth; H = host.clientHeight;
    if (W && H) renderer.setSize(W, H, false);
    renderer.shadowMap.needsUpdate = true;
    band = window.innerWidth <= 700 ? 0.27 : 0.105; // two lines on phones
  };
  const step = (dt: number) => {
    clock += dt;
    const k = 1 - Math.exp(-dt * 4);
    now.x += (want.x - now.x) * k; now.y += (want.y - now.y) * k;
    globe.rotation.y = FROM + p * TURN[look] + clock * 0.035;
    lean.rotation.set(0.1 - now.y * 0.16, now.x * 0.24, 0);
    lean.updateMatrixWorld(true);
    const reach = 1 + (studs.length - 1) * Math.pow(p, 1.7), e = reduce || !raf ? 1 : 1 - Math.exp(-dt * 7); // at once when nothing is running
    if (dots) {
      met += dt;
      now.over += (want.over - now.over) * k;
      const g = reduce ? 0 : 1 - Math.min(1, met / 2.2);
      dots.update(clock, 1.1 * g * g * g, reach, mouse.x, mouse.y, now.over);
      return;
    }
    let moved = false;
    studs.forEach((q, i) => {
      const to = i < reach ? 1 : 0;
      if (q.s === to && (to === 0 || p < 0.4)) return;
      q.s += (to - q.s) * e;
      if (Math.abs(to - q.s) < 0.01) q.s = to;
      pin(i); moved = true;
    });
    if (moved) pins.instanceMatrix.needsUpdate = true;
  };
  const draw = () => {
    if (!W || !H) return;
    // the globe's outline is `radius` css pixels; a sphere looks a little larger than it is up close
    const w = (W / radius) * (DIST / Math.sqrt(DIST * DIST - 1)), h = (w * H) / W, n = 2, f = n / DIST;
    camera.position.set(0, 0, DIST);
    camera.projectionMatrix.makePerspective((-w / 2) * f, (w / 2) * f, (h / 2) * f, (-h / 2) * f, n, 30);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.render(scene, camera);
  };

  let last = 0;
  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    step(Math.min(0.05, last ? (t - last) / 1000 : 0.016));
    last = t;
    draw();
  };
  if (!reduce) {
    area.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      want.x = (e.clientX / window.innerWidth) * 2 - 1;
      want.y = 1 - (e.clientY / window.innerHeight) * 2;
      const b = host.getBoundingClientRect();
      mouse.x = ((e.clientX - b.left) / b.width) * 2 - 1; mouse.y = 1 - ((e.clientY - b.top) / b.height) * 2;
      want.over = 1;
    }, { passive: true });
    area.addEventListener('pointerleave', () => { want.x = want.y = want.over = 0; });
  }
  renderer.domElement.addEventListener('webglcontextrestored', () => { light(); renderer.shadowMap.needsUpdate = true; draw(); });
  layout();
  host.appendChild(renderer.domElement);
  new ResizeObserver(() => { layout(); draw(); }).observe(host);

  return {
    /** Growth 0..1, the globe's radius on the page in css pixels, and where the headline is. */
    set(growth: number, r: number, words: Word[] = []) {
      p = growth; radius = r;
      dots?.fit(r, renderer.getPixelRatio(), W / Math.max(1, H));
      if (dots) words.forEach((w, i) => dots.word[i].set(w[0] / r, w[1] / r, w[2] / r, w[3] / r));
      if (!raf) { step(0); draw(); }
    },
    /** Run only while it can be seen. */
    live(on: boolean) {
      if (on && !reduce && !raf) { last = 0; raf = requestAnimationFrame(frame); }
      else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
    },
  };
}

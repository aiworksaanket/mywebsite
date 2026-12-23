/**
 * Hero: the O of the OVM mark as a solid object.
 * Its three arcs (Build, Automate, Market) fly in and close one circle, the signal ball lands in
 * the gap, and the whole mark then turns slowly and leans toward the pointer.
 *
 * Everything is built in code (no model to download). `heroFit` says where the mark sits, and the
 * hero switches drawing off with `live(false)` while it can't be seen. For prefers-reduced-motion
 * it is one still frame.
 */
import * as THREE from 'three';
import { PALETTE } from '../styles/palette';
import { makePoints } from './markPoints';

/** Centre and radius of the whole mark, in css pixels from the host's top left corner. */
type Fit = (host: DOMRect) => { x: number; y: number; r: number };
type Opts = {
  fit: Fit;
  /** Another element whose size changes the fit. */
  watch?: HTMLElement;
  /** Where pointer movement is read from (the canvas itself never takes the pointer). */
  area: HTMLElement;
  reduce: boolean;
  /** Black lacquer, or the same mark drawn in particles (markPoints.ts). */
  look?: 'solid' | 'points';
};

const DEG = Math.PI / 180;
/* The logo's O: arcs in degrees, clockwise from +x like the SVG, on a circle of radius 1, with
   the ball at -45 degrees. Same proportions as the redrawn O (17.07 radius, 7.06 stroke). */
const ARCS = [[-11, 61.6], [98.7, 171.3], [208.4, 281]] as const;
const TUBE = 0.235;
const BALL = 0.285;
const REACH = 1.36; // radius that holds the whole mark, tilt included
const DIST = 9;
const FOV = 28;
/* Headline below the mark; keep in step with the media query in Hero.astro. */
const STACKED = '(max-width: 900px) and (max-aspect-ratio: 7/5)';

const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4);

/** Hero: in the free space the headline leaves, beside it on wide screens, above it on narrow ones. */
export const heroFit = (copy: HTMLElement): Fit => (box) => {
  const c = copy.getBoundingClientRect();
  const wrap = copy.parentElement!;
  const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64;
  if (!window.matchMedia(STACKED).matches) {
    const right = wrap.getBoundingClientRect().right - box.left - parseFloat(getComputedStyle(wrap).paddingRight);
    const left = c.right - box.left;
    return {
      x: (left + right) / 2,
      y: head + (box.height - head) / 2,
      r: Math.min(((right - left) / 2) * 0.96, ((box.height - head) / 2) * 0.88),
    };
  }
  const bottom = c.top - box.top;
  return { x: box.width * 0.54, y: head + (bottom - head) / 2, r: Math.min(((bottom - head) / 2) * 0.94, box.width * 0.44) };
};

export function mountMark(host: HTMLElement, { fit, watch, area, reduce, look = 'solid' }: Opts) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); // throws without WebGL
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.z = DIST;

  /* Studio reflections: a few light panels in a grey room, baked once into an environment map. */
  const bakeRoom = () => {
    const room = new THREE.Scene();
    room.background = new THREE.Color('#5b5d63');
    const panel = (w: number, h: number, x: number, y: number, z: number, v: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(v, v, v), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    panel(9, 3, -3, 9, 5, 9);
    panel(2, 9, -10, 1, 3, 6);
    panel(3, 6, 10, -1, 2, 3);
    panel(12, 2, 0, -9, 3, 1.4);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const tex = pmrem.fromScene(room, 0.03).texture;
    pmrem.dispose();
    room.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } });
    return tex;
  };

  const black = new THREE.MeshPhysicalMaterial({ color: '#17191f', roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.14, envMapIntensity: 0.42 });
  const signal = new THREE.MeshPhysicalMaterial({ color: PALETTE.signal, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.3, emissive: PALETTE.signal, emissiveIntensity: 0.3 });
  black.envMap = signal.envMap = bakeRoom();

  const key = new THREE.DirectionalLight('#ffffff', 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 7;
  key.shadow.blurSamples = 12;
  key.shadow.bias = -0.0004;

  // Only the shadow shows on this wall; the page background shows through the rest.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.17 }));
  wall.receiveShadow = true;
  scene.add(wall);

  const place = new THREE.Group(); // position and size on the page
  const tilt = new THREE.Group();  // lean, pointer
  const spin = new THREE.Group();  // the slow turn
  scene.add(place, key.target);
  place.add(tilt);
  tilt.add(spin);
  scene.add(key);

  // In particles the solid pieces stay, unseen: they hide the points behind them and cast the shadow.
  const points = look === 'points', shrink = points ? 0.955 : 1;
  if (points) { black.colorWrite = signal.colorWrite = false; wall.material.opacity = 0.12; }
  const cap = new THREE.SphereGeometry(TUBE * shrink, 40, 32);
  const arcs = ARCS.map(([a, b]) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.TorusGeometry(1, TUBE * shrink, 40, 96, (b - a) * DEG), black);
    body.rotation.z = -b * DEG;
    g.add(body);
    for (const q of [a, b]) {
      const end = new THREE.Mesh(cap, black);
      end.position.set(Math.cos(-q * DEG), Math.sin(-q * DEG), 0);
      g.add(end);
    }
    g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    const mid = (-(a + b) / 2) * DEG;
    spin.add(g);
    return { g, x: Math.cos(mid), y: Math.sin(mid), span: [a * DEG, b * DEG] as const };
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL * shrink, 56, 40), signal);
  ball.castShadow = true;
  const ballAt = Math.SQRT1_2;
  spin.add(ball);
  const dots = points ? makePoints(arcs, ball, TUBE, BALL) : null;

  let W = 0, H = 0;
  const layout = () => {
    const box = host.getBoundingClientRect();
    if (!box.width || !box.height) return;
    if (box.width !== W || box.height !== H) {
      W = box.width; H = box.height;
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    }
    const { x, y, r } = fit(box);
    const unit = (2 * DIST * Math.tan((FOV / 2) * DEG)) / H; // world units per css pixel at z = 0
    place.position.set((x - W / 2) * unit, (H / 2 - y) * unit, 0);
    const size = Math.max(0.05, (r * unit) / REACH);
    place.scale.setScalar(size);
    wall.position.z = -1.3 * size; // the shadow stays as close to a small mark as to a big one
    // on very large screens the light's shadow area grows with the mark
    const k = Math.max(1, size / 1.2);
    key.position.set(-3.6 * k, 5 * k, 6 * k);
    Object.assign(key.shadow.camera, { left: -4 * k, right: 4 * k, top: 4 * k, bottom: -4 * k, near: 1, far: 20 * k });
    key.shadow.camera.updateProjectionMatrix();
    dots?.fit(size / unit, renderer.getPixelRatio(), W / H);
  };

  const want = { x: 0, y: 0, over: 0 }, at = { x: 0, y: 0, over: 0 }, mouse = { x: 9, y: 9 };
  let open = 0, openAt = 0; // 0 closed .. 1 eased apart by scrolling
  const pose = (t: number) => {
    openAt += (open - openAt) * 0.12;
    arcs.forEach(({ g, x, y }, i) => {
      const k = 1 - easeOut((t - 0.15 * i) / 1.7);
      const d = k * 3.4 + openAt * 0.42;
      g.position.set(x * d, y * d, k * 2.5);
      g.rotation.set(k * 2, k * 1.5, 0);
    });
    const b = 1 - easeOut((t - 0.95) / 1.2);
    const d = 1 + openAt * 0.5;
    ball.position.set(ballAt * d, ballAt * d, b * 6 + openAt * 0.5);
    ball.scale.setScalar(points ? 1 : Math.max(0.001, 1 - b)); // particles gather instead of growing
    at.x += (want.x - at.x) * 0.05;
    at.y += (want.y - at.y) * 0.05;
    at.over += (want.over - at.over) * 0.08;
    dots?.update(t, arcs.map((_, i) => 1.5 * (1 - easeOut((t - 0.15 * i) / 2.3)) + openAt * 0.05), 1.5 * (1 - easeOut((t - 0.95) / 1.7)) + openAt * 0.05, mouse.x, mouse.y, at.over);
    spin.rotation.z = (reduce ? 0 : -t * 0.16) - openAt * 0.9;
    tilt.rotation.set(0.24 + at.y * 0.28 + (reduce ? 0 : Math.sin(t * 0.5) * 0.05), -0.5 + at.x * 0.42 + (reduce ? 0 : Math.cos(t * 0.4) * 0.07), 0);
  };
  const render = () => renderer.render(scene, camera);

  /* The clock only counts drawn frames, so a slow first frame never eats the entrance. */
  let raf = 0, clock = 0, last = 0, live = false, started = false;
  let slow = 0, seen = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? now - last : 16;
    last = now;
    clock += Math.min(50, dt);
    // Struggling device: draw fewer pixels instead of dropping frames.
    if (dpr > 1 && dt < 250 && ++seen > 20) {
      slow = dt > 26 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45) { dpr = Math.max(1, dpr * 0.7); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); layout(); slow = 0; }
    }
    pose(clock / 1000);
    render();
  };
  const sync = () => {
    const run = started && live && !reduce;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const still = () => { pose(reduce ? 9 : clock / 1000); render(); };

  const sized = new ResizeObserver(() => { layout(); if (started && !raf) still(); });
  sized.observe(host);
  if (watch) sized.observe(watch);
  if (!reduce) {
    area.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      want.x = (e.clientX / window.innerWidth) * 2 - 1;
      want.y = (e.clientY / window.innerHeight) * 2 - 1;
      const box = host.getBoundingClientRect();
      mouse.x = ((e.clientX - box.left) / box.width) * 2 - 1;
      mouse.y = 1 - ((e.clientY - box.top) / box.height) * 2;
      want.over = 1;
    }, { passive: true });
    area.addEventListener('pointerleave', () => { want.x = want.y = want.over = 0; });
  }
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    black.envMap = signal.envMap = bakeRoom();
    if (started && !raf) still();
  });

  return {
    /** Play the entrance (or draw the still frame). */
    start() { started = true; layout(); if (reduce) still(); else sync(); },
    /** Draw only while it can be seen. */
    live(on: boolean) { live = on; sync(); },
    /** 0..1: ease the arcs apart. */
    open(p: number) { open = p; },
  };
}

import * as THREE from 'three';
import { motionValue, springValue, animate, type MotionValue } from 'motion';

/**
 * Hero glass chain, rebuilt from the reference frame of the original site:
 * thin glass and enamel discs threaded along one arch, each disc facing along the arch
 * (a coin on a curved rod). Because neighbours are separated along the tangent and the
 * arch never bends tighter than a disc's radius, two discs can never interpenetrate;
 * `checkChain` proves it numerically for the whole loop.
 *
 * Motion drives every moving value: a linear conveyor loop, scroll progress through a
 * spring, and spring-smoothed pointer parallax.
 */

type Opts = { reduce: boolean; progress: MotionValue<number> };

const DISC_R = 3.1;
const DISC_T = 0.13; // ~3% of the radius, like the reference
const SPACING = 3.0; // arc distance between neighbours (~1 r)

/* ---------------------------------------------------------------- the arch */

function buildPath() {
  // Rises from below-left, crests near the top, descends toward the camera at lower-right.
  // The chain recedes in depth like a row of dominoes: it rises out of the lower-right
  // foreground (discs lying near-flat), crests while running back and left (faces turned
  // to the viewer), and drops away at the lower-left background.
  const pts = [
    [6.6, -10, 9.6], [5.6, -4.4, 7.0], [4.0, 0.0, 3.4], [1.6, 2.6, -1.6],
    [-1.2, 2.8, -6.6], [-4.0, 0.8, -10.8], [-6.0, -3.0, -13.6], [-7.2, -9.0, -15.2],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ------------------------------------------------------- intersection gate */

const _d = new THREE.Vector3(), _p0 = new THREE.Vector3(), _q = new THREE.Vector3();
/** Exact test for two thin discs (center, unit normal, radius), inflated by thickness. */
export function discsIntersect(c1: THREE.Vector3, n1: THREE.Vector3, c2: THREE.Vector3, n2: THREE.Vector3, r: number, t: number) {
  const R = r + t;
  _d.crossVectors(n1, n2);
  const det = _d.lengthSq();
  if (det < 1e-8) return Math.abs(_q.subVectors(c2, c1).dot(n1)) < t && c1.distanceTo(c2) < 2 * R;
  const h1 = n1.dot(c1), h2 = n2.dot(c2), k = n1.dot(n2);
  _p0.copy(n1).multiplyScalar((h1 - h2 * k) / det).addScaledVector(n2, (h2 - h1 * k) / det);
  _d.normalize();
  const span = (c: THREE.Vector3): [number, number] | null => {
    const s = _q.subVectors(c, _p0).dot(_d);
    const dist2 = _q.lengthSq() - s * s;
    if (dist2 >= R * R) return null;
    const half = Math.sqrt(R * R - dist2);
    return [s - half, s + half];
  };
  const a = span(c1), b = span(c2);
  return !!a && !!b && a[0] < b[1] && b[0] < a[1];
}

/* ------------------------------------------------------------------ meshes */

function discGeometry() {
  // Lathe profile with a fully rounded rim, so edges catch a soft line of light.
  // Profile in absolute units: flat underside, half-round rim, flat top (y is the disc axis).
  const h = DISC_T / 2, prof: THREE.Vector2[] = [new THREE.Vector2(0, -h)];
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI;
    prof.push(new THREE.Vector2(DISC_R - h + Math.cos(a) * h, Math.sin(a) * h));
  }
  prof.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(prof, 160);
}

function materials() {
  const frost = new THREE.MeshPhysicalMaterial({
    color: '#c8dcff', transmission: 1, roughness: 0.42, thickness: 0.35, ior: 1.5,
    attenuationColor: '#4a7cf0', attenuationDistance: 3,
    specularIntensity: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.5,
    // Frosted glass scatters light: a milky sheen lifts it above the background.
    sheen: 0.6, sheenColor: new THREE.Color('#7aa6ff'), sheenRoughness: 0.75,
  });
  frost.envMapIntensity = 0.6;
  const pale = frost.clone();
  pale.color = new THREE.Color('#d8e6ff');
  pale.attenuationColor = new THREE.Color('#7fb0ff');
  pale.attenuationDistance = 4;
  pale.roughness = 0.6;
  const navy = new THREE.MeshPhysicalMaterial({
    color: '#0a0f5a', roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3,
  });
  navy.envMapIntensity = 0.7;
  const cobalt = new THREE.MeshPhysicalMaterial({
    color: '#2448c8', roughness: 0.34, transmission: 0.3, thickness: 0.35,
    clearcoat: 0.85, clearcoatRoughness: 0.28,
  });
  cobalt.envMapIntensity = 0.8;
  // Repeating order taken from the reference: frost, navy, frost, cobalt, pale, frost, navy, cobalt
  return [frost, navy, frost, cobalt, pale, frost, navy, cobalt];
}

/* ------------------------------------------------------------------- mount */

export function mountChain(host: HTMLElement, { reduce, progress }: Opts) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // Background: the reference's vertical gradient, with a soft haze low in the frame.
  const bgc = document.createElement('canvas');
  bgc.width = 8; bgc.height = 512;
  const g = bgc.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#08298c');
  grad.addColorStop(0.55, '#0f47b8');
  grad.addColorStop(1, '#1f8fe6');
  g.fillStyle = grad; g.fillRect(0, 0, 8, 512);
  const bgTex = new THREE.CanvasTexture(bgc);
  bgTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = bgTex;
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(160, 80), new THREE.MeshBasicMaterial({ map: bgTex, toneMapped: false }));
  backdrop.position.z = -30;
  scene.add(backdrop);

  const pmrem = new THREE.PMREMGenerator(renderer);
  // Reflections come from the blue world itself (gradient dome + one soft light panel),
  // not a neutral grey studio, so dark enamel reads deep blue instead of slate.
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.MeshBasicMaterial({ map: bgTex, side: THREE.BackSide })));
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(40, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.6, 4.2), side: THREE.DoubleSide }));
  panel.position.set(-14, 34, 14);
  panel.lookAt(0, 0, 0);
  envScene.add(panel);
  scene.environment = pmrem.fromScene(envScene, 0.05).texture;
  scene.environmentIntensity = 0.8;
  scene.add(new THREE.HemisphereLight('#bcd6ff', '#0a2a80', 1.1));
  const key = new THREE.DirectionalLight('#e6f0ff', 1.6);
  key.position.set(-6, 9, 7);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120);

  const path = buildPath();
  const length = path.getLength();
  const count = Math.round(length / SPACING);
  const step = 1 / count; // arc-length fraction between neighbours
  const geo = discGeometry();
  const mats = materials();
  // Polished rim: the thin silver-blue edge line every disc in the reference carries.
  const rimGeo = new THREE.TorusGeometry(DISC_R - DISC_T * 0.5, DISC_T * 0.5, 10, 200).rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshPhysicalMaterial({ color: '#8fb0ff', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
  rimMat.envMapIntensity = 1.2;
  const discs = Array.from({ length: count }, (_, i) => {
    const m = new THREE.Mesh(geo, mats[i % mats.length]);
    m.add(new THREE.Mesh(rimGeo, rimMat));
    scene.add(m);
    return m;
  });

  // Pose every disc for a conveyor offset (0..1 wraps). Writes into the given arrays.
  const Y = new THREE.Vector3(0, 1, 0);
  const tan = new THREE.Vector3();
  const pose = (offset: number, cs: THREE.Vector3[], ns: THREE.Vector3[]) => {
    for (let i = 0; i < count; i++) {
      const u = (((i * step + offset) % 1) + 1) % 1;
      path.getPointAt(u, cs[i]);
      path.getTangentAt(u, ns[i]).normalize();
    }
  };
  const centers = discs.map(() => new THREE.Vector3());
  const normals = discs.map(() => new THREE.Vector3());

  /** Intersection gate: neighbours (and next-but-one) across a full conveyor cycle. */
  const checkChain = (samples = 400) => {
    const cs = discs.map(() => new THREE.Vector3()), ns = discs.map(() => new THREE.Vector3());
    let hits = 0;
    for (let s = 0; s < samples; s++) {
      pose(s / samples, cs, ns);
      for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
        if (discsIntersect(cs[i], ns[i], cs[j], ns[j], DISC_R, DISC_T)) hits++;
      }
    }
    return { discs: count, samples, pairsChecked: samples * (count * (count - 1)) / 2, intersections: hits };
  };
  (window as unknown as { __chainCheck?: typeof checkChain }).__chainCheck = checkChain;

  const layout = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 52 : 32;
    camera.updateProjectionMatrix();
    render();
  };

  // Motion: conveyor (linear loop), scroll (spring, passed in), pointer (springs).
  const drift = motionValue(0);
  const loop = reduce ? null : animate(drift, [0, 1], { duration: 70, ease: 'linear', repeat: Infinity });
  const px = motionValue(0), py = motionValue(0);
  const spx = springValue(px, { stiffness: 35, damping: 16 });
  const spy = springValue(py, { stiffness: 35, damping: 16 });
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    px.set(e.clientX / window.innerWidth - 0.5);
    py.set(e.clientY / window.innerHeight - 0.5);
  };
  if (!reduce) window.addEventListener('pointermove', onMove, { passive: true });

  function render() {
    const p = reduce ? 0 : Math.min(1, Math.max(0, progress.get()));
    const offset = (reduce ? 0.04 : drift.get()) + p * 0.12;
    pose(offset, centers, normals);
    for (let i = 0; i < count; i++) {
      discs[i].position.copy(centers[i]);
      tan.copy(normals[i]);
      discs[i].quaternion.setFromUnitVectors(Y, tan);
    }
    const narrow = camera.aspect < 0.9;
    // Scroll eases the camera in a touch, like the reference's slow push.
    camera.position.set(spx.get() * 0.9, (narrow ? 0.4 : 1.1) - spy.get() * 0.6, lerp(narrow ? 15.5 : 14, narrow ? 14.2 : 12.8, p));
    camera.lookAt(narrow ? 0.8 : 1.2, narrow ? 0.2 : 1.6, 0);
    renderer.render(scene, camera);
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
  const kick = () => { if (!reduce && !raf) raf = requestAnimationFrame(tick); };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) { loop?.play(); kick(); } else loop?.pause();
  });
  io.observe(host);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener('visibilitychange', onVis);
  if (reduce) { render(); setTimeout(render, 60); } else kick();

  host.classList.add('is-live');
  return () => {
    running = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
    loop?.stop();
    window.removeEventListener('pointermove', onMove);
    document.removeEventListener('visibilitychange', onVis);
    spx.destroy(); spy.destroy();
    renderer.dispose();
  };
}

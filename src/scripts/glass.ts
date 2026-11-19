import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

type Opts = { reduce: boolean; variant?: 'hero' | 'footer' | 'grow' };

/**
 * Live 3D scene: frosted glass and cobalt discs drifting through a blue-to-sky gradient.
 * The glass is physical (transmission), so it refracts the gradient and the discs behind it.
 */
export function mountGlass(host: HTMLElement, { reduce, variant = 'hero' }: Opts) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const bg = document.createElement('canvas');
  bg.width = 4; bg.height = 512;
  const g = bg.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#08348f');
  grad.addColorStop(0.5, '#1258cc');
  grad.addColorStop(1, '#2a9cf0');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 512);
  const bgTex = new THREE.CanvasTexture(bg);
  bgTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = bgTex;
  // A real backdrop surface, so the transmissive glass has the blue gradient to refract.
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshBasicMaterial({ map: bgTex, toneMapped: false }));
  backdrop.position.z = -14;
  scene.add(backdrop);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.65;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 16);

  const key = new THREE.DirectionalLight('#e8f6ff', 1.5);
  key.position.set(-5, 7, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#9fdcff', 3.2);
  rim.position.set(6, -3, -4);
  scene.add(rim);
  const top = new THREE.DirectionalLight('#ffffff', 1.4);
  top.position.set(0, 10, -6);
  scene.add(top);

  const frost = new THREE.MeshPhysicalMaterial({
    color: '#58b4ff', roughness: 0.3, transmission: 1, thickness: 1.4, ior: 1.45,
    clearcoat: 0.55, clearcoatRoughness: 0.12, attenuationColor: '#1468ff', attenuationDistance: 2.2,
    specularIntensity: 0.45, specularColor: new THREE.Color('#ffffff'),
  });
  frost.envMapIntensity = 0.45;
  const clear = frost.clone();
  clear.roughness = 0.08;
  clear.color = new THREE.Color('#7cc8ff');
  clear.attenuationDistance = 7;
  const cobalt = new THREE.MeshPhysicalMaterial({
    color: '#0a3ec4', roughness: 0.3, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.2, sheen: 0,
  });
  const pale = new THREE.MeshPhysicalMaterial({ color: '#4fb2ff', roughness: 0.25, transmission: 0.6, thickness: 0.6, clearcoat: 1 });

  const geo = new THREE.CylinderGeometry(1, 1, 0.34, 160, 1);
  // Bright polished rim so each disc reads as a thick lens, not a flat ellipse.
  const rimLight = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, emissive: '#bdf2ff', emissiveIntensity: 0.75 });
  const rimDark = new THREE.MeshPhysicalMaterial({ color: '#7fd0ff', roughness: 0.1, clearcoat: 1, emissive: '#3fb6ff', emissiveIntensity: 0.6 });
  // [x, y, z, radius, rotX, rotY, rotZ, material]
  const layout: [number, number, number, number, number, number, number, THREE.Material][] =
    variant === 'grow'
      ? [
          // A rising stair of discs: growth, left to right.
          [-6.5, -3.6, -1, 1.6, 1.0, 0.4, 0.15, frost],
          [-3.6, -2.2, -0.5, 2.1, 1.05, 0.3, 0.1, clear],
          [-0.4, -0.4, 0, 2.6, 1.1, 0.15, 0.05, cobalt],
          [3.2, 1.7, 0.5, 3.1, 1.15, -0.1, -0.05, frost],
          [7.2, 4.2, -1, 3.6, 1.2, -0.35, -0.1, clear],
          [9.5, -3.5, -4, 2.4, 0.85, -0.5, 0.2, pale],
        ]
      : variant === 'hero'
      ? [
          [-6.2, 1.4, -3, 2.9, 1.1, 0.55, 0.2, cobalt],
          [-2.4, 2.2, -1.5, 3.3, 1.2, 0.25, -0.15, frost],
          [2.6, 1.6, -0.5, 3.6, 1.25, -0.2, 0.1, clear],
          [5.9, -2.4, 1.2, 3.0, 0.85, -0.55, -0.25, cobalt],
          [-7.2, -3.6, 0.8, 2.2, 0.85, 0.35, 0.3, pale],
          [0.4, -4.4, 2.2, 2.4, 0.85, 0.1, 0.05, frost],
          [8.4, 4.0, -4.5, 2.6, 1.15, -0.7, 0.2, frost],
        ]
      : [
          [-5.5, 3.5, -2, 3.2, 1.15, 0.5, 0.2, cobalt],
          [4.5, 3.8, -1, 3.4, 1.2, -0.3, -0.1, frost],
          [0.5, -3.8, 0, 3.0, 0.85, 0.2, 0.1, clear],
          [-8, -3, 1, 2.4, 0.95, 0.4, -0.2, frost],
          [8.5, -3.4, -2, 2.6, 0.85, -0.4, 0.3, cobalt],
        ];

  const discs = layout.map(([x, y, z, r, rx, ry, rz, m], i) => {
    const edge = m === cobalt ? rimDark : rimLight;
    const mesh = new THREE.Mesh(geo, [edge, m, m]);
    mesh.position.set(x, y, z);
    mesh.scale.set(r, 1, r);
    mesh.rotation.set(rx, ry, rz);
    scene.add(mesh);
    return { mesh, base: mesh.position.clone(), rot: mesh.rotation.clone(), phase: i * 1.7, amp: 0.25 + (i % 3) * 0.12 };
  });

  const layout2 = () => {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 44 : 30;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(layout2);
  ro.observe(host);
  layout2();

  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    target.x = (e.clientX / window.innerWidth - 0.5) * 2;
    target.y = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  const clock = new THREE.Clock();
  let running = true, raf = 0, visible = true;
  const frame = () => {
    const t = reduce ? 2 : clock.getElapsedTime();
    cur.x += (target.x - cur.x) * 0.035;
    cur.y += (target.y - cur.y) * 0.035;
    camera.position.x = cur.x * 0.7;
    camera.position.y = -cur.y * 0.45;
    camera.lookAt(0, 0, 0);
    discs.forEach((d) => {
      d.mesh.position.y = d.base.y + Math.sin(t * 0.35 + d.phase) * d.amp;
      d.mesh.position.x = d.base.x + Math.cos(t * 0.22 + d.phase) * d.amp * 0.6;
      d.mesh.rotation.x = d.rot.x + Math.sin(t * 0.28 + d.phase) * 0.08;
      d.mesh.rotation.z = d.rot.z + Math.cos(t * 0.2 + d.phase) * 0.06;
    });
    renderer.render(scene, camera);
    if (running && visible && !reduce) raf = requestAnimationFrame(frame);
  };
  frame();
  if (reduce) setTimeout(frame, 60);

  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && running && !reduce) { cancelAnimationFrame(raf); frame(); }
  });
  io.observe(host);

  host.classList.add('is-live');
  return () => {
    running = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
    window.removeEventListener('pointermove', onMove);
    renderer.dispose();
  };
}

export const canWebGL = () => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
};

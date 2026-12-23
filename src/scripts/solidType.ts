/** Letters of the site's typeface as solid shapes, used by the Let's Talk scene (talk3d.ts). */
import * as THREE from 'three';

/** "M.. L.. Q.. Z" (1/1000 em, y up) to shapes with their counters. */
export function outline(d: string): THREE.Shape[] {
  const path = new THREE.ShapePath();
  for (const [, op, nums] of d.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const n = nums.trim().split(/\s+/).map((v) => +v / 1000);
    if (op === 'M') path.moveTo(n[0], n[1]);
    else if (op === 'L') path.lineTo(n[0], n[1]);
    else if (op === 'Q') path.quadraticCurveTo(n[0], n[1], n[2], n[3]);
  }
  return path.toShapes(false);
}

/** Extruded back from z = 0. The edge swells outward, so the face keeps the type's exact weight.
    Material 0 is the face, material 1 the body. */
export function solid(shapes: THREE.Shape[], depth: number, bevel = 0.007): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shapes, { depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 9 });
  g.translate(0, 0, bevel - depth);
  return g;
}

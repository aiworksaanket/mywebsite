// Converts the head into the compact mesh the hero samples its particles from.
//
//   node scripts/build-head.mjs path/to/head.glb
//
// Source: the "Head (Sculpting) - Realistic" base mesh from Blender's Human Base Meshes bundle
// (CC0, Blender Foundation), exported by scripts/export-head.py. Only the positions and
// triangles are kept; the collar is cut off below the neck.
//
// Output (public/models/head.bin, little endian):
//   u32 vertexCount, u32 indexCount, f32 min[3], f32 scale,
//   i16 positions[vertexCount * 3] (0..32767 over the bounding box), u16 indices[indexCount]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const src = process.argv[2];
if (!src) { console.error('usage: node scripts/build-head.mjs <head.glb>'); process.exit(1); }
const b = readFileSync(src);
const jsonLen = b.readUInt32LE(12);
const gltf = JSON.parse(b.subarray(20, 20 + jsonLen).toString());
const bin = b.subarray(20 + jsonLen + 8);
const read = (i) => {
  const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView];
  const off = bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0);
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type] * a.count;
  const buf = bin.buffer.slice(off, off + n * (a.componentType === 5126 ? 4 : 2));
  return a.componentType === 5126 ? new Float32Array(buf) : new Uint16Array(buf);
};
const prim = gltf.meshes[0].primitives[0];
const P = read(prim.attributes.POSITION);
const I = read(prim.indices);

const CUT = -3.0; // model units; the chin is near y = -0.4, the collar starts below -2.6
const remap = new Int32Array(P.length / 3).fill(-1);
const pos = [], idx = [];
for (let t = 0; t < I.length; t += 3) {
  const tri = [I[t], I[t + 1], I[t + 2]];
  if (tri.every((v) => P[v * 3 + 1] < CUT)) continue;
  for (const v of tri) {
    if (remap[v] < 0) { remap[v] = pos.length / 3; pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); }
    idx.push(remap[v]);
  }
}
const n = pos.length / 3;
const min = [0, 1, 2].map((k) => Math.min(...pos.filter((_, i) => i % 3 === k)));
const max = [0, 1, 2].map((k) => Math.max(...pos.filter((_, i) => i % 3 === k)));
const scale = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);

const out = Buffer.alloc(24 + n * 6 + idx.length * 2 + 2);
out.writeUInt32LE(n, 0); out.writeUInt32LE(idx.length, 4);
min.forEach((m, k) => out.writeFloatLE(m, 8 + k * 4));
out.writeFloatLE(scale, 20);
let o = 24;
for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { out.writeInt16LE(Math.round(((pos[i * 3 + k] - min[k]) / scale) * 32767), o); o += 2; }
for (const v of idx) { out.writeUInt16LE(v, o); o += 2; }
mkdirSync('public/models', { recursive: true });
writeFileSync('public/models/head.bin', out.subarray(0, o));
console.log(`head.bin: ${n} vertices, ${idx.length / 3} triangles, ${o} bytes`);

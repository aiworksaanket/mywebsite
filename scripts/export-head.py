# Exports the hero's head from Blender's Human Base Meshes bundle (CC0, Blender Foundation,
# https://www.blender.org/download/demo-files/#assets) as a GLB in the hero's model frame.
#
#   blender -b human_base_meshes_bundle.blend --python scripts/export-head.py -- out.glb
#   node scripts/build-head.mjs out.glb
#
# Uses "Head (Sculpting) - Realistic": a neutral, bald, sculpted head with both eyeballs. The
# multires level is applied, the parts are joined and triangulated, and the result is scaled
# and moved so the near eye sits at y 1.6, z 1.95 (+ the eyeball's radius) and the crown at
# y 3.97, the frame src/scripts/vision.ts is tuned in.
out = sys.argv[sys.argv.index('--') + 1]
names = ['GEO-head_sculpting_realistic', 'GEO-head_sculpting_realistic.sclera.L', 'GEO-head_sculpting_realistic.sclera.R']
objs = [bpy.data.objects[n] for n in names]
for o in bpy.data.objects:
    o.hide_set(False); o.hide_viewport = False; o.select_set(False)
head = objs[0]
for m in head.modifiers:
    if m.type == 'MULTIRES':
        print('multires total', m.total_levels, 'levels', m.levels)
        m.levels = min(2, m.total_levels)
bpy.context.view_layer.objects.active = head
for m in list(head.modifiers):
    bpy.ops.object.modifier_apply(modifier=m.name)

# landmarks in world space (blender: Z up, face toward -Y)
def wverts(o): return [o.matrix_world @ v.co for v in o.data.vertices]
hv = wverts(head)
crown = max(v.z for v in hv)
cx = (max(v.x for v in hv) + min(v.x for v in hv)) / 2
eyes = []
for o in objs[1:]:
    vs = wverts(o); c = sum(vs, mathutils.Vector()) / len(vs); eyes.append(c)
eye = min(eyes, key=lambda c: c.x)  # character's right eye (x < 0)
print('crown', crown, 'eye', tuple(eye), 'eyes', [tuple(e) for e in eyes], 'cx', cx)
s = (3.97 - 1.6) / (crown - eye.z)
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = head
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
j = bpy.context.active_object
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = j.data
# into the hero's model frame (exported glTF is Y up, +Z forward): eye -> (?, 1.6, 1.95)
for v in me.vertices:
    x, y, z = v.co
    v.co = mathutils.Vector((s * (x - cx), s * (y - eye.y), s * (z - eye.z) + 1.6))  # still blender axes
# blender -> glTF axis swap happens on export: glTF (x, z, -y); so Z_gltf = -s*(y-eye.y) -> add 1.95 via blender y
for v in me.vertices:
    v.co.y -= 1.95
print('scale', s, 'eye x after', s * (eye.x - cx))
# triangulate
import bmesh
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
print('verts', len(me.vertices), 'tris', len(me.polygons))
for o in bpy.data.objects: o.select_set(False)
j.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format='GLB', export_normals=False, export_texcoords=False, export_materials='NONE', export_apply=True, export_yup=True)

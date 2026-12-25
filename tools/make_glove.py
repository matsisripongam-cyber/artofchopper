"""Art of Chopper: plain yellow leather riding glove (blank, no artwork).
Builds the glove from metaballs (palm, fingers, thumb, cuff), converts to a
smooth mesh, opens the cuff, adds wall thickness and a gathered wrist, then
saves glove.blend and exports glove.glb for the web designer.
Run inside Blender, or with the bpy module:  python make_glove.py <out_dir>
Units are metres, sized as an L glove, fingers along +Z, back of hand facing -Y."""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Quaternion

OUT = sys.argv[-1] if len(sys.argv) > 1 and os.path.isdir(sys.argv[-1]) else os.path.expanduser('~')

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

# ---------- body: signed distance field, smooth unions, marching cubes ----------
import numpy as np
from skimage.measure import marching_cubes

H = 0.0011                                   # voxel size, metres
xs = np.arange(-0.075, 0.105, H); ys = np.arange(-0.035, 0.035, H); zs = np.arange(-0.085, 0.200, H)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)

def capsule(a, b, r):
    a = np.array(a); b = np.array(b); ba = b - a
    px, py, pz = X - a[0], Y - a[1], Z - a[2]
    t = np.clip((px * ba[0] + py * ba[1] + pz * ba[2]) / ba.dot(ba), 0, 1)
    return np.sqrt((px - t * ba[0]) ** 2 + (py - t * ba[1]) ** 2 + (pz - t * ba[2]) ** 2) - r

def rbox(c, he, r):
    qx = np.abs(X - c[0]) - he[0] + r; qy = np.abs(Y - c[1]) - he[1] + r; qz = np.abs(Z - c[2]) - he[2] + r
    out = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
    return out + np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0) - r

def ellip(c, rr):
    # cheap ellipsoid distance (good enough near the surface)
    k0 = np.sqrt(((X - c[0]) / rr[0]) ** 2 + ((Y - c[1]) / rr[1]) ** 2 + ((Z - c[2]) / rr[2]) ** 2)
    k1 = np.sqrt(((X - c[0]) / rr[0] ** 2) ** 2 + ((Y - c[1]) / rr[1] ** 2) ** 2 + ((Z - c[2]) / rr[2] ** 2) ** 2) + 1e-9
    return k0 * (k0 - 1) / k1

# palm: a soft slab, a little fuller across the knuckles and the heel of the hand
d = rbox((0.002, 0.0, 0.046), (0.041, 0.0125, 0.046), 0.011)
d = smin(d, ellip((0.0, 0.003, 0.050), (0.040, 0.0165, 0.040)), 0.010)
# cuff, flaring toward the hem
d = smin(d, rbox((0.002, 0.0, -0.036), (0.046, 0.0150, 0.040), 0.012), 0.014)
d = smin(d, rbox((0.002, 0.0, -0.062), (0.050, 0.0165, 0.016), 0.012), 0.010)
# fingers (x at knuckle, length, radius, splay): joined to each other with a hard
# union so the gaps between them stay open, then blended into the palm
fing = None
for x, L, r, sp in ((-0.0318, 0.060, 0.0087, -0.007), (-0.0106, 0.075, 0.0094, -0.0025),
                    (0.0106, 0.082, 0.0097, 0.001), (0.0318, 0.075, 0.0094, 0.0045)):
    base = np.array((x, 0.0005, 0.086)); tip = base + np.array((sp, 0.001, L))
    c = capsule(base, tip, r); fing = c if fing is None else np.minimum(fing, c)
d = smin(d, fing, 0.007)
# thumb, two segments from the side of the palm
tb, tm, tt = (0.036, -0.004, 0.034), (0.060, -0.006, 0.064), (0.071, -0.006, 0.096)
d = smin(d, capsule(tb, tm, 0.0125), 0.010)
d = smin(d, capsule(tm, tt, 0.0112), 0.004)

verts, faces, _, _ = marching_cubes(d, level=0.0, spacing=(H, H, H))
verts += np.array((xs[0], ys[0], zs[0]))
me = bpy.data.meshes.new('Glove')
me.from_pydata([tuple(v) for v in verts], [], [tuple(f[::-1]) for f in faces])
me.update()
glove = bpy.data.objects.new('Glove', me)
scn.collection.objects.link(glove)
bpy.context.view_layer.objects.active = glove
glove.select_set(True)

# ---------- open the cuff hem ----------
HEM = -0.074
bm = bmesh.new(); bm.from_mesh(glove.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, HEM), plane_no=(0, 0, 1), clear_inner=True)
# gathered elastic wrist: a soft waist with small ripples at z ~ 0.004
for v in bm.verts:
    z = v.co.z
    w = math.exp(-((z - 0.004) / 0.010) ** 2)
    ang = math.atan2(v.co.y, v.co.x)
    k = 1.0 - 0.07 * w - 0.012 * w * math.sin(ang * 22)
    v.co.x *= k; v.co.y *= k
bm.to_mesh(glove.data); bm.free()

# ---------- clean up and smooth ----------
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0004)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')

sm = glove.modifiers.new('Smooth', 'SMOOTH'); sm.iterations = 6; sm.factor = 0.6
sol = glove.modifiers.new('Wall', 'SOLIDIFY'); sol.thickness = 0.0018; sol.offset = -1; sol.use_even_offset = True
dec = glove.modifiers.new('Web', 'DECIMATE'); dec.ratio = 0.12
for m in list(glove.modifiers):
    bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.object.shade_smooth()
try:
    bpy.ops.object.shade_auto_smooth(angle=math.radians(50))
except Exception:
    pass

# ---------- leather material (single yellow) ----------
mat = bpy.data.materials.new('Leather_Yellow')
mat.use_nodes = True
bsdf = mat.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Base Color'].default_value = (0.80, 0.56, 0.07, 1)   # deerskin yellow (linear)
bsdf.inputs['Roughness'].default_value = 0.62
bsdf.inputs['Specular IOR Level'].default_value = 0.35 if 'Specular IOR Level' in bsdf.inputs else 0
glove.data.materials.append(mat)

# origin at the centre of the hand
bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
glove.location = (0, 0, 0)

# ---------- simple studio for previews ----------
cam_data = bpy.data.cameras.new('Cam'); cam = bpy.data.objects.new('Cam', cam_data); scn.collection.objects.link(cam)
cam.location = (0.0, -0.62, 0.0); cam.rotation_euler = (math.radians(90), 0, 0); cam_data.lens = 60
scn.camera = cam
for name, loc, en in (('Key', (0.3, -0.4, 0.4), 30), ('Fill', (-0.4, -0.3, 0.1), 12), ('Rim', (0, 0.4, 0.3), 18)):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = en; ld.size = 0.4
    lo = bpy.data.objects.new(name, ld); lo.location = loc; scn.collection.objects.link(lo)
    lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
scn.world = bpy.data.worlds.new('World'); scn.world.color = (0.03, 0.03, 0.03)

tris = sum(len(p.vertices) - 2 for p in glove.data.polygons)
print('GLOVE_TRIS', tris, 'DIMS', tuple(round(d, 3) for d in glove.dimensions))

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'aoc_glove.blend'))
bpy.ops.object.select_all(action='DESELECT'); glove.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'glove.glb'), export_format='GLB', use_selection=True,
                          export_apply=True, export_yup=True, export_normals=True, export_materials='EXPORT')
print('SAVED', OUT)

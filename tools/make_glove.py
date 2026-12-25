"""Art of Chopper: plain yellow leather riding glove (blank, no artwork).
Builds the glove from metaballs (palm, fingers, thumb, cuff), converts to a
smooth mesh, opens the cuff, adds wall thickness and a gathered wrist, then
saves glove.blend and exports glove.glb for the web designer.
Run inside Blender, or with the bpy module:  python make_glove.py <out_dir>
Units are metres, sized as an L glove, fingers along +Z, back of hand facing -Y."""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Quaternion

OUT = sys.argv[-1] if len(sys.argv) > 1 and os.path.isdir(sys.argv[-1]) else os.path.expanduser('~')

if bpy.app.background:                       # command line: start from an empty file
    bpy.ops.wm.read_factory_settings(use_empty=True); scn = bpy.context.scene
else:                                        # inside an open Blender: build in a new scene, leave the user's work alone
    scn = bpy.data.scenes.new('AOC Glove'); bpy.context.window.scene = scn

# ---------- body: signed distance field, smooth unions, marching cubes ----------
import numpy as np

H = 0.0011                                   # voxel size, metres
xs = np.arange(-0.075, 0.105, H); ys = np.arange(-0.035, 0.035, H); zs = np.arange(-0.085, 0.200, H)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')


def surface_nets(d, h, origin):
    """Naive surface nets in pure numpy (no extra packages, runs in any Blender)."""
    m = d < 0
    nx, ny, nz = d.shape
    C = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
    corner = lambda a, b, c: m[a:nx - 1 + a, b:ny - 1 + b, c:nz - 1 + c]
    cnt = sum(corner(*k).astype(np.int8) for k in C)
    act = (cnt > 0) & (cnt < 8)
    acc = np.zeros(act.shape + (3,), np.float32); num = np.zeros(act.shape, np.float32)
    E = [((0,0,0),(1,0,0)),((0,1,0),(1,1,0)),((0,0,1),(1,0,1)),((0,1,1),(1,1,1)),
         ((0,0,0),(0,1,0)),((1,0,0),(1,1,0)),((0,0,1),(0,1,1)),((1,0,1),(1,1,1)),
         ((0,0,0),(0,0,1)),((1,0,0),(1,0,1)),((0,1,0),(0,1,1)),((1,1,0),(1,1,1))]
    val = lambda a, b, c: d[a:nx - 1 + a, b:ny - 1 + b, c:nz - 1 + c]
    for p, q in E:
        va, vb = val(*p), val(*q); cross = (va < 0) != (vb < 0)
        t = np.clip(va / np.where(va == vb, 1e-9, va - vb), 0, 1)
        for ax in range(3):
            acc[..., ax] += np.where(cross, p[ax] + t * (q[ax] - p[ax]), 0)
        num += cross
    idx = np.full(act.shape, -1, np.int64); idx[act] = np.arange(act.sum())
    I, J, K = np.nonzero(act)
    verts = (np.stack([I, J, K], 1) + acc[act] / num[act][:, None]) * h + origin
    faces = []
    # x edges: cells (i, j-1|j, k-1|k)
    e = m[:-1, 1:-1, 1:-1] != m[1:, 1:-1, 1:-1]; i, j, k = np.nonzero(e); j += 1; k += 1; s = m[i, j, k]
    q = np.stack([idx[i, j-1, k-1], idx[i, j, k-1], idx[i, j, k], idx[i, j-1, k]], 1); q[s] = q[s][:, ::-1]; faces.append(q)
    e = m[1:-1, :-1, 1:-1] != m[1:-1, 1:, 1:-1]; i, j, k = np.nonzero(e); i += 1; k += 1; s = m[i, j, k]
    q = np.stack([idx[i-1, j, k-1], idx[i-1, j, k], idx[i, j, k], idx[i, j, k-1]], 1); q[s] = q[s][:, ::-1]; faces.append(q)
    e = m[1:-1, 1:-1, :-1] != m[1:-1, 1:-1, 1:]; i, j, k = np.nonzero(e); i += 1; j += 1; s = m[i, j, k]
    q = np.stack([idx[i-1, j-1, k], idx[i, j-1, k], idx[i, j, k], idx[i-1, j, k]], 1); q[s] = q[s][:, ::-1]; faces.append(q)
    f = np.concatenate(faces); f = f[(f >= 0).all(1)]
    return verts, f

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

# proportions follow a plain deerskin driver glove: broad palm, short full
# fingers with narrow slits between them, a gathered wrist and a short flared cuff
d = rbox((0.002, 0.0, 0.050), (0.0435, 0.0130, 0.046), 0.012)
d = smin(d, ellip((0.0, 0.003, 0.054), (0.042, 0.0170, 0.038)), 0.010)
d = smin(d, rbox((0.002, 0.0, 0.004), (0.0405, 0.0130, 0.014), 0.011), 0.012)        # wrist
d = smin(d, rbox((0.002, 0.0, -0.022), (0.0465, 0.0155, 0.016), 0.012), 0.012)      # cuff
d = smin(d, rbox((0.002, 0.0, -0.044), (0.0515, 0.0175, 0.012), 0.012), 0.008)      # flared hem
fing = None
for x, L, r, sp in ((-0.0338, 0.053, 0.0101, -0.004), (-0.0113, 0.066, 0.0111, -0.0015),
                    (0.0113, 0.073, 0.0114, 0.0008), (0.0338, 0.067, 0.0110, 0.003)):
    base = np.array((x, 0.0008, 0.090)); tip = base + np.array((sp, 0.0012, L))
    c = capsule(base, tip, r); fing = c if fing is None else np.minimum(fing, c)
d = smin(d, fing, 0.008)
tb, tm, tt = (0.037, -0.004, 0.036), (0.061, -0.007, 0.063), (0.071, -0.007, 0.092)
d = smin(d, capsule(tb, tm, 0.0138), 0.011)
d = smin(d, capsule(tm, tt, 0.0122), 0.004)
# welted side seam down the little-finger edge
d = smin(d, capsule((-0.0405, -0.0128, -0.040), (-0.0395, -0.0118, 0.084), 0.0011), 0.0018)

verts, faces = surface_nets(d, H, np.array((xs[0], ys[0], zs[0])))
me = bpy.data.meshes.new('Glove')
me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
me.update()
glove = bpy.data.objects.new('Glove', me)
scn.collection.objects.link(glove)
bpy.context.view_layer.objects.active = glove
glove.select_set(True)

# ---------- open the cuff hem ----------
HEM = -0.054
bm = bmesh.new(); bm.from_mesh(glove.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, HEM), plane_no=(0, 0, 1), clear_inner=True)
# gathered elastic wrist: pleats across the back of the hand (back faces -y)
for v in bm.verts:
    z = v.co.z
    w = math.exp(-((z - 0.005) / 0.008) ** 2)
    v.co.x *= 1.0 - 0.05 * w
    if v.co.y < 0:
        v.co.y -= w * 0.0019 * (0.5 + 0.5 * math.sin(v.co.x * 2 * math.pi / 0.0062)) * min(1, -v.co.y / 0.008)
bm.to_mesh(glove.data); bm.free()

# ---------- clean up and smooth ----------
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0004)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')

sm = glove.modifiers.new('Smooth', 'SMOOTH'); sm.iterations = 5; sm.factor = 0.55
tex = bpy.data.textures.new('Wrinkle', 'CLOUDS'); tex.noise_scale = 0.012; tex.noise_depth = 2
dis = glove.modifiers.new('Wrinkles', 'DISPLACE'); dis.texture = tex; dis.strength = 0.0007; dis.mid_level = 0.5
for m in list(glove.modifiers):
    bpy.ops.object.modifier_apply(modifier=m.name)
# hem binding: a dark band wrapped around the cuff opening
bind = glove.copy(); bind.data = glove.data.copy(); bind.name = 'Binding'; scn.collection.objects.link(bind)
bm = bmesh.new(); bm.from_mesh(bind.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(v.co.z for v in f.verts) > HEM + 0.0062], context='FACES')
bm.to_mesh(bind.data); bm.free()
bs = bind.modifiers.new('Band', 'SOLIDIFY'); bs.thickness = 0.0036; bs.offset = 0.15; bs.use_rim = True
bpy.context.view_layer.objects.active = bind; bpy.ops.object.modifier_apply(modifier='Band'); bpy.ops.object.shade_smooth()
bmat = bpy.data.materials.new('Binding_Dark'); bmat.use_nodes = True
bmat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.018, 0.012, 0.009, 1)
bmat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8
bind.data.materials.append(bmat)
bpy.context.view_layer.objects.active = glove
sol = glove.modifiers.new('Wall', 'SOLIDIFY'); sol.thickness = 0.0018; sol.offset = -1; sol.use_even_offset = False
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
bsdf.inputs['Base Color'].default_value = (0.70, 0.40, 0.035, 1)   # deerskin yellow (linear)
bsdf.inputs['Roughness'].default_value = 0.62
bsdf.inputs['Specular IOR Level'].default_value = 0.35 if 'Specular IOR Level' in bsdf.inputs else 0
glove.data.materials.append(mat)

# origin at the centre of the hand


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

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'aoc_glove.blend'), copy=not bpy.app.background)
bpy.ops.object.select_all(action='DESELECT'); glove.select_set(True); bind.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'glove.glb'), export_format='GLB', use_selection=True,
                          export_apply=True, export_yup=True, export_normals=True, export_materials='EXPORT')
print('SAVED', OUT)

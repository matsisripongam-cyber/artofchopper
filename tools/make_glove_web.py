"""Turn the detailed Blender glove (aoc_glove.blend) into the light web version used by the studio.
Writes glove-v4.glb (Glove with atlas UVs, Binding, Stitches), glove-v4-color.jpg and
glove-v4-normal.jpg (object-space normals, glTF axes). Atlas: left half back of the hand, right half palm.
    python make_glove_web.py <aoc_glove.blend> <out_dir>"""
import bpy, sys, os, math
import numpy as np, cv2
from mathutils import Matrix
BLEND, OUT = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=BLEND)
src = {n: bpy.data.objects[n].data for n in ('Glove', 'Binding', 'Stitches')}
co = np.empty(len(src['Glove'].vertices) * 3); src['Glove'].vertices.foreach_get('co', co); co = co.reshape(-1, 3)
PAD = 0.002
x0, z0 = co[:, 0].min() - PAD, co[:, 2].min() - PAD; W, HT = np.ptp(co[:, 0]) + 2 * PAD, np.ptp(co[:, 2]) + 2 * PAD
RX, RY = 1024, int(round(1024 * HT / W / 8) * 8); HT = W * RY / RX
scn = bpy.data.scenes.new('bake'); bpy.context.window.scene = scn
g = bpy.data.objects.new('G', src['Glove']); scn.collection.objects.link(g)
sun = bpy.data.objects.new('S', bpy.data.lights.new('S', 'SUN')); scn.collection.objects.link(sun)
cam = bpy.data.objects.new('C', bpy.data.cameras.new('C')); scn.collection.objects.link(cam); scn.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(W, HT); cam.data.clip_start = 0.001
r = scn.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = RX, RY; r.film_transparent = True
scn.cycles.samples = 12; scn.cycles.use_denoising = False; scn.cycles.max_bounces = 0
s = r.image_settings
try: s.media_type = 'IMAGE'
except Exception: pass
s.file_format = 'OPEN_EXR'; s.color_depth = '32'; s.color_mode = 'RGBA'; scn.cycles.samples = 12
import OpenEXR
# emit the leather colour, then the bumped normal, straight from the material
nt = src['Glove'].materials[0].node_tree
bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); outn = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(em.outputs[0], outn.inputs['Surface'])
colsock, norsock = bs.inputs['Base Color'].links[0].from_socket, bs.inputs['Normal'].links[0].from_socket
enc = nt.nodes.new('ShaderNodeVectorMath'); enc.operation = 'MULTIPLY_ADD'; nt.links.new(norsock, enc.inputs[0])
enc.inputs[1].default_value = enc.inputs[2].default_value = (.5, .5, .5)
def one(side, kind):
    nt.links.new(colsock if kind == 'color' else enc.outputs[0], em.inputs['Color'])
    r.filepath = os.path.join(os.path.abspath(OUT), side + '_' + kind + '.exr'); bpy.ops.render.render(write_still=True)
    ch = OpenEXR.File(r.filepath, separate_channels=True).channels()
    a = np.array(ch['A'].pixels); im = np.stack([np.array(ch[c].pixels) for c in 'RGB'], -1) / np.maximum(a, 1e-4)[..., None]
    return (im[:, ::-1], a[:, ::-1]) if side == 'palm' else (im, a)
def shot(side):
    cx, cz = x0 + W / 2, z0 + HT / 2
    if side == 'back': cam.matrix_world = Matrix.Translation((cx, -0.3, cz)) @ Matrix.Rotation(math.radians(90), 4, 'X')
    else: cam.matrix_world = Matrix.Translation((cx, 0.3, cz)) @ Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X')
    c, a = one(side, 'color'); n, _ = one(side, 'normal'); print('shot', side, a.mean(), flush=True)
    return c, n * 2 - 1, a
def fill(img, a):                      # stretch the edge colours outwards so nothing dark bleeds in
    m = (a < 0.98).astype(np.uint8); m = cv2.dilate(m, np.ones((3, 3), np.uint8))
    _, lab = cv2.distanceTransformWithLabels(m, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(m == 0); lut = np.zeros((lab.max() + 1, 2), int); lut[lab[ys, xs]] = np.stack([ys, xs], 1)
    p = lut[lab]; return img[p[..., 0], p[..., 1]]
cols, nors = [], []
for side in ('back', 'palm'):
    c, n, a = shot(side); c, n = fill(c, a), fill(n, a)
    n = np.stack([n[..., 0], n[..., 2], -n[..., 1]], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    cols.append(c); nors.append(n)
c = np.clip(np.concatenate(cols, 1), 0, 1); n = np.concatenate(nors, 1)
print('mean linear', cols[0].mean((0, 1)))
srgb = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
cv2.imwrite(OUT + '/glove-v4-color.jpg', (srgb[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 86])
cv2.imwrite(OUT + '/glove-v4-normal.jpg', ((n[..., ::-1] * .5 + .5) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
# light geometry
out = []
for name, ratio in (('Glove', 0.13), ('Binding', 0.35), ('Stitches', 1.0)):
    o = bpy.data.objects.new(name + '_t', src[name]); scn.collection.objects.link(o)
    if ratio < 1: md = o.modifiers.new('d', 'DECIMATE'); md.ratio = ratio
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    for at in [a.name for a in me.attributes if a.name in ('seam', 'crease', 'welt')]: me.attributes.remove(me.attributes[at])
    me.materials.clear(); src[name].name = name + '_hi'; 
    if bpy.data.objects.get(name): bpy.data.objects[name].name = name + '_hi'
    me.name = name; o = bpy.data.objects.new(name, me); scn.collection.objects.link(o); out.append(o)
    if name == 'Glove':
        uv = me.uv_layers.new(name='UVMap').data
        for p in me.polygons:
            half = 0.0 if p.normal.y < 0 else 0.5
            for li, vi in zip(p.loop_indices, p.vertices):
                v = me.vertices[vi].co; uv[li].uv = (half + 0.5 * (v.x - x0) / W, (v.z - z0) / HT)
for o in scn.objects: o.select_set(o in out)
bpy.ops.export_scene.gltf(filepath=OUT + '/glove-v4.glb', export_format='GLB', use_selection=True, use_active_scene=True, export_apply=True, export_yup=True, export_normals=True, export_materials='NONE')

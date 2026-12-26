"""Put the helmet in a Blender scene with matching materials, panel lights and camera.
    HELMET=classic python3 make_blend.py out.blend [preview.png]"""
import sys, os, math, numpy as np, bpy
os.environ['NE'] = '320'
import env; from parts import *
from mathutils import Matrix, Vector
bpy.ops.wm.read_factory_settings(use_empty=True); scn = bpy.context.scene; scn.name = 'AOC Helmet'
B = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)                      # viewer axes to Blender axes
def mat(name, col, rough, metal=0, coat=0, tex=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .02
    if tex:
        kind, scale, strength, dist, dark = tex; tc = nt.nodes.new('ShaderNodeTexCoord'); t = nt.nodes.new('ShaderNodeTexVoronoi' if kind == 'mesh' else 'ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; nt.links.new(tc.outputs['UV' if kind == 'mesh' else 'Object'], t.inputs['Vector'])
        out = t.outputs['Distance'] if kind == 'mesh' else t.outputs[0]
        if kind == 'mesh': t.inputs['Randomness'].default_value = .12
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = dist; nt.links.new(out, bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
        if dark: r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .18; r.color_ramp.elements[0].color = (.008, .008, .008, 1); r.color_ramp.elements[1].position = .5; r.color_ramp.elements[1].color = (*col, 1); nt.links.new(out, r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
    return m
lin = lambda h: tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 255 / 12.92 for i in (1, 3, 5))
M = dict(paint=mat('Paint', lin('#ad0b16'), .5, 0, 1), trim=mat('Rubber', lin('#1b1b1d'), .46, tex=('noise', 420, .15, .0006, 0)), pad=mat('Mesh fabric', lin('#737476'), .95, tex=('mesh', 48, .5, .003, 1)), liner=mat('Lining', lin('#1c1c1c'), .98),
         strap=mat('Webbing', lin('#2e2e30'), .72), tab=mat('Leather', lin('#211e1c'), .5, tex=('noise', 300, .3, .001, 0)), plastic=mat('Plastic', lin('#121214'), .34), metal=mat('Chrome', lin('#f4f2ee'), .08, 1))
def obj(name, part, m):
    V, F, N, uv = part; f = [tuple(dict.fromkeys(map(int, q))) for q in F]; me = bpy.data.meshes.new(name); me.from_pydata(B(V).tolist(), [], [q for q in f if len(q) > 2]); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    if np.ptp(uv) > 0:
        l = me.uv_layers.new(name='UVMap'); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); l.data.foreach_set('uv', uv[vi].ravel().astype(np.float32))
    me.validate(); me.normals_split_custom_set_from_vertices(B(N).tolist()) if name == 'Shell' else None; me.materials.append(M[m]); o = bpy.data.objects.new(name, me); scn.collection.objects.link(o); return o
on = lambda q: (lambda p: (p, normal(p[None])[0]))(surf(np.array([q]))[0])
obj('Shell', shell(400, 220), 'paint'); obj('Trim', trim(), 'trim'); obj('Padding', band(), 'pad'); obj('Lining', liner(200, 110), 'liner')
if KIND == 'classic':
    tab, (cp, cn) = rear_tab(); obj('Strap', strap(), 'strap'); obj('Slider', slider(), 'plastic'); obj('D-rings', drings(), 'metal'); obj('Rear tab', tab, 'tab'); obj('Tab cap', place(lathe(CAP, 48), cp, cn), 'metal')
    for i, q in enumerate(SNAPS): obj(f'Snap {i + 1}', place(lathe(SNAP, 48), *on(q)), 'metal')
    for i, q in enumerate(RIVETS): obj(f'Rivet {i + 1}', place(lathe(RIVET, 32), *on(q)), 'metal')
else:
    for i, (p, n) in enumerate(half_rivets()): obj(f'Rivet {i + 1}', place(lathe(RIVET * .62, 32), p, n), 'metal')
for i, l in enumerate(env.LIGHTS):
    d, x, y = env.frame(l); D = 5.0; a = bpy.data.lights.new(f'Panel {i + 1}', 'AREA'); a.shape = 'DISK' if l['round'] else 'RECTANGLE'; a.size = 2 * D * math.tan(math.radians(l['w'] / 2)); a.size_y = 2 * D * math.tan(math.radians(l['h'] / 2))
    a.color = l['c']; a.energy = l['L'] * .8 * math.pi * a.size * (a.size if l['round'] else a.size_y) * (math.pi / 4 if l['round'] else 1); o = bpy.data.objects.new(a.name, a); scn.collection.objects.link(o)
    X, Y, Z = (B(v[None])[0] for v in (x, y, d)); R_ = Matrix((X, np.cross(Z, X), Z)).transposed().to_4x4(); o.matrix_world = Matrix.Translation(Vector(Z * D)) @ R_
me = bpy.data.meshes.new('Table'); s = 6; me.from_pydata([(-s, -s, FLOOR), (s, -s, FLOOR), (s, s, FLOOR), (-s, s, FLOOR)], [], [(0, 1, 2, 3)]); me.materials.append(mat('Table', (.035, .035, .036), .6)); scn.collection.objects.link(bpy.data.objects.new('Table', me))
w = bpy.data.worlds.new('Studio'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .05, .052, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1; scn.world = w
cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); scn.collection.objects.link(cam); scn.camera = cam; p = Vector((3.6, -5.1, 1.4 if KIND == 'classic' else 2.0)); t = Vector((0, 0, -.02 if KIND == 'classic' else .33)); cam.location = p; cam.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 70
scn.render.engine = 'CYCLES'; scn.cycles.samples = 128; scn.cycles.use_denoising = True; scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Medium High Contrast'; scn.view_settings.exposure = -.35; scn.render.resolution_x, scn.render.resolution_y = 1400, 1100
for sc in bpy.data.screens:
    for a in sc.areas:
        if a.type == 'VIEW_3D': sp = a.spaces.active; sp.shading.type = 'MATERIAL'; sp.shading.use_scene_lights = True; sp.shading.use_scene_world = True; sp.overlay.show_overlays = False; sp.region_3d.view_perspective = 'CAMERA'
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1])); print('saved', len(scn.objects), 'objects')
if len(sys.argv) > 2: scn.render.resolution_percentage = 55; scn.cycles.samples = 40; scn.render.filepath = os.path.abspath(sys.argv[2]); bpy.ops.render.render(write_still=True)

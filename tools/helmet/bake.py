"""Assemble the helmet, work out how much studio light reaches every point, and write the web files:
  helmet-v5.glb        trim, padded band, liner, strap, slider, D-rings, tab, snaps (light in COLOR_0)
  helmet-v5-shade.jpg  light reaching the paint, in the paint canvas layout
  helmet-v5-floor.jpg  soft shadow on the table
  helmet-shape.js      the shell surface, its edge and the studio lights, for the viewer"""
import os; os.environ.setdefault('NE', '208')
import numpy as np, json, struct, sys, cv2, trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
import shape, parts, env
from parts import *
OUT = sys.argv[1] if len(sys.argv) > 1 else '.'; RAYS = int(os.environ.get('RAYS', 384))
TAG = 'halfhelm-v5' if KIND == 'half' else 'helmet-v5'
snap, riv = lathe(SNAP, 26), lathe(RIVET, 20)
on = lambda q: (lambda p: (p, normal(p[None])[0]))(surf(np.array([q]))[0])
def group(items): return merge(items) if len(items) > 1 else items[0]
if KIND == 'classic': tab, (cp, cn) = rear_tab(); front = group([place(snap, *on(q)) for q in SNAPS[:3]])
if KIND == 'classic': side = group([place(snap, *on(q)) for q in SNAPS[3:]] + [place(riv, *on(q)) for q in RIVETS])
small = (RIVET * .62) if KIND == 'half' else RIVET
P = dict(Trim=trim(), Band=band(), Liner=liner(72, 26), SnapsFront=merge([place(lathe(small, 20), p, n) for p, n in half_rivets()])) if KIND == 'half' else dict(Trim=trim(), Band=band(), Liner=liner(96, 52), Strap=strap(), Slider=slider(), Rings=drings(), Tab=tab, TabCap=place(lathe(CAP, 32), cp, cn), SnapsFront=front, SnapsSide=side)
sh = shell(360, 180)
V, F, o = [], [], 0
for v, f, n, u in [sh] + list(P.values()): V.append(v); F.append(tri(f) + o); o += len(v)
rt = RayMeshIntersector(trimesh.Trimesh(np.concatenate(V), np.concatenate(F), process=False))
rng = np.random.default_rng(3)
def dirs(n):                                       # cosine-weighted, stratified
    i = np.arange(n); u = (i + .5) / n; ph = i * np.pi * (3 - 5 ** .5); r = np.sqrt(u); return np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - u)], 1)
D0 = dirs(RAYS)
def light(P_, N_, floor=None, back=.030, eps=.0025, chunk=4000):
    """irradiance / pi at points, with and without the helmet in the way"""
    occ = np.zeros((len(P_), 3)); free = np.zeros((len(P_), 3))
    for s in range(0, len(P_), chunk):
        p, n = P_[s:s + chunk], N_[s:s + chunk]; m = len(p)
        a = unit(np.cross(n, np.where(np.abs(n[:, :1]) < .7, [[1.0, 0, 0]], [[0, 1.0, 0]]))); b = np.cross(n, a)
        t = rng.uniform(0, 2 * np.pi, (m, 1)); c, q = np.cos(t), np.sin(t); dx = D0[:, 0] * c - D0[:, 1] * q; dy = D0[:, 0] * q + D0[:, 1] * c
        d = (a[:, None] * dx[..., None] + b[:, None] * dy[..., None] + n[:, None] * D0[None, :, 2:3]).reshape(-1, 3)
        L = env.radiance(d, floor); og = np.repeat(p + n * eps, RAYS, 0); hit = rt.intersects_any(og, d)
        free[s:s + chunk] = L.reshape(m, RAYS, 3).mean(1); L = np.where(hit[:, None], back, L); occ[s:s + chunk] = L.reshape(m, RAYS, 3).mean(1)
    return occ, free
lum = lambda c: c @ np.array([.3, .59, .11])

# --- the table: soft shadow of the helmet
G = 192; ext = 2.6; ax = (np.arange(G) + .5) / G * 2 * ext - ext; gx, gz = np.meshgrid(ax, ax)
fp = np.stack([gx.ravel(), np.full(G * G, FLOOR), gz.ravel()], 1); fo, ff = light(fp, np.tile([0, 1.0, 0], (G * G, 1)))
shade = np.clip(lum(fo) / lum(ff), 0, 1).reshape(G, G); shade = cv2.GaussianBlur(shade.astype(np.float32), (0, 0), .9)
from scipy.ndimage import map_coordinates
fs = lambda x, z: map_coordinates(shade, [(np.asarray(z) + ext) / (2 * ext) * G - .5, (np.asarray(x) + ext) / (2 * ext) * G - .5], order=1, mode='nearest')
cv2.imwrite(f'{OUT}/{TAG}-floor.jpg', (cv2.resize(shade, (384, 384), interpolation=cv2.INTER_CUBIC) * 255).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])

# --- light on every part; stored as light received / light an unshaded surface facing the same way would get
stats = {}
def ratio(p, n, lo=.02):
    oc, fr = light(p, n, fs); r = lum(oc) / np.maximum(lum(fr), .03); return np.clip(r, lo, 1.0)
col = {}
SOFT = dict(Band=.74, Liner=.70, Strap=.72, Slider=.75, Rings=.6)
for k, (v, f, n, u) in P.items(): col[k] = ratio(v, n) ** SOFT.get(k, .9); stats[k] = (len(v), len(tri(f)), round(float(col[k].mean()), 3))
# smooth the sampling noise along each swept part
from scipy.ndimage import gaussian_filter
for k, m in (('Trim', len(P['Trim'][0]) // NE), ('Band', len(P['Band'][0]) // NE)): col[k] = gaussian_filter(col[k].reshape(NE, m), (1.2, .5), mode=('wrap', 'nearest')).ravel()

# --- light on the paint, in the paint canvas layout (u round the head, v from crown to hem)
W_, H_ = 512, 256; uu, vv = np.meshgrid((np.arange(W_) + .5) / W_, (np.arange(H_) + .5) / H_); ph, th = uu.ravel() * 2 * np.pi, vv.ravel() * THREF
d = np.stack([-np.cos(ph) * np.sin(th), np.cos(th), np.sin(ph) * np.sin(th)], 1); q = surf(d); ok, _ = inside_mask(q, -.0); im = np.ones(W_ * H_, np.float32)
RAYS_ = RAYS; im[ok] = ratio(q[ok], normal(q[ok]), .1)
mask = ok.reshape(H_, W_); im = im.reshape(H_, W_)
lab = cv2.distanceTransformWithLabels((~mask).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; ys, xs = np.nonzero(mask); lut = np.zeros((lab.max() + 1, 2), int); lut[lab[ys, xs]] = np.stack([ys, xs], 1); g = lut[lab]; im = im[g[..., 0], g[..., 1]]
pad = np.concatenate([im[:, -8:], im, im[:, :8]], 1); im = cv2.bilateralFilter(pad.astype(np.float32), 5, .10, 1.6)[:, 8:-8]
cv2.imwrite(f'{OUT}/{TAG}-shade.jpg', (im * 255).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])

# --- compact GLB: 16-bit positions, 8-bit normals and light
buf = bytearray(); views, accs, meshes, nodes = [], [], [], []
def add(a, ct, ty, tgt, norm=False, mm=False):
    while len(buf) % 4: buf.append(0)
    views.append(dict(buffer=0, byteOffset=len(buf), byteLength=a.nbytes, target=tgt, **({'byteStride': a.strides[0]} if tgt == 34962 else {}))); buf.extend(a.tobytes())
    ac = dict(bufferView=len(views) - 1, componentType=ct, count=len(a) if tgt == 34962 else a.size, type=ty)
    if norm: ac['normalized'] = True
    if mm: ac['min'], ac['max'] = a[:, :3].min(0).tolist(), a[:, :3].max(0).tolist()
    accs.append(ac); return len(accs) - 1
UV = {}
for k, (v, f, n, u) in P.items():
    lo, sc = v.min(0), float(np.ptp(v, 0).max()); c = (v - lo) / sc; f = tri(f); f = f[(np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1) > 1e-10)]
    pq = np.zeros((len(v), 4), np.uint16); pq[:, :3] = np.round(c * 65535); nq = np.zeros((len(v), 4), np.int8); nq[:, :3] = np.round(n * 127)
    at = dict(POSITION=add(pq, 5123, 'VEC3', 34962, True, True), NORMAL=add(nq, 5120, 'VEC3', 34962, True))
    cq = np.full((len(v), 4), 255, np.uint8); cq[:, :3] = np.round(col[k] * 255)[:, None]; at['COLOR_0'] = add(cq, 5121, 'VEC4', 34962, True)
    if np.ptp(u) > 0: um, us = u.min(0), float(np.ptp(u, 0).max()); at['TEXCOORD_0'] = add(np.round((u - um) / us * 65535).astype(np.uint16), 5123, 'VEC2', 34962, True); UV[k] = us
    idx = add(f.astype(np.uint16).reshape(-1), 5123, 'SCALAR', 34963)
    meshes.append(dict(name=k, primitives=[dict(attributes=at, indices=idx)])); nodes.append(dict(name=k, mesh=len(meshes) - 1, translation=lo.tolist(), scale=[sc] * 3))
g = dict(asset=dict(version='2.0', generator='Art of Chopper helmet'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(buf))])
while len(buf) % 4: buf.append(0)
g['buffers'][0]['byteLength'] = len(buf); js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(f'{OUT}/{TAG}.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))

# --- shape constants for the viewer
E, _ = edge_curve(200, .45); e = unit(E); r5 = lambda a, n=5: [round(float(x), n) for x in np.ravel(a)]
info = dict(files=TAG, L=shape.L, C=r5(shape.C, 6), edge=r5(e, 4), thref=THREF_, uv={k: round(v, 4) for k, v in UV.items()}, **env.dump())
json.dump(info, open(f'{OUT}/shape-{KIND}.json', 'w'), separators=(',', ':'))
kinds = {k: json.load(open(f'{OUT}/shape-{k}.json')) for k in ('classic', 'half') if os.path.exists(f'{OUT}/shape-{k}.json')}
open(f'{OUT}/helmet-shape.js', 'w').write('/* Generated by tools/helmet/bake.py: shell surface, edge line and studio lights of each helmet */\n(window.AOC = window.AOC || {}).HELMETS = ' + json.dumps(kinds, separators=(',', ':')) + ';\n')
print(stats); print({f: os.path.getsize(f'{OUT}/{f}') for f in (TAG + '.glb', TAG + '-shade.jpg', TAG + '-floor.jpg', 'helmet-shape.js')})

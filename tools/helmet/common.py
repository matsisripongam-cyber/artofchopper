"""Shared by bake.py (helmets) and cup.py (tumbler): how much studio light reaches each point, and a compact GLB writer."""
import os, json, struct, numpy as np, trimesh, cv2
from trimesh.ray.ray_pyembree import RayMeshIntersector
import env
from parts import unit, tri
RAYS = int(os.environ.get('RAYS', 384))
def tracer(parts_):
    V, F, o = [], [], 0
    for v, f, *_ in parts_: V.append(v); F.append(tri(f) + o); o += len(v)
    return RayMeshIntersector(trimesh.Trimesh(np.concatenate(V), np.concatenate(F), process=False))
rng = np.random.default_rng(3)
def dirs(n):                                       # cosine-weighted, stratified
    i = np.arange(n); u = (i + .5) / n; ph = i * np.pi * (3 - 5 ** .5); r = np.sqrt(u); return np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - u)], 1)
D0 = dirs(RAYS)
def light(rt, P_, N_, floor=None, back=.030, eps=.0025, chunk=4000):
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


def table(rt, level, ext=2.6, G=192):
    """soft shadow on the table: light reaching it with the piece in place / without. Returns the map and a lookup"""
    ax = (np.arange(G) + .5) / G * 2 * ext - ext; gx, gz = np.meshgrid(ax, ax)
    fp = np.stack([gx.ravel(), np.full(G * G, level), gz.ravel()], 1); fo, ff = light(rt, fp, np.tile([0, 1.0, 0], (G * G, 1)))
    shade = cv2.GaussianBlur(np.clip(lum(fo) / lum(ff), 0, 1).reshape(G, G).astype(np.float32), (0, 0), .9)
    from scipy.ndimage import map_coordinates
    return shade, lambda x, z: map_coordinates(shade, [(np.asarray(z) + ext) / (2 * ext) * G - .5, (np.asarray(x) + ext) / (2 * ext) * G - .5], order=1, mode='nearest')
def ratio(rt, p, n, floor, lo=.02): oc, fr = light(rt, p, n, floor); return np.clip(lum(oc) / np.maximum(lum(fr), .03), lo, 1.0)
def write_glb(path, P, col):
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
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
    return UV

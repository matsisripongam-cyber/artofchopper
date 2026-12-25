"""Art of Chopper: plain deerskin driver glove, v4 (detail pass).

The glove is a signed distance field (palm, flat fingers with rounded-square tips, thumb, a cuff
that is already collapsed the way an empty glove lies), meshed with pure-numpy surface nets and
flattened onto a table. Then come the details that make it read as leather: irregular folds at
the finger joints and knuckles, soft drape folds, a gathered (shirred) elastic back, a welted
seam with its pale strip along the thumb side, fourchette seams round the fingers, real stitch
thread, a bound hem, and a deerskin shader with natural grain.

No modelling operators are used, so it runs the same inside an open Blender (it builds a fresh
scene called "AOC Glove" and keeps an older one under a new name) or from the command line:
    blender -b -P make_glove_v4.py -- <out_dir>      (also writes glove.glb for the web)
Units are metres, sized as an L glove: fingers +Z, back of the hand -Y, thumb +X (left glove)."""
import bpy, math, os, sys
import numpy as np
from mathutils import Vector, Euler, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

BG = bpy.app.background
OUT = sys.argv[-1] if (BG and len(sys.argv) > 1 and os.path.isdir(sys.argv[-1])) else os.path.expanduser('~')
rng = np.random.default_rng(11)
f = float

# ============================== scene ==============================
if BG:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene; scn.name = 'AOC Glove'
else:
    old = bpy.data.scenes.get('AOC Glove')
    if old:
        k = 2
        while bpy.data.scenes.get('AOC Glove v%d' % k): k += 1
        old.name = 'AOC Glove v%d' % k
        for o in old.objects:
            o.name = o.name + ' v%d' % k
            if o.data is not None and o.data.users == 1: o.data.name = o.data.name + ' v%d' % k
    scn = bpy.data.scenes.new('AOC Glove')
    bpy.context.window.scene = scn

def sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

# ============================== shape ==============================
H = 0.0009
xs = np.arange(-0.078, 0.108, H, dtype=np.float32)
ys = np.arange(-0.030, 0.030, H, dtype=np.float32)
zs = np.arange(-0.070, 0.200, H, dtype=np.float32)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)

def capsule(a, b, r):
    ax, ay, az = map(f, a); bx, by, bz = map(f, b)
    dx, dy, dz = bx - ax, by - ay, bz - az; dd = dx * dx + dy * dy + dz * dz
    px, py, pz = X - ax, Y - ay, Z - az
    t = np.clip((px * dx + py * dy + pz * dz) / dd, 0, 1)
    return np.sqrt((px - t * dx) ** 2 + (py - t * dy) ** 2 + (pz - t * dz) ** 2) - r

def rbox(c, he, r):
    qx = np.abs(X - f(c[0])) - (f(he[0]) - r); qy = np.abs(Y - f(c[1])) - (f(he[1]) - r); qz = np.abs(Z - f(c[2])) - (f(he[2]) - r)
    out = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
    return out + np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0) - r

def ellip(c, rr):
    ux, uy, uz = (X - f(c[0])) / rr[0], (Y - f(c[1])) / rr[1], (Z - f(c[2])) / rr[2]
    k0 = np.sqrt(ux * ux + uy * uy + uz * uz)
    k1 = np.sqrt((ux / rr[0]) ** 2 + (uy / rr[1]) ** 2 + (uz / rr[2]) ** 2) + 1e-9
    return k0 * (k0 - 1) / k1

def frame_of(a, b):
    a = np.asarray(a, float); b = np.asarray(b, float)
    D = b - a; L = float(np.linalg.norm(D)); D = D / L
    P = np.cross([0.0, 1.0, 0.0], D); P /= np.linalg.norm(P)        # across the finger, in the hand plane
    W = np.cross(D, P)                                                 # through the finger, +Y = palm side
    return a, D, P, W, L

RC = 0.0072   # corner radius of the fingertip outline
def flat_finger(a, b, hw, ht, rr, rc=RC):
    """a flattened finger: rounded rectangle outline, extruded with rounded edges"""
    a, D, P, W, L = frame_of(a, b)
    c = a + D * (L / 2)
    px, py, pz = X - f(c[0]), Y - f(c[1]), Z - f(c[2])
    u = px * f(D[0]) + py * f(D[1]) + pz * f(D[2])
    v = px * f(P[0]) + py * f(P[1]) + pz * f(P[2])
    w = px * f(W[0]) + py * f(W[1]) + pz * f(W[2])
    hu = L / 2 + 0.9 * hw
    qv = np.abs(v) - (hw - rc); qu = np.abs(u) - (hu - rc)
    d2 = np.sqrt(np.maximum(qv, 0) ** 2 + np.maximum(qu, 0) ** 2) + np.minimum(np.maximum(qv, qu), 0) - rc
    dd = d2 + rr; ew = np.abs(w) - (ht - rr)
    return np.sqrt(np.maximum(dd, 0) ** 2 + np.maximum(ew, 0) ** 2) + np.minimum(np.maximum(dd, ew), 0) - rr

FING = [(-0.0338, 0.053, 0.0099, -0.0046),     # little: base x, length, half width, tip drift
        (-0.0113, 0.066, 0.0106, -0.0016),     # ring
        (0.0113, 0.073, 0.0109, 0.0011),       # middle
        (0.0338, 0.067, 0.0106, 0.0038)]       # index
FHT, FRR = 0.0092, 0.0080
FA = [np.array([x, 0.0030, 0.090]) for x, L, hw, sp in FING]
FB = [np.array([x + sp + rng.normal(0, 0.0006), 0.0033, 0.090 + L]) for x, L, hw, sp in FING]
TH0, TH1, TH2 = np.array([0.037, -0.004, 0.036]), np.array([0.061, 0.0015, 0.063]), np.array([0.071, 0.0015, 0.092])
THW, THT, THR = 0.0118, 0.0095, 0.0085
HEM = -0.054

d = rbox((0.002, 0.0, 0.050), (0.0435, 0.0130, 0.046), 0.012)
d = smin(d, ellip((0.0, 0.003, 0.054), (0.042, 0.0170, 0.038)), 0.010)
d = smin(d, rbox((0.002, 0.0, 0.004), (0.0405, 0.0130, 0.014), 0.011), 0.012)      # wrist
d = smin(d, rbox((0.002, 0.0023, -0.022), (0.0520, 0.0074, 0.016), 0.0072), 0.012)  # cuff, lying collapsed
d = smin(d, rbox((0.002, 0.0041, -0.046), (0.0570, 0.0057, 0.014), 0.0054), 0.008)  # flared hem
fing = None
for i in range(4):
    c = flat_finger(FA[i], FB[i], FING[i][2], FHT, FRR); fing = c if fing is None else np.minimum(fing, c)
d = smin(d, fing, 0.008); del fing, c
d = smin(d, capsule(TH0, TH1, 0.0138), 0.011)
d = smin(d, flat_finger(TH1, TH2, THW, THT, THR, 0.0078), 0.005)
del X, Y, Z

def surface_nets(d, h, origin):
    m = d < 0
    nx, ny, nz = d.shape
    corner = lambda a, b, c: m[a:nx - 1 + a, b:ny - 1 + b, c:nz - 1 + c]
    cnt = sum(corner(a, b, c).astype(np.int8) for a in (0, 1) for b in (0, 1) for c in (0, 1))
    act = (cnt > 0) & (cnt < 8); del cnt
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
    e = m[:-1, 1:-1, 1:-1] != m[1:, 1:-1, 1:-1]; i, j, k = np.nonzero(e); j += 1; k += 1; s = m[i, j, k]
    q = np.stack([idx[i, j-1, k-1], idx[i, j, k-1], idx[i, j, k], idx[i, j-1, k]], 1); q[s] = q[s][:, ::-1]; faces.append(q)
    e = m[1:-1, :-1, 1:-1] != m[1:-1, 1:, 1:-1]; i, j, k = np.nonzero(e); i += 1; k += 1; s = m[i, j, k]
    q = np.stack([idx[i-1, j, k-1], idx[i-1, j, k], idx[i, j, k], idx[i, j, k-1]], 1); q[s] = q[s][:, ::-1]; faces.append(q)
    e = m[1:-1, 1:-1, :-1] != m[1:-1, 1:-1, 1:]; i, j, k = np.nonzero(e); i += 1; j += 1; s = m[i, j, k]
    q = np.stack([idx[i-1, j-1, k], idx[i, j-1, k], idx[i, j, k], idx[i-1, j, k]], 1); q[s] = q[s][:, ::-1]; faces.append(q)
    fq = np.concatenate(faces); fq = fq[(fq >= 0).all(1)]
    return verts.astype(np.float64), fq

V, F = surface_nets(d, H, np.array((xs[0], ys[0], zs[0]), np.float64)); del d

# open the cuff: drop everything below the hem, then pin the cut edge flat
keep = (V[F][:, :, 2] >= HEM).all(1); F = F[keep]
used = np.unique(F); remap = -np.ones(len(V), np.int64); remap[used] = np.arange(len(used)); V = V[used]; F = remap[F]

def edges_of(F):
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]); E.sort(1)
    return np.unique(E, axis=0, return_counts=True)
E, ecount = edges_of(F)
rim = np.unique(E[ecount == 1]); V[rim, 2] = HEM
V0 = V.copy()                     # the un-flattened shape: creases are laid out on it

# an empty glove lying on a table: flatter than a filled one, fingers flattest, palm side pressed flat
YLIM, KS = 0.0070, 0.0012
def flatten(P):
    P = np.array(P, dtype=np.float64, copy=True)
    z = P[:, 2]
    fy = 0.64 - 0.06 * sstep(0.086, 0.104, z)
    yy = P[:, 1] * fy
    P[:, 1] = -KS * np.logaddexp(-yy / KS, -YLIM / KS)
    wz = np.exp(-((z - 0.005) / 0.009) ** 2)
    P[:, 0] = (P[:, 0] - 0.002) * (1 - 0.05 * wz) + 0.002
    return P
V = flatten(V)

def taubin(P, E, it, fixz=None, lam=0.55, mu=-0.57):
    n = len(P); deg = np.bincount(E.ravel(), minlength=n).astype(np.float64); deg[deg == 0] = 1
    for i in range(it * 2):
        S = np.stack([np.bincount(E[:, 0], P[E[:, 1], a], n) + np.bincount(E[:, 1], P[E[:, 0], a], n) for a in range(3)], 1)
        D = S / deg[:, None] - P
        if fixz is not None: D[fixz, 2] = 0
        P = P + (lam if i % 2 == 0 else mu) * D
    return P
V = taubin(V, E, 8, fixz=rim)

def vnormals(P, F):
    fn = np.cross(P[F[:, 2]] - P[F[:, 0]], P[F[:, 3]] - P[F[:, 1]])
    N = np.stack([sum(np.bincount(F[:, k], fn[:, a], len(P)) for k in range(4)) for a in range(3)], 1)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
N = vnormals(V, F)
if np.mean(np.sum(N * (V - V.mean(0)), 1)) < 0:      # make the quads face outward
    F = F[:, ::-1].copy(); N = -N

# ============================== folds and creases ==============================
nV = len(V); A = 0.00036                         # depth of a typical crease, metres
disp = np.zeros(nV); crease = np.zeros(nV)
x0, y0, z0 = V0[:, 0], V0[:, 1], V0[:, 2]
back = np.clip(-N[:, 1], 0, 1) ** 1.5; palm = np.clip(N[:, 1], 0, 1) ** 1.5

def fold(t, amp, sig):
    """a buckled crease: a sharp groove with a soft ridge either side"""
    g = np.exp(-(t / sig) ** 2)
    ridge = np.exp(-((np.abs(t) - 1.8 * sig) / (1.1 * sig)) ** 2)
    disp[:] += amp * (0.22 * ridge - g); crease[:] += g * (amp / A)

def seg_dist(px, pz, p0, p1):
    dv = np.array(p1) - np.array(p0); q = np.stack([px, pz], 1) - np.array(p0)
    tt = np.clip(q @ dv / (dv @ dv), 0, 1)
    return np.linalg.norm(q - np.outer(tt, dv), axis=1), tt

# digits: every vertex belongs to its nearest finger, so creases never leak onto a neighbour
DIG = [dict(a=FA[i], b=FB[i], hw=FING[i][2], ht=FHT, joints=[(0.09, 3, 0.5), (0.45 + rng.normal(0, 0.02), 4, 1.0), (0.72 + rng.normal(0, 0.02), 3, 0.75)]) for i in range(4)]
DIG.append(dict(a=TH1, b=TH2, hw=THW, ht=THT, joints=[(0.10, 3, 0.9), (0.62, 2, 0.75)]))
metric, frames = [], []
for g in DIG:
    a, D, P, W, L = frame_of(g['a'], g['b']); rel = V0 - a
    u, v, w = rel @ D, rel @ P, rel @ W
    m = np.maximum(np.abs(v) / g['hw'], np.abs(w) / g['ht'])
    metric.append(np.where((u > -0.006) & (u < L + 0.95 * g['hw']), m, 99.0)); frames.append((u, v, w, L))
metric = np.array(metric); owner = np.argmin(metric, 0)
for i, g in enumerate(DIG):
    u, v, w, L = frames[i]; hw, ht = g['hw'], g['ht']
    mine = ((owner == i) & (metric[i] < 1.45)).astype(float)
    wgt = mine * (0.8 + 0.5 * sstep(-0.4, 0.4, w / ht))          # flexion creases run deeper on the palm side
    for tj, n_lines, st in g['joints']:
        for k in range(n_lines):
            main = k == n_lines // 2
            c0 = tj * L + (k - (n_lines - 1) / 2) * rng.uniform(0.0015, 0.0025) + rng.normal(0, 0.0005)
            tilt, curve = rng.normal(0, 0.15), rng.normal(0, 8.0)
            vc, vw = rng.uniform(-0.5, 0.5) * hw, rng.uniform(0.5, 1.6) * hw
            win = np.exp(-((v - vc) / vw) ** 4)
            mod = 0.78 + 0.22 * np.sin(v * rng.uniform(250, 520) + rng.uniform(0, 6.28))
            amp = A * st * (1.0 if main else rng.uniform(0.4, 0.7)) * rng.uniform(0.75, 1.15)
            fold(u - (c0 + tilt * v + curve * v * v), amp * win * mod * wgt, rng.uniform(0.0008, 0.0011))
    # one soft lengthwise drape fold along the back of each digit
    vl = rng.uniform(-0.35, 0.35) * hw; sl = rng.normal(0, 0.05)
    along = sstep(0.15 * L, 0.3 * L, u) * (1 - sstep(0.75 * L, 0.9 * L, u))
    disp += 0.00020 * np.exp(-((v - vl - sl * u) / 0.0017) ** 2) * along * mine * (w < 0)

# knuckle wrinkles across the back of the hand
hand = sstep(0.070, 0.076, z0) * (1 - sstep(0.097, 0.103, z0)) * (1 - sstep(0.040, 0.047, np.abs(x0 - 0.002)))
for k in range(5):
    zc = 0.079 + k * 0.0041 + rng.normal(0, 0.0007); a1, a2 = rng.normal(0, 0.08), rng.normal(0, 3.0)
    xc, xw = rng.uniform(-0.028, 0.032), rng.uniform(0.010, 0.026)
    win = np.exp(-((x0 - xc) / xw) ** 4)
    t = z0 - (zc + a1 * x0 + a2 * x0 * x0 + 0.0008 * np.sin(x0 * rng.uniform(120, 220) + rng.uniform(0, 6.28)))
    fold(t, A * rng.uniform(0.45, 0.8) * win * back * hand, rng.uniform(0.0010, 0.0013))
# soft raised drape folds on the back of the hand, the way an empty glove settles
handz = sstep(0.018, 0.030, z0) * (1 - sstep(0.088, 0.096, z0))
for k in range(2):
    p0 = (rng.uniform(-0.028, 0.018), rng.uniform(0.072, 0.084)); p1 = (p0[0] + rng.uniform(-0.012, 0.012), p0[1] - rng.uniform(0.030, 0.045))
    dd_, tt = seg_dist(x0, z0, p0, p1)
    disp += 0.00028 * np.exp(-(dd_ / 0.0024) ** 2) * np.sin(np.pi * tt) * back * handz
# fold from the thumb web toward the wrist
dd_, tt = seg_dist(x0, z0, (0.031, 0.062), (0.006, 0.024))
fold(dd_, A * 0.8 * back * np.sin(np.pi * tt), 0.0013)
# palm flexion folds (underneath, for when the glove is turned over)
pz = ((z0 > 0.03) & (z0 < 0.095) & (np.abs(x0) < 0.044)).astype(float)
fold(z0 - (0.074 + 0.007 * np.sin((x0 + 0.045) * 28)), A * 0.8 * palm * pz, 0.0011)
fold(z0 - (0.060 + 0.010 * ((x0 - 0.01) / 0.05) ** 2), A * 0.7 * palm * pz, 0.0011)

# gathered elastic on the back of the wrist: pleats of uneven width, height, length and slant
sh = np.zeros(nV); xcur = -0.040
while xcur < 0.044:
    wdt = rng.uniform(0.0032, 0.0072); xc = xcur + wdt / 2; xcur += wdt
    hf, sl = rng.uniform(0.45, 1.0), rng.uniform(-0.14, 0.14)
    zt, zb = rng.uniform(0.010, 0.019), rng.uniform(-0.010, -0.003)
    wob, fr, ph = rng.uniform(0.0003, 0.0009), rng.uniform(220, 420), rng.uniform(0, 6.28)
    wz_ = wdt * (0.85 + 0.3 * np.sin(z0 * rng.uniform(150, 300) + rng.uniform(0, 6.28)))
    xx = x0 - (xc + sl * (z0 - 0.005) + wob * np.sin(z0 * fr + ph))
    prof = np.where(np.abs(xx) < wz_ / 2, np.cos(np.pi * np.clip(xx / wz_, -0.5, 0.5)) ** 0.9, 0.0)
    tz = np.clip((z0 - zb) / (zt - zb), 0, 1)
    sh += prof * hf * np.sin(np.pi * tz) ** 0.6 * (0.8 + 0.2 * np.sin(z0 * rng.uniform(300, 600) + rng.uniform(0, 6.28)))
side_fade = sstep(-0.040, -0.033, x0) * (1 - sstep(0.037, 0.043, x0))
backw = sstep(-0.002, -0.008, y0) * side_fade
pinch = 1 - 0.45 * (np.exp(-((z0 - 0.0008) / 0.0011) ** 2) + np.exp(-((z0 - 0.0092) / 0.0011) ** 2))
disp += 0.0009 * sh * pinch * backw
region = sstep(-0.008, -0.004, z0) * (1 - sstep(0.012, 0.018, z0)) * backw
crease += region * (1 - np.clip(sh, 0, 1)) * 0.35

# leather is never perfectly smooth: broad undulation plus a finer crinkle
for i in range(nV):
    p = V0[i]
    disp[i] += 0.00024 * noise.noise(Vector((p[0] * 40, p[1] * 40, p[2] * 40))) + 0.00008 * noise.noise(Vector((p[0] * 170, p[1] * 170, p[2] * 170)))

# ============================== seams ==============================
def finger_outline(a, b, hw, ht, sides, rc=RC, inset=0.0022, wf=-0.85, u0=0.003, step=0.0004):
    """the seam line on the back of a flat finger: up the chosen sides and round the tip"""
    a_, D, P, W, L = frame_of(a, b)
    cu, cv, r_ = L + 0.9 * hw - rc, hw - rc, rc - inset
    seq = []
    if 'L' in sides: seq += [(-(hw - inset), u) for u in np.arange(u0, cu, step)]
    seq += [(-cv + r_ * math.cos(t), cu + r_ * math.sin(t)) for t in np.arange(math.pi, math.pi / 2, -step / r_)]
    seq += [(v, cu + r_) for v in np.arange(-cv, cv, step)]
    seq += [(cv + r_ * math.cos(t), cu + r_ * math.sin(t)) for t in np.arange(math.pi / 2, 0, -step / r_)]
    if 'R' in sides: seq += [((hw - inset), u) for u in np.arange(cu, u0, -step)]
    return np.array([a_ + D * u + P * v + W * (wf * ht) for v, u in seq])

def finger_side(a, b, hw, ht, side, inset=0.0022, wf=-0.85, u0=0.003, step=0.0004, rc=RC):
    a_, D, P, W, L = frame_of(a, b); cu = L + 0.9 * hw - rc; sv = (hw - inset) * (1 if side == 'R' else -1)
    return np.array([a_ + D * u + P * sv + W * (wf * ht) for u in np.arange(cu, u0, -step)])

def poly(pts, step=0.0004):
    pts = [np.array(p, float) for p in pts]; out = []
    for p, q in zip(pts[:-1], pts[1:]):
        n = max(2, int(np.linalg.norm(q - p) / step)); out += [p + (q - p) * s for s in np.linspace(0, 1, n, endpoint=False)]
    return np.array(out + [pts[-1]])

SIDES = ['R', 'LR', 'LR', 'L']          # fourchettes only between fingers; the index's outer side is the welt
raw_paths = [finger_outline(FA[i], FB[i], FING[i][2], FHT, SIDES[i]) for i in range(4)]
raw_paths.append(finger_outline(TH1, TH2, THW, THT, 'LR', rc=0.0078, u0=-0.008))
welt_raw = [finger_side(FA[3], FB[3], FING[3][2], FHT, 'R'),
            poly([(0.0447, -0.0040, 0.094), (0.0420, -0.0100, 0.074), (0.0372, -0.0135, 0.054), (0.0352, -0.0130, 0.034),
                  (0.0390, -0.0095, 0.012), (0.0440, -0.0080, -0.004), (0.0505, -0.0035, -0.022), (0.0560, -0.0005, -0.040),
                  (0.0574, 0.0000, -0.052)])]
for zl in (0.0008, 0.0092):                      # the elastic is sewn in with two rows, on the back only
    raw_paths.append(np.array([(xx, -0.03, zl) for xx in np.arange(-0.033, 0.037, 0.0004)]))
raw_paths = [flatten(p) for p in raw_paths]; welt_raw = [flatten(p) for p in welt_raw]

def bvh_of(P, F): return BVHTree.FromPolygons(P.tolist(), F.tolist())
def snap(P, bvh, maxjump=0.0025):
    """project a path onto the surface, split it where it jumps (e.g. across a finger slit)"""
    pts = []
    for p in P:
        co = bvh.find_nearest(Vector(p))[0]
        if co is not None: pts.append(co[:])
    if not pts: return []
    pts = np.array(pts); out, cur = [], [pts[0]]
    for p in pts[1:]:
        if np.linalg.norm(p - cur[-1]) > maxjump:
            if len(cur) > 6: out.append(np.array(cur))
            cur = []
        cur.append(p)
    if len(cur) > 6: out.append(np.array(cur))
    return out

def kd_of(paths):
    kd = KDTree(max(1, sum(len(p) for p in paths))); n = 0
    for p in paths:
        for c in p: kd.insert(Vector(c), n); n += 1
    kd.balance(); return kd

bvh0 = bvh_of(V, F)
seam_paths = [s for p in raw_paths for s in snap(p, bvh0)]
welt_paths = [s for p in welt_raw for s in snap(p, bvh0)]
kd_s, kd_w = kd_of(seam_paths + welt_paths), kd_of(welt_paths)
dist = np.array([kd_s.find(Vector(p))[2] for p in V]); dwelt = np.array([kd_w.find(Vector(p))[2] for p in V])
seam = np.exp(-(dist / 0.00065) ** 2)
welt = np.exp(-(dwelt / 0.0009) ** 2)
disp -= 0.00024 * seam                                          # the needle line pressed into the leather
disp += 0.00007 * np.exp(-((dist - 0.0013) / 0.0006) ** 2)     # slight puckering beside it
disp += 0.00022 * np.exp(-(dwelt / 0.0011) ** 2)               # the welt strip stands a little proud
crease += 0.5 * seam

V = V + N * disp[:, None]
N = vnormals(V, F)

# ============================== objects ==============================
def mesh_from(name, P, Fc):
    me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], Fc.tolist(), shade_flat=False)
    me.polygons.foreach_set('use_smooth', np.ones(len(Fc), bool)); me.update(); return me
def link(ob): scn.collection.objects.link(ob); return ob

gme = mesh_from('Glove', V, F)
for nm, arr in (('seam', seam), ('crease', np.clip(crease, 0, 1.5)), ('welt', welt)):
    at = gme.attributes.new(nm, 'FLOAT', 'POINT'); at.data.foreach_set('value', arr.astype(np.float32))
glove = link(bpy.data.objects.new('Glove', gme))

# bound hem: the last 6 mm of the cuff, thickened into a band that wraps the cut edge
band_f = F[(V[F][:, :, 2] < HEM + 0.0062).all(1)]
bu = np.unique(band_f); br = -np.ones(len(V), np.int64); br[bu] = np.arange(len(bu))
bind = link(bpy.data.objects.new('Binding', mesh_from('Binding', V[bu], br[band_f])))
so = bind.modifiers.new('Band', 'SOLIDIFY'); so.thickness = 0.0034; so.offset = 0.2; so.use_rim = True
dg = bpy.context.evaluated_depsgraph_get(); dg.update()
bme = bpy.data.meshes.new_from_object(bind.evaluated_get(dg)); bind.modifiers.clear(); old_me = bind.data; bind.data = bme; bpy.data.meshes.remove(old_me)
bme.name = 'Binding'; bme.polygons.foreach_set('use_smooth', np.ones(len(bme.polygons), bool))
bV = np.array([v.co[:] for v in bme.vertices])
bvh_bind = BVHTree.FromPolygons(bV.tolist(), [list(p.vertices) for p in bme.polygons])
ring = np.array([(0.002 + 0.075 * math.cos(t), 0.03 * math.sin(t), HEM + 0.0031) for t in np.linspace(0, 2 * math.pi, 900)])
bind_paths = snap(ring, bvh_bind, maxjump=0.004)

# stitches: short lengths of thread lying in the seam
def stitches(paths, bvh, sides=6, caps=True, pitch=0.0031, dash=0.0020, w=0.00033, h=0.00023, lift=0.00008):
    Vs, Fs = [], []
    th = [2 * math.pi * i / sides for i in range(sides)]
    for P in paths:
        seg = np.linalg.norm(np.diff(P, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
        if s[-1] < dash * 1.5: continue
        for k in np.arange(0.0011, s[-1] - dash, pitch):
            a = np.array([np.interp(k, s, P[:, j]) for j in range(3)]); b = np.array([np.interp(k + dash, s, P[:, j]) for j in range(3)])
            co, nn, _, _ = bvh.find_nearest(Vector((a + b) / 2))
            nrm = np.array(nn); tg = b - a; tg /= np.linalg.norm(tg) + 1e-12
            bn = np.cross(tg, nrm); bn /= np.linalg.norm(bn) + 1e-12; nrm = np.cross(bn, tg)
            o = len(Vs)
            for end in (a, b):
                for t_ in th: Vs.append(end + nrm * lift + bn * (w * math.cos(t_)) + nrm * (h * math.sin(t_)))
            for i in range(sides):
                j = (i + 1) % sides; Fs.append((o + i, o + j, o + sides + j, o + sides + i))
            if caps:
                ca = len(Vs); Vs.append(a - tg * 0.00018 + nrm * lift); Vs.append(b + tg * 0.00018 + nrm * lift)
                for i in range(sides):
                    j = (i + 1) % sides; Fs.append((ca, o + j, o + i)); Fs.append((ca + 1, o + sides + i, o + sides + j))
    return np.array(Vs).reshape(-1, 3), Fs

bvh1 = bvh_of(V, F)
fin_paths = [s for p in seam_paths + welt_paths for s in snap(p, bvh1)]
sv, sf = stitches(fin_paths, bvh1); bv_, bf_ = stitches(bind_paths, bvh_bind)
allV = np.concatenate([sv, bv_]); allF = sf + [tuple(i + len(sv) for i in fc) for fc in bf_]
sme = bpy.data.meshes.new('Stitches'); sme.from_pydata(allV.tolist(), [], allF, shade_flat=False)
sme.polygons.foreach_set('use_smooth', np.ones(len(allF), bool)); sme.update()
stitch = link(bpy.data.objects.new('Stitches', sme))

# ============================== materials ==============================
def node(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def mrange(nt, src, fmin, fmax, tmin, tmax, interp='LINEAR'):
    m = node(nt, 'ShaderNodeMapRange', interpolation_type=interp)
    m.inputs['From Min'].default_value, m.inputs['From Max'].default_value = fmin, fmax
    m.inputs['To Min'].default_value, m.inputs['To Max'].default_value = tmin, tmax
    nt.links.new(src, m.inputs['Value']); return m.outputs['Result']
def math_(nt, op, a, b=None, c=None):
    m = node(nt, 'ShaderNodeMath', operation=op)
    for sock, val in zip(m.inputs, (a, b, c)):
        if val is None: continue
        if isinstance(val, (int, float)): sock.default_value = val
        else: nt.links.new(val, sock)
    return m.outputs['Value']
def mix(nt, a, b, fac, blend='MIX'):
    m = node(nt, 'ShaderNodeMix', data_type='RGBA', blend_type=blend)
    for sock, val in ((m.inputs['A'], a), (m.inputs['B'], b), (m.inputs['Factor'], fac)):
        if isinstance(val, (int, float)): sock.default_value = val
        elif isinstance(val, tuple): sock.default_value = val
        else: nt.links.new(val, sock)
    return m.outputs['Result']

def leather_mat():
    m = bpy.data.materials.new('Deerskin_Yellow'); nt = m.node_tree; L = nt.links
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = node(nt, 'ShaderNodeOutputMaterial'); bs = node(nt, 'ShaderNodeBsdfPrincipled'); tc = node(nt, 'ShaderNodeTexCoord')
    co = tc.outputs['Object']
    # natural grain: two networks of fine creases on gently warped coordinates, plus pores
    warp = node(nt, 'ShaderNodeTexNoise'); warp.inputs['Scale'].default_value = 85; warp.inputs['Detail'].default_value = 3
    L.new(co, warp.inputs['Vector'])
    vs = node(nt, 'ShaderNodeVectorMath', operation='SUBTRACT'); L.new(warp.outputs['Color'], vs.inputs[0]); vs.inputs[1].default_value = (0.5, 0.5, 0.5)
    vk = node(nt, 'ShaderNodeVectorMath', operation='SCALE'); L.new(vs.outputs['Vector'], vk.inputs[0]); vk.inputs['Scale'].default_value = 0.006
    va = node(nt, 'ShaderNodeVectorMath', operation='ADD'); L.new(co, va.inputs[0]); L.new(vk.outputs['Vector'], va.inputs[1])
    wco = va.outputs['Vector']
    g1 = node(nt, 'ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); g1.inputs['Scale'].default_value = 330; L.new(wco, g1.inputs['Vector'])
    g2 = node(nt, 'ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); g2.inputs['Scale'].default_value = 900; L.new(wco, g2.inputs['Vector'])
    pb = node(nt, 'ShaderNodeTexVoronoi', feature='SMOOTH_F1'); pb.inputs['Scale'].default_value = 700; L.new(wco, pb.inputs['Vector'])
    pr = node(nt, 'ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); pr.inputs['Scale'].default_value = 1800; L.new(co, pr.inputs['Vector'])
    c1 = mrange(nt, g1.outputs['Distance'], 0.0, 0.14, 1.0, 0.0, 'SMOOTHSTEP')
    c2 = mrange(nt, g2.outputs['Distance'], 0.0, 0.16, 1.0, 0.0, 'SMOOTHSTEP')
    hgt = math_(nt, 'MULTIPLY_ADD', c1, -0.35, math_(nt, 'MULTIPLY_ADD', c2, -0.25,
          math_(nt, 'MULTIPLY_ADD', pb.outputs['Distance'], -0.30, math_(nt, 'MULTIPLY', pr.outputs['Distance'], 0.12))))
    b1 = node(nt, 'ShaderNodeBump'); b1.inputs['Strength'].default_value = 0.34; b1.inputs['Distance'].default_value = 0.0002
    L.new(hgt, b1.inputs['Height'])
    asm = node(nt, 'ShaderNodeAttribute', attribute_name='seam'); acr = node(nt, 'ShaderNodeAttribute', attribute_name='crease')
    awt = node(nt, 'ShaderNodeAttribute', attribute_name='welt')
    b2 = node(nt, 'ShaderNodeBump'); b2.inputs['Strength'].default_value = 0.45; b2.inputs['Distance'].default_value = 0.0004
    L.new(math_(nt, 'SUBTRACT', 1.0, asm.outputs['Fac']), b2.inputs['Height']); L.new(b1.outputs['Normal'], b2.inputs['Normal'])
    L.new(b2.outputs['Normal'], bs.inputs['Normal'])
    # colour: rich yellow with slow drift and fine mottling, darker in creases and folds
    drift = node(nt, 'ShaderNodeTexNoise'); drift.inputs['Scale'].default_value = 14; drift.inputs['Detail'].default_value = 3
    L.new(co, drift.inputs['Vector'])
    ramp = node(nt, 'ShaderNodeValToRGB'); e = ramp.color_ramp.elements
    e[0].position = 0.38; e[0].color = (0.56, 0.31, 0.005, 1); e[1].position = 0.66; e[1].color = (0.76, 0.46, 0.010, 1)
    L.new(drift.outputs['Fac'], ramp.inputs['Fac'])
    mott = node(nt, 'ShaderNodeTexNoise'); mott.inputs['Scale'].default_value = 120; mott.inputs['Detail'].default_value = 4
    L.new(co, mott.inputs['Vector'])
    col = mix(nt, ramp.outputs['Color'], mrange(nt, mott.outputs['Fac'], 0.3, 0.7, 0.93, 1.04), 1.0, 'MULTIPLY')
    dark = math_(nt, 'MULTIPLY_ADD', acr.outputs['Fac'], -0.26, math_(nt, 'MULTIPLY_ADD', c1, -0.05, 1.0))
    col = mix(nt, col, dark, 1.0, 'MULTIPLY')
    ao = node(nt, 'ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.007
    col = mix(nt, col, mrange(nt, ao.outputs['AO'], 0.0, 1.0, 0.62, 1.0), 1.0, 'MULTIPLY')
    col = mix(nt, col, (0.62, 0.52, 0.32, 1.0), math_(nt, 'MULTIPLY', awt.outputs['Fac'], 0.85))     # pale welt strip
    geo = node(nt, 'ShaderNodeNewGeometry')
    col = mix(nt, col, (0.60, 0.48, 0.26, 1.0), geo.outputs['Backfacing'])                          # suede inside
    L.new(col, bs.inputs['Base Color'])
    micro = node(nt, 'ShaderNodeTexNoise'); micro.inputs['Scale'].default_value = 420; micro.inputs['Detail'].default_value = 3
    L.new(co, micro.inputs['Vector'])
    rough = math_(nt, 'MULTIPLY_ADD', acr.outputs['Fac'], 0.12, math_(nt, 'MULTIPLY_ADD', c1, 0.05, mrange(nt, micro.outputs['Fac'], 0.3, 0.7, 0.40, 0.56)))
    matte = math_(nt, 'MAXIMUM', awt.outputs['Fac'], geo.outputs['Backfacing'])
    rmix = node(nt, 'ShaderNodeMix', data_type='FLOAT'); L.new(matte, rmix.inputs['Factor']); L.new(rough, rmix.inputs['A']); rmix.inputs['B'].default_value = 0.92
    L.new(rmix.outputs['Result'], bs.inputs['Roughness'])
    for k, v in (('Sheen Weight', 0.15), ('Sheen Roughness', 0.45), ('Coat Weight', 0.10), ('Coat Roughness', 0.32), ('Specular IOR Level', 0.45)):
        if k in bs.inputs: bs.inputs[k].default_value = v
    L.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return m

def simple_mat(name, color, rough, sheen=0.0, bump_scale=0.0):
    m = bpy.data.materials.new(name); nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = color; bs.inputs['Roughness'].default_value = rough
    if 'Sheen Weight' in bs.inputs: bs.inputs['Sheen Weight'].default_value = sheen
    if bump_scale:
        nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = bump_scale
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.25; bp.inputs['Distance'].default_value = 0.0002
        nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], bs.inputs['Normal'])
    return m

gme.materials.append(leather_mat())
bme.materials.append(simple_mat('Binding_Dark', (0.012, 0.009, 0.007, 1), 0.85, 0.25, 1500))
sme.materials.append(simple_mat('Thread_Yellow', (0.64, 0.43, 0.07, 1), 0.7, 0.3, 2500))

# ============================== web model (command line only) ==============================
if BG:
    def evaluated_copy(ob, name, ratio):
        md = ob.modifiers.new('dec', 'DECIMATE'); md.ratio = ratio
        dg = bpy.context.evaluated_depsgraph_get(); dg.update()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.remove(md)
        me.name = name; return link(bpy.data.objects.new(name, me))
    gw = evaluated_copy(glove, 'Glove_web', 0.12); bw = evaluated_copy(bind, 'Binding_web', 0.35)
    wv, wf = stitches(fin_paths, bvh1, sides=4, caps=False); wv2, wf2 = stitches(bind_paths, bvh_bind, sides=4, caps=False)
    swm = bpy.data.meshes.new('Stitches_web'); swm.from_pydata(np.concatenate([wv, wv2]).tolist(), [], wf + [tuple(i + len(wv) for i in fc) for fc in wf2], shade_flat=False)
    swm.materials.append(sme.materials[0]); sw = link(bpy.data.objects.new('Stitches_web', swm))
    for o in scn.objects: o.select_set(o in (gw, bw, sw))
    bpy.context.view_layer.objects.active = gw
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'glove.glb'), export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_normals=True, export_materials='EXPORT')
    for o in (gw, bw, sw): bpy.data.objects.remove(o, do_unlink=True)

# ============================== the pair on a table ==============================
for ch in (bind, stitch): ch.parent = glove
gr = link(bpy.data.objects.new('Glove_R', gme)); gr.scale = (-1, 1, 1)
for ch, nm in ((bind, 'Binding_R'), (stitch, 'Stitches_R')):
    c2 = link(bpy.data.objects.new(nm, ch.data)); c2.parent = gr
z0t = max(V[:, 1].max(), bV[:, 1].max()) + 0.0002
ROT_L, ROT_R, GAP = -6.0, 8.0, 0.016
def world_xy(P, rz, mirror):
    M = np.array(Euler((math.radians(-90), 0, math.radians(rz))).to_matrix())
    return (P * np.array([-1.0 if mirror else 1.0, 1, 1])) @ M.T
WL, WR = world_xy(V, ROT_L, False), world_xy(V, ROT_R, True)
xl, xr = -GAP / 2 - WL[:, 0].max(), GAP / 2 - WR[:, 0].min()          # thumbs point at each other, never touch
glove.rotation_euler = (math.radians(-90), 0, math.radians(ROT_L)); glove.location = (xl, 0.0, z0t)
gr.rotation_euler = (math.radians(-90), 0, math.radians(ROT_R)); gr.location = (xr, -0.010, z0t)
cx = 0.5 * ((WL[:, 0] + xl).min() + (WR[:, 0] + xr).max()); cy = 0.5 * (min(WL[:, 1].min(), WR[:, 1].min() - 0.010) + max(WL[:, 1].max(), WR[:, 1].max() - 0.010))

tme = bpy.data.meshes.new('Table'); tme.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
tm = bpy.data.materials.new('Table_Leather'); p = tm.node_tree.nodes['Principled BSDF']
p.inputs['Base Color'].default_value = (0.016, 0.016, 0.017, 1)
tn = tm.node_tree.nodes.new('ShaderNodeTexNoise'); tn.inputs['Scale'].default_value = 6; tn.inputs['Detail'].default_value = 5
tr = tm.node_tree.nodes.new('ShaderNodeMapRange'); tr.inputs['To Min'].default_value = 0.45; tr.inputs['To Max'].default_value = 0.7
tm.node_tree.links.new(tn.outputs['Fac'], tr.inputs['Value']); tm.node_tree.links.new(tr.outputs['Result'], p.inputs['Roughness'])
tme.materials.append(tm); link(bpy.data.objects.new('Table', tme))

tgt = Vector((cx, cy, 0.01))
def light(name, off, energy, size, color):
    o = link(bpy.data.objects.new(name, bpy.data.lights.new(name, 'AREA')))
    o.data.energy = energy; o.data.size = size; o.data.color = color; o.location = tgt + Vector(off)
    o.rotation_euler = (tgt - o.location).to_track_quat('-Z', 'Y').to_euler()
light('Key', (-0.5, -0.3, 0.6), 14, 0.8, (1.0, 0.96, 0.9))
light('Fill', (0.6, -0.45, 0.3), 2.5, 1.0, (0.9, 0.94, 1.0))
light('Rim', (0.1, 0.65, 0.3), 7, 0.5, (1.0, 0.94, 0.86))
scn.world = bpy.data.worlds.new('World')
bgn = scn.world.node_tree.nodes['Background']; bgn.inputs['Color'].default_value = (0.03, 0.028, 0.026, 1); bgn.inputs['Strength'].default_value = 0.15

cam = link(bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))); scn.camera = cam
cam.data.lens = 60; cam.location = tgt + Vector((0.0, -0.33, 0.63))
cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = (cam.location - tgt).length; cam.data.dof.aperture_fstop = 5.6

scn.render.engine = 'CYCLES'; scn.cycles.samples = 192; scn.cycles.use_denoising = True
scn.cycles.preview_samples = 32; scn.cycles.use_preview_denoising = True
scn.view_settings.view_transform = 'AgX'
try: scn.view_settings.look = 'AgX - Punchy'
except Exception: pass
scn.render.resolution_x = 1600; scn.render.resolution_y = 1200

STATS = {'glove_tris': sum(len(p.vertices) - 2 for p in gme.polygons), 'stitches': len(sf) // 18 + len(bf_) // 18,
         'seam_paths': len(fin_paths), 'z0': round(float(z0t), 4), 'x_left': round(float(xl), 4), 'x_right': round(float(xr), 4)}
if not BG:
    for a in bpy.context.window.screen.areas:
        if a.type == 'VIEW_3D':
            sp = a.spaces.active; sp.shading.type = 'MATERIAL'; sp.shading.use_scene_lights = True; sp.shading.use_scene_world = True
            sp.region_3d.view_perspective = 'CAMERA'; sp.overlay.show_overlays = False
    try: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'aoc_glove.blend'), copy=True)
    except Exception as e: STATS['save'] = str(e)
else:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'aoc_glove.blend'))
print('STATS', STATS)
result = STATS

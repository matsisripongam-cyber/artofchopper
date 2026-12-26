"""Every part of the classic helmet as plain arrays (verts, faces, normals, uv), built on shape.py."""
import numpy as np
from shape import *
S = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)

def vnormals(V, F):
    n = np.zeros_like(V)
    if F.shape[1] == 4: fn = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]])
    else: fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(F.shape[1]): np.add.at(n, F[:, k], fn)
    return unit(n)
def tri(F): return F if F.shape[1] == 3 else np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])

# ------------------------------------------------------------ the edge frame
import os
NE = int(os.environ.get('NE', 480))
EP, ELEN = edge_curve(NE, .45)
ET = unit(np.roll(EP, -1, 0) - np.roll(EP, 1, 0)); EN = normal(EP); EB = np.cross(ET, EN)
if EB[0, 1] > 0: EB = -EB                      # EB points off the shell: down at the brow, down at the hem
ES = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(EP, axis=0), axis=1))])

def inside_mask(Q, shrink=0.0):
    """is a point of the shell on the covered side of the edge (at least `shrink` away from it)?"""
    from scipy.spatial import cKDTree
    d, i = cKDTree(EP).query(Q); side = np.sum((Q - EP[i]) * EB[i], 1)
    # nearest-point sign is only reliable close to the edge: settle the rest with a polygon test seen from the crown
    def plan(P): u = unit(P); th = np.arccos(u[:, 1]); a = np.arctan2(u[:, 0], u[:, 2]); return np.stack([th * np.cos(a), th * np.sin(a)], 1)
    from matplotlib.path import Path
    ok = Path(plan(EP)).contains_points(plan(Q))
    return ok & (d >= shrink), np.where(ok, d, -d)

# ------------------------------------------------------------ liner thickness (distance in from the outer shell)
def depth(q):
    x, y, z = q[..., 0], q[..., 1], q[..., 2]
    if KIND == 'half': return .125 + .03 * S(.35, 0, y)
    t = .148 + .022 * S(.45, .2, y) * S(.45, .75, z)                                  # crown, a little more at the temples
    t = t + .112 * S(.24, .02, y) * S(-.16, .03, z)                                   # cheek pads
    t = t - .030 * np.exp(-((y + .18) / .24) ** 2 - ((z + .30) / .16) ** 2)           # ear pockets
    t = t + .045 * S(-.42, -.68, y) * S(-.12, -.34, z)                                # neck roll
    return t

def sweep(profile, pts=EP, B=EB, N=EN, closed=True, on_shell=True):
    """profile(i) -> (m, 2) array of (b, n) offsets from edge point i. Returns verts (ring by ring) and quads"""
    m = len(profile(0)); n = len(pts); V = np.zeros((n, m, 3))
    pr = np.stack([profile(i) for i in range(n)])
    for k in range(m):
        base = pts + B * pr[:, k, 0:1]
        if on_shell: base = surf(base); nn = normal(base)
        else: nn = N
        V[:, k] = base + nn * pr[:, k, 1:2]
    F = []
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(m - 1): F.append((i * m + k, j * m + k, j * m + k + 1, i * m + k + 1))
    return V.reshape(-1, 3), np.array(F), m

def arc(cx, cy, rx, ry, a0, a1, n): t = np.radians(np.linspace(a0, a1, n)); return np.stack([cx + rx * np.cos(t), cy + ry * np.sin(t)], 1)

def orient(V, F, ref):
    """flip the winding if normals point the wrong way (ref: per-vertex direction the surface should face)"""
    n = vnormals(V, F)
    return (F, n) if np.sum(n * ref) > 0 else (F[:, ::-1], -n)

def dedupe_seam(m, uv_u_total):
    pass

# ------------------------------------------------------------ rubber edge trim: a fat U-channel
def trim():
    k = .86 if KIND == 'half' else 1.0
    # (b, n): starts at the lip on the paint, over the rounded face, round the edge and back inside
    p = np.concatenate([[(-.0600, -.001)], arc(-.0520, .0075, .0085, .0085, 180, 100, 6), [(-.036, .0182), (-.016, .0196)], arc(-.004, -.006, .030, .0256, 88, 0, 9)[1:],
                        [(.0265, -.022)], arc(-.002, -.036, .0280, .0240, 0, -90, 7)[0:], [(-.030, -.060)]]) * k
    V, F, m = sweep(lambda i: p)
    cen = np.repeat(surf(EP) - EN * .018 - EB * .015, m, 0)
    F, N = orient(V, F, V - cen)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    uv = np.stack([np.repeat(ES, m), np.tile(s, NE)], 1)
    return V, F, N, uv

# ------------------------------------------------------------ padded band: what you see around the opening, inside the trim
def band():
    T = depth(EP) + .016
    curv = np.linalg.norm(np.roll(ET, -1, 0) - np.roll(ET, 1, 0), axis=1) / np.maximum(np.linalg.norm(np.roll(EP, -1, 0) - np.roll(EP, 1, 0), axis=1), 1e-6)
    from scipy.ndimage import gaussian_filter1d as g1
    T = g1(T, 5, mode='wrap'); w = g1(np.clip(.62 / np.maximum(curv, .5), .13, .24), 8, mode='wrap')
    cheek = S(.12, .20, T - .016)
    def prof(i):
        t, ww = T[i], w[i]; rc = min(.085 - .030 * cheek[i], t * .5); bul = .010 + .004 * cheek[i]
        wall = np.stack([bul * np.sin(np.linspace(.25, 1, 6) * np.pi / 2), -np.linspace(.030, t - rc, 6)], 1)
        c = arc(bul - rc, -(t - rc), rc, rc, 0, -90, 8)[1:]
        fb = np.linspace(bul - rc, bul - rc - ww, 8)[1:]; k = np.linspace(0, 1, 8)[1:]
        under = depth(surf(EP[i] + EB[i] * fb[:, None]))                           # follow the liner, then slip underneath it
        blend = S(0, .45, k); flat = np.stack([fb, -(t * (1 - blend) + (under + .016) * blend) + .026 * S(.55, 1, k)], 1)
        return np.concatenate([wall, c, flat])
    V, F, m = sweep(prof)
    # soft irregularity: foam under stretched fabric is never perfectly even
    s = np.repeat(ES, m); k = np.tile(np.arange(m), NE); N0 = vnormals(V, F)
    puff = .0022 * np.sin(s * 9.1 + 1.3) * np.sin(k / m * 5 + s * 2.7) + .0014 * np.sin(s * 23 + k * .5)
    inward = np.repeat(EB * .3 - EN, m, 0); F, N = orient(V, F, inward); V = V + N * puff[:, None]; N = vnormals(V, F)
    pr = np.stack([prof(i) for i in range(NE)]); arcl = np.concatenate([np.zeros((NE, 1)), np.cumsum(np.linalg.norm(np.diff(pr, axis=1), axis=2), 1)], 1)
    return V, F, N, np.stack([s, arcl.reshape(-1)], 1)

# ------------------------------------------------------------ shell and liner dome on the (phi, theta) grid
THREF = np.pi * THREF_
def grid(nu, nv, thmax=np.pi * THREF_):
    u = np.arange(nu + 1) / nu; th = np.linspace(0, 1, nv + 1) * thmax
    U, TH = np.meshgrid(u, th); ph = U * 2 * np.pi
    d = np.stack([-np.cos(ph) * np.sin(TH), np.cos(TH), np.sin(ph) * np.sin(TH)], -1).reshape(-1, 3)
    I, J = np.meshgrid(np.arange(nu), np.arange(nv)); a = (J * (nu + 1) + I).ravel(); F = np.stack([a, a + nu + 1, a + nu + 2, a + 1], 1)
    return d, F, U.ravel(), TH.ravel()
def shell(nu=360, nv=180):
    d, F, u, th = grid(nu, nv); V = surf(d); ok, _ = inside_mask(V)
    F = F[ok[F].all(1)]; used = np.unique(F); m = -np.ones(len(V), int); m[used] = np.arange(len(used))
    V = V[used]; F = m[F]; N = normal(V)
    if np.sum(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * N[F[:, 0]]) < 0: F = F[:, ::-1]
    return V, F, N, np.stack([u[used], 1 - th[used] / THREF], 1)
def liner(nu=120, nv=64):
    d, F, u, th = grid(nu, nv); Q = surf(d); ok, _ = inside_mask(Q, .045); NQ = normal(Q)
    T = depth(Q); a = np.arctan2(Q[:, 0], Q[:, 2])
    top = S(.18, .40, Q[:, 1])                                                       # stitched channels across the crown liner
    for c, wd in ((0, .020), (.30, .018), (-.30, .018)): T = T - .012 * np.exp(-((Q[:, 0] - c) / wd) ** 2) * top
    T = T + .006 * top * (1 - np.exp(-((np.abs(Q[:, 0]) - .15) / .07) ** 2))
    V = Q - NQ * T[:, None]
    F = F[ok[F].all(1)]; used = np.unique(F); m = -np.ones(len(V), int); m[used] = np.arange(len(used)); V = V[used]; F = m[F]
    F, N = orient(V, F, -NQ[used])
    uv = np.stack([th * np.cos(a), th * np.sin(a)], 1)[used] * .82
    return V, F, N, uv

# ------------------------------------------------------------ hardware
def lathe(prof, seg=36):
    """revolve (r, h) points about the h axis; duplicated rings where the profile turns sharply keep edges crisp"""
    prof = np.array(prof, float); t = np.arange(seg) / seg * 2 * np.pi; n = len(prof)
    V = np.stack([np.outer(np.cos(t), prof[:, 0]), np.outer(np.sin(t), prof[:, 0]), np.tile(prof[:, 1], (seg, 1))], -1).reshape(-1, 3)
    F = np.array([(i * n + k, ((i + 1) % seg) * n + k, ((i + 1) % seg) * n + k + 1, i * n + k + 1) for i in range(seg) for k in range(n - 1)])
    d = np.gradient(prof, axis=0); nr = unit(np.stack([d[:, 1], -d[:, 0]], 1))
    N = np.stack([np.outer(np.cos(t), nr[:, 0]), np.outer(np.sin(t), nr[:, 0]), np.tile(nr[:, 1], (seg, 1))], -1).reshape(-1, 3)
    if np.sum(N[:, 2]) < 0: N = -N
    if np.sum(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * (N[F[:, 0]] + N[F[:, 2]])) < 0: F = F[:, ::-1]
    return V, F, N, np.zeros((len(V), 2))
def fine(p, n=3):
    """round every corner of a profile a little"""
    p = np.array(p, float); out = [p[0]]
    for a, b, c in zip(p[:-2], p[1:-1], p[2:]):
        r = min(.0022, .45 * np.linalg.norm(b - a), .45 * np.linalg.norm(c - b)); q0 = b + unit(a - b) * r; q1 = b + unit(c - b) * r
        for t in np.linspace(0, 1, n): out.append((1 - t) ** 2 * q0 + 2 * t * (1 - t) * b + t * t * q1)
    return np.array(out + [p[-1]])
SNAP = fine([(.0555, -.006), (.0555, .0045), (.0500, .0095), (.0395, .0125), (.0385, .0165), (.0330, .0175), (.0312, .0250), (.0345, .0330), (.0342, .0400), (.0300, .0435), (.0225, .0425), (.0190, .0340), (.0180, .0215), (.0000, .0205)])
RIVET = np.concatenate([[(.0315, -.004)], arc(0, 0, .0315, .0150, 4, 90, 12)])
CAP = np.concatenate([[(.0440, -.004), (.0440, .0035)], arc(0, .0035, .0440, .0135, 12, 90, 14)])
def place(part, p, n, spin=0.0):
    V, F, N, uv = part; n = unit(np.asarray(n, float)); a = unit(np.cross([0, 1, 0], n)); b = np.cross(n, a)
    M = np.stack([a, b, n], 1); return V @ M.T + p, F, N @ M.T, uv
SNAPS = [(0, .695, .800), (.560, .520, .640), (-.560, .520, .640), (.74, -.585, .365), (-.74, -.585, .365)]
RIVETS = [(.80, -.430, .275), (-.80, -.430, .275)]

def ribbon(P, W, width, thick, cap_round=False, m=4):
    """flat strap along points P with width directions W, slightly rounded edges"""
    T = unit(np.gradient(P, axis=0)); W = unit(W - T * np.sum(W * T, 1, keepdims=True)); Nn = np.cross(T, W)
    hw = np.broadcast_to(np.asarray(width, float) / 2, (len(P),)); h = thick / 2; e = min(.35 * thick, .006)
    sec = [(-1, 0, -h + e), (-1, e, -h), (-.33, 0, -h), (.33, 0, -h), (1, -e, -h), (1, 0, -h + e), (1, 0, h - e), (1, -e, h), (.33, 0, h), (-.33, 0, h), (-1, e, h), (-1, 0, h - e)]
    n = len(sec); V = np.stack([P + W * (hw * a + off)[:, None] + Nn * b for a, off, b in sec], 1).reshape(-1, 3)
    F = np.array([(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for i in range(len(P) - 1) for k in range(n)])
    caps = [tuple(range(n)), tuple((len(P) - 1) * n + k for k in range(n))][:]
    F = np.concatenate([F, [(c[0], c[a], c[a + 1], c[a + 1]) for c in caps for a in range(1, n - 1)]])
    cen = np.repeat(P, n, 0); F, N = orient(V, F, V - cen)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    uv = np.stack([np.repeat(s, n), np.tile([a for a, _, _ in sec], len(P)) * np.repeat(hw, n)], 1)
    return V, F, N, uv

def spline(ctrl, n):
    from scipy.interpolate import CubicSpline
    c = np.array(ctrl, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c[:, :3], axis=0), axis=1))]); return CubicSpline(s, c)(np.linspace(0, s[-1], n))

FLOOR = float(trim()[0][:, 1].min()) - .001
def chin_strap():
    y0 = FLOOR + .070
    c = [(-.640, -.60, .315), (-.560, -.665, .355), (-.475, y0 + .070, .430), (-.300, y0 + .010, .535), (0, y0, .590), (.300, y0 + .010, .535), (.475, y0 + .070, .430), (.560, -.665, .355), (.640, -.60, .315)]
    w = [(.35, .35, .85), (.30, .45, .80), (.16, .74, .45), (.05, .95, -.05), (0, .95, -.28), (-.05, .95, -.05), (-.16, .74, .45), (-.30, .45, .80), (-.35, .35, .85)]
    q = spline([a + b for a, b in zip(c, w)], 110); return q[:, :3], q[:, 3:]
def strap():
    P, W = chin_strap(); return ribbon(P, W, .140, .013)
def slider():
    """plastic slider: a rounded rectangular frame with a centre bar"""
    P, W = chin_strap(); i = int(np.argmin(np.abs(P[:, 0] - .10))); T = unit(P[i + 1] - P[i - 1]); w = unit(W[i] - T * (W[i] @ T)); n = np.cross(T, w)
    if n[2] < 0: n = -n
    parts = []
    def bar(a, b, r1, r2):
        q = np.linspace(a, b, 2); parts.append(tube(np.array([P[i] + T * u + w * v + n * h for u, v, h in q]), r1, 10, flat=(n, r2)))
    hx, hy = .062, .088; loop = np.concatenate([arc(hx - .02, hy - .02, .02, .02, 0, 90, 5), arc(-hx + .02, hy - .02, .02, .02, 90, 180, 5), arc(-hx + .02, -hy + .02, .02, .02, 180, 270, 5), arc(hx - .02, -hy + .02, .02, .02, 270, 360, 5)])
    parts.append(tube(np.array([P[i] + T * u + w * v + n * .006 for u, v in loop]), .0125, 10, closed=True))
    parts.append(tube(np.array([P[i] + w * v + n * .017 for v in np.linspace(-hy, hy, 5)]), .0115, 10))
    return merge(parts)
def tube(P, r, seg=10, closed=False, flat=None):
    P = np.asarray(P, float); n = len(P)
    T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else unit(np.gradient(P, axis=0))
    a = np.cross(T[0], [0, 1, 0]); a = a if np.linalg.norm(a) > .1 else np.cross(T[0], [1, 0, 0]); A = [unit(a)]
    for i in range(1, n): v = A[-1] - T[i] * (A[-1] @ T[i]); A.append(unit(v))
    A = np.array(A); Bv = np.cross(T, A); t = np.arange(seg) / seg * 2 * np.pi
    N = (A[:, None] * np.cos(t)[None, :, None] + Bv[:, None] * np.sin(t)[None, :, None]); V = (P[:, None] + N * r).reshape(-1, 3)
    F = np.array([(i * seg + k, ((i + 1) % n) * seg + k, ((i + 1) % n) * seg + (k + 1) % seg, i * seg + (k + 1) % seg) for i in range(n if closed else n - 1) for k in range(seg)])
    F, N2 = orient(V, F, N.reshape(-1, 3)); return V, F, N2, np.zeros((len(V), 2))
def merge(ps):
    V, F, N, U, o = [], [], [], [], 0
    for v, f, n, u in ps:
        f = f if f.shape[1] == 4 else np.concatenate([f, f[:, 2:]], 1); V.append(v); F.append(f + o); N.append(n); U.append(u); o += len(v)
    return np.concatenate(V), np.concatenate(F), np.concatenate(N), np.concatenate(U)
def drings():
    """a pair of chrome D-rings where the strap leaves the pad"""
    P, W = chin_strap(); out = []
    for side, i0, off in ((1, 91, 0), (1, 94, .015)):
        T = unit(P[i0 + 1] - P[i0 - 1]); w = unit(W[i0] - T * (W[i0] @ T)); n = np.cross(T, w)
        if n @ np.array([-1, 0, .6]) < 0: n = -n
        R_ = .088; a = np.radians(np.linspace(-90, 90, 22)); d = [(np.cos(t) * R_ * .80, np.sin(t) * R_) for t in a] + [(0.0, v) for v in np.linspace(R_ * .8, -R_ * .8, 5)]
        out.append(tube(np.array([P[i0] + n * (.016 + off) + T * u * -1 + w * v for u, v in d]), .0085, 10, closed=True))
    return merge(out)

# ------------------------------------------------------------ goggle strap tab at the nape
HALF_RIVETS = [(a, h) for a in (-2.55, -.62, .62, 2.55) for h in (.085,)]
def half_rivets():
    out = []
    for a, h in HALF_RIVETS:
        i = int(np.argmin(np.abs(np.angle(np.exp(1j * (np.arctan2(EP[:, 0], EP[:, 2]) - a)))))); p = surf((EP[i] - EB[i] * (h + .035))[None])[0]; out.append((p, normal(p[None])[0]))
    return out
def rear_tab():
    ys = np.linspace(-.645, -.84, 16); prof = []
    for y in ys:                                          # up the outside of the shell, standing a little proud
        z = -np.interp(-y, [.4, .6, .8, .9], [.93, .87, .76, .68]); q = surf(np.array([[0, y, z]]))[0]; n = normal(q[None])[0]
        t = (y + .645) / (-.195); prof.append(q + n * (.030 + .016 * np.sin(np.pi * t) + .010 * t))
    b = EP[NE // 2]; bn, bb = EN[NE // 2], EB[NE // 2]
    prof += [b + bb * u + bn * v for u, v in ((.012, .040), (.036, .018), (.043, -.012), (.034, -.040), (.012, -.050))]
    P = spline([tuple(p) for p in prof], 60); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    hw = .080 * np.sqrt(np.clip(1 - np.clip(1 - s / .080, 0, 1) ** 2, .02, 1))       # rounded top end
    V, F, N, uv = ribbon(P, np.tile([1.0, 0, 0], (len(P), 1)), hw * 2, .020)
    i = int(np.argmin(np.abs(s - .085))); T = unit(P[i + 1] - P[i - 1]); n = np.cross([1.0, 0, 0], T); n = n if n[2] < 0 else -n
    return (V, F, N, uv), (P[i] + n * .010, n)

if __name__ == '__main__':
    import trimesh
    col = dict(shell=(190, 20, 25), trim=(40, 40, 42), band=(95, 98, 104), liner=(45, 46, 50), snap=(220, 220, 215), strap=(30, 30, 32), tab=(38, 36, 35), slider=(20, 20, 20))
    tab, (cp, cn) = rear_tab(); snap = lathe(SNAP); riv = lathe(RIVET)
    P = [('shell', shell(200, 110)), ('trim', trim()), ('band', band()), ('liner', liner()), ('strap', strap()), ('slider', slider()), ('snap', drings()), ('tab', tab), ('snap', place(lathe(CAP), cp, cn))]
    for q in SNAPS: p = surf(np.array([q]))[0]; P.append(('snap', place(snap, p, normal(p[None])[0])))
    for q in RIVETS: p = surf(np.array([q]))[0]; P.append(('snap', place(riv, p, normal(p[None])[0])))
    print('floor', FLOOR); [print(n, len(v[0]), 'verts', len(tri(v[1])), 'tris') for n, v in P[:9]]
    # quick embree preview: flat studio light + one reflection
    V = []; F = []; C_ = []; N = []; o = 0
    for n, (v, f, nn, u) in P: f = tri(f); V.append(v); F.append(f + o); N.append(nn); C_.append(np.tile(np.array(col[n], float) / 255, (len(v), 1))); o += len(v)
    V, F, C_, N = map(np.concatenate, (V, F, C_, N)); mesh = trimesh.Trimesh(V, F, process=False)
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    rt = RayMeshIntersector(mesh); import cv2
    views = [(3.6, 1.4, 5.1), (0, .1, 6.3), (6.3, .2, 0), (0, .2, -6.3), (2.6, -.6, 5.6), (-3, 3.4, -4.2)]; tiles = []
    for cpos in views:
        w, h = 620, 520; cpos = np.array(cpos); fwd = unit(-cpos + [0, .02, 0]); rgt = unit(np.cross(fwd, [0, 1, 0])); up = np.cross(rgt, fwd)
        xx, yy = np.meshgrid((np.arange(w) - w / 2) / h, -(np.arange(h) - h / 2) / h); d = unit(fwd + (rgt * xx[..., None] + up * yy[..., None]) * 2 * np.tan(np.radians(11.5))).reshape(-1, 3)
        loc, ir, it = rt.intersects_location(np.tile(cpos, (len(d), 1)), d, multiple_hits=False)
        bc = trimesh.triangles.points_to_barycentric(V[F[it]], loc); n = unit((N[F[it]] * bc[..., None]).sum(1)); c = (C_[F[it]] * bc[..., None]).sum(1)
        lt = .35 + .55 * np.clip(n @ unit(np.array([.5, .8, .55])), 0, 1) + .2 * np.clip(n @ unit(np.array([-.7, .2, .5])), 0, 1)
        r = d[ir] - 2 * np.sum(d[ir] * n, 1, keepdims=True) * n; sp = (np.clip(r @ unit(np.array([.8, .45, -.4])), 0, 1) > .93) * .25
        im = np.full((w * h, 3), .93); im[ir] = np.clip(c * lt[:, None] + sp[:, None], 0, 1); tiles.append((im.reshape(h, w, 3)[..., ::-1] * 255).astype(np.uint8))
    cv2.imwrite('p1.png', np.vstack([np.hstack(tiles[:3]), np.hstack(tiles[3:])]))

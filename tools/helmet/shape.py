"""Shape of the classic 3/4 open-face helmet, in viewer axes: +y up, +z front, x across.
The shell is a smooth radial surface R(direction): a low-degree polynomial in (dy, dz) on the unit
sphere, fitted to a hand-drawn profile, so it has no kinks and glossy reflections run cleanly."""
import os
import numpy as np
KIND = os.environ.get("HELMET", "classic")          # classic (3/4 open face) or half (half shell)
L = 6
FULL = 2.12
JK = [(j, k) for j in range(L + 1) for k in range(L + 1 - j)]
def basis(d): return np.stack([d[..., 1] ** j * d[..., 2] ** k for j, k in JK], -1)

# side profile (x = 0): z, y
SIDE = [(.05, 1.0), (.25, .982), (.45, .915), (.63, .80), (.80, .635), (.895, .49),
        (-.15, .975), (-.35, .895), (-.55, .765), (-.74, .575), (-.88, .335), (-.955, .07), (-.958, -.17), (-.925, -.40), (-.853, -.62), (-.755, -.80)]
# back profile (z = 0): x, y
BACK = [(.25, .955), (.45, .865), (.62, .725), (.745, .545), (.82, .325), (.85, .08), (.852, -.12), (.832, -.34), (.79, -.56), (.725, -.76), (.675, -.88)]
# the edge of the shell: brow centre, round the cheek, along the hem to the nape: x, y, z
EDGE = [(0, .497, .892), (.20, .468, .868), (.38, .392, .806), (.54, .283, .715), (.655, .155, .627), (.700, .03, .592), (.708, -.09, .597), (.700, -.22, .632),
        (.684, -.37, .682), (.664, -.52, .728), (.650, -.65, .742), (.645, -.765, .708), (.658, -.855, .625), (.686, -.895, .49), (.700, -.905, .28), (.700, -.897, .02),
        (.672, -.897, -.24), (.585, -.892, -.45), (.41, -.884, -.605), (.20, -.880, -.680), (0, -.878, -.700)]
STEER = [(0, -.05, 1.06), (0, -.45, 1.16)]                 # inside the opening: only steers the fit
if KIND == 'half':
    SIDE = [(0, .93), (.20, .912), (.40, .852), (.60, .742), (.78, .578), (.92, .355), (1.0, .12), (1.022, -.08),
            (-.20, .914), (-.40, .86), (-.60, .758), (-.79, .60), (-.94, .37), (-1.025, .12), (-1.045, -.09)]
    BACK = [(.20, .905), (.38, .83), (.55, .71), (.69, .545), (.79, .34), (.845, .12), (.86, -.12)]
    EDGE = [(0, -.055, 1.02), (.28, -.062, .965), (.52, -.080, .79), (.70, -.105, .55), (.81, -.125, .28), (.86, -.135, 0), (.83, -.135, -.30), (.73, -.122, -.58), (.54, -.105, -.83), (.28, -.092, -.99), (0, -.088, -1.045)]
    STEER = [(0, -.45, .97), (0, -.45, -1.0), (.80, -.5, 0)]
THREF_ = .56 if KIND == 'half' else .80
LAM = .0035
def fit():
    P, w = [], []
    for z, y in SIDE: P.append((0, y, z)); w.append(1)
    for x, y in BACK: P.append((x, y, 0)); w.append(1)
    for p in EDGE: P.append(p); w.append(.3)
    # between the drawn profiles: horizontal sections are near-elliptical, a touch fuller than an ellipse
    bk = np.array(sorted([(y, x) for x, y in BACK])); fr = np.array(sorted([(y, z) for z, y in SIDE if z > 0])); re = np.array(sorted([(y, -z) for z, y in SIDE if z < .06]))
    for y in ((-.08, .1, .25, .4, .55, .7, .82) if KIND == 'half' else (-.72, -.5, -.25, 0, .25, .5, .7, .86)):
        a = np.interp(y, bk[:, 0], bk[:, 1]); q = 2 / FULL
        for t in np.radians((22, 45, 68)):
            P.append((a * np.cos(t) ** q, y, -np.interp(y, re[:, 0], re[:, 1]) * np.sin(t) ** q)); w.append(.5)
            if y >= .5 or KIND == 'half': P.append((a * np.cos(t) ** q, y, np.interp(y, fr[:, 0], fr[:, 1]) * np.sin(t) ** q)); w.append(.5)
    P += STEER; w += [.15] * len(STEER)
    P, w = np.array(P, float), np.array(w, float)
    r = np.linalg.norm(P, axis=1); d = P / r[:, None]
    # smoothness: penalise the spherical Laplacian of the (non-constant) part
    n = 1500; i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = np.pi * (1 + 5 ** .5) * i
    S = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1); h = .05
    def tang(v):
        a = np.cross(v, np.where(np.abs(v[:, :1]) < .7, [[1, 0, 0]], [[0, 1, 0]])); a /= np.linalg.norm(a, axis=1)[:, None]; return a, np.cross(v, a)
    a, b = tang(S); B0 = basis(S); Lap = -4 * B0
    for t in (a, -a, b, -b): q = S * np.cos(h) + t * np.sin(h); Lap = Lap + basis(q)
    Lap /= h * h
    lam = LAM
    A = np.concatenate([basis(d) * w[:, None], (Lap - Lap.mean(0)) * lam]); y = np.concatenate([r * w, np.zeros(n)])
    c, *_ = np.linalg.lstsq(A, y, rcond=None)
    print('fit error max %.4f rms %.4f' % (np.abs(basis(d) @ c - r)[:-len(STEER)].max(), np.sqrt(np.mean((basis(d) @ c - r)[:-len(STEER)] ** 2))))
    return c
C = fit()
def R(d): return basis(d) @ C
def surf(d): d = np.asarray(d, float); d = d / np.linalg.norm(d, axis=-1, keepdims=True); return d * R(d)[..., None]
def normal(p, e=1e-4):
    """outward normal at points p: gradient of |p| / R(p/|p|)"""
    f = lambda q: np.linalg.norm(q, axis=-1) / R(q / np.linalg.norm(q, axis=-1, keepdims=True))
    g = np.stack([f(p + e * np.eye(3)[i]) - f(p - e * np.eye(3)[i]) for i in range(3)], -1)
    return g / np.linalg.norm(g, axis=-1, keepdims=True)
def edge_curve(n=480, bend=0.0):
    """closed edge loop (n points, starts at the brow centre, goes round +x), evenly spaced on the shell"""
    from scipy.interpolate import CubicSpline
    h = np.array(EDGE, float); full = np.concatenate([h, (h * [-1, 1, 1])[-2:0:-1], h[:1]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(full, axis=0), axis=1))])
    cs = CubicSpline(s, full, bc_type='periodic'); q = surf(cs(np.linspace(0, s[-1], 6000)))
    s2 = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); t = np.linspace(0, s2[-1], n, endpoint=False)
    p = surf(np.stack([np.interp(t, s2, q[:, i]) for i in range(3)], 1))
    return p, s2[-1]

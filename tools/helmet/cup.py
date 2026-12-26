"""The 30 oz steel tumbler the shop paints: a stepped body, coated between a brushed steel band at the
rim and another at the foot. Writes cup-v5.glb (steel), cup-v5-floor.jpg and its entry in helmet-shape.js. Sizes are in viewer units, 1 unit = about 97 mm; the cup is centred on the origin."""
import os; os.environ['HELMET'] = 'classic'; os.environ.setdefault('NE', '208')
import sys, json, numpy as np, cv2
import env
from parts import unit, tri
from common import *
OUT = sys.argv[1] if len(sys.argv) > 1 and __name__ == '__main__' else '.'
HGT, MID = 2.10, 1.05; FLOOR = -MID; env.FLOOR = FLOOR
az = lambda deg, y: [np.sin(np.radians(deg)), y, np.cos(np.radians(deg))]
env.LIGHTS = [  # an upright piece mirrors what stands beside it, so its lights are tall panels
    dict(d=az(118, .13), w=34, h=82, roll=0, L=6.4, c=[1.0, .98, .95], round=0, low=1),     # tall softbox, right and behind
    dict(d=az(-58, .13), w=14, h=82, roll=0, L=8.4, c=[.95, .975, 1.0], round=0, low=1),    # narrow strip, left and in front
    dict(d=az(-152, .13), w=24, h=80, roll=0, L=5.0, c=[1.0, 1.0, 1.0], round=0, low=1),    # strip behind
    dict(d=[.55, 1.0, -.35], w=44, h=22, roll=0, L=3.0, c=[1.0, 1.0, 1.0], round=0),        # overhead
    dict(d=az(20, .62), w=40, h=30, roll=0, L=7.6, c=[1.0, .98, .95], round=1)]             # soft front light, high
Q5 = lambda a, b, x: (lambda t: t * t * t * (t * (6 * t - 15) + 10))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
def wall(y):
    """radius of the steel at height y (0 = table): lower taper, waist step, upper taper"""
    y = np.asarray(y, float); lo = .378 + (.418 - .378) * y / .74; up = .474 + (.525 - .474) * (y - .88) / (HGT - .88); return lo + (up - lo) * Q5(.66, .93, y)
COAT, Y0, Y1 = .0062, .152, 1.958                                    # coating thickness, and where it starts and stops

def smooth_profile(p):
    p = np.array(p, float); d = np.gradient(p, axis=0); return p, unit(np.stack([d[:, 1], -d[:, 0]], 1))
def rev(p, seg=112, flip=1):
    """revolve an (r, y) profile listed so that its outside is on the left hand going up"""
    p, nr = smooth_profile(p); nr = nr * flip; t = np.arange(seg + 1) / seg * 2 * np.pi; n = len(p)
    V = np.stack([np.outer(np.sin(t), p[:, 0]), np.tile(p[:, 1] - MID, (seg + 1, 1)), np.outer(np.cos(t), p[:, 0])], -1).reshape(-1, 3)
    N = np.stack([np.outer(np.sin(t), nr[:, 0]), np.tile(nr[:, 1], (seg + 1, 1)), np.outer(np.cos(t), nr[:, 0])], -1).reshape(-1, 3)
    F = np.array([(i * n + k, (i + 1) * n + k, (i + 1) * n + k + 1, i * n + k + 1) for i in range(seg) for k in range(n - 1)])
    if np.sum(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * N[F[:, 0]]) < 0: F = F[:, ::-1]
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); uv = np.stack([np.repeat(t / (2 * np.pi), n), np.tile(s, seg + 1)], 1); return V, F, N, uv
def arc(cx, cy, r, a0, a1, n): t = np.radians(np.linspace(a0, a1, n)); return [(cx + r * np.cos(x), cy + r * np.sin(x)) for x in t]

def foot():
    r = float(wall(.02)); p = [(.300, .006), (.340, .002)] + arc(r - .016, .018, .016, -90, 0, 7) + [(float(wall(y)), y) for y in np.linspace(.030, Y0 + .012, 7)]; return rev(p)
def rim():
    ro = float(wall(HGT - .013)); w = .0125; c = ro - w
    p = [(float(wall(y)), y) for y in np.linspace(Y1 - .012, HGT - .018, 7)] + arc(c, HGT - w, w, 0, 180, 13)
    ri = c - w; low = .385; ys = np.linspace(HGT - .03, .20, 16); p += [(low + (ri - low) * (y - .20) / (HGT - .03 - .20), y) for y in ys]
    p += arc(low - .055, .195, .055, 0, -90, 7)[1:] + [(r, .140) for r in (.27, .20, .12, .05, .001)]; return rev(p)
def coat_profile():
    lo = [(float(wall(Y0)) + COAT * np.sin(a), Y0 + COAT * (1 - np.cos(a))) for a in np.radians(np.linspace(0, 90, 6))]
    hi = [(float(wall(Y1)) + COAT * np.sin(a), Y1 - COAT * (1 - np.cos(a))) for a in np.radians(np.linspace(90, 0, 6))]
    ys = np.unique(np.concatenate([np.linspace(Y0 + COAT, Y1 - COAT, 30), np.linspace(.64, .95, 26)]))[1:-1]
    return np.array(lo + [(float(wall(y)) + COAT, y) for y in ys] + hi)
def coat(seg=160): return rev(coat_profile(), seg)

if __name__ == '__main__':
    P = dict(Foot=foot(), Rim=rim()); body = coat()
    rt = tracer([body, P['Foot'], P['Rim']]); shade, fs = table(rt, FLOOR)
    cv2.imwrite(f'{OUT}/cup-v5-floor.jpg', (cv2.resize(shade, (384, 384), interpolation=cv2.INTER_CUBIC) * 255).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
    col = {k: ratio(rt, v, n, fs) for k, (v, f, n, u) in P.items()}
    col['Rim'] = np.maximum(col['Rim'], .06) ** .72                   # polished steel passes light round inside the cup
    pr = coat_profile()
    UV = write_glb(f'{OUT}/cup-v5.glb', P, col)
    p, nr = smooth_profile(pr); pf = [round(float(x), 5) for x in np.ravel(np.concatenate([p - [0, MID], nr], 1))]
    json.dump(dict(files='cup-v5', profile=pf, y0=Y0 - MID, y1=Y1 - MID, uv={k: round(v, 4) for k, v in UV.items()}, **dict(env.dump(), floor=FLOOR)), open(f'{OUT}/shape-cup.json', 'w'), separators=(',', ':'))
    kinds = {k: json.load(open(f'{OUT}/shape-{k}.json')) for k in ('classic', 'half', 'cup') if os.path.exists(f'{OUT}/shape-{k}.json')}
    open(f'{OUT}/helmet-shape.js', 'w').write('/* Generated by tools/helmet: shell surface, edge line and studio lights of each helmet, and the tumbler profile */\n(window.AOC = window.AOC || {}).HELMETS = ' + json.dumps(kinds, separators=(',', ':')) + ';\n')
    print({k: (len(v[0]), len(tri(v[1])), round(float(col[k].mean()), 3)) for k, v in P.items()}); print({f: os.path.getsize(f'{OUT}/{f}') for f in ('cup-v5.glb', 'cup-v5-floor.jpg', 'helmet-shape.js')})

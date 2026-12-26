"""The studio lighting, shared by the baking script and the web viewer (written out as JSON).
Every light is a soft-edged panel seen from the middle of the set."""
import numpy as np, json
from parts import FLOOR, S, unit
LIGHTS = [  # direction from the helmet, width deg, height deg, roll deg, radiance, colour, round
    dict(d=[.86, .44, -.26], w=52, h=44, roll=4, L=8.5, c=[1.0, .975, .94], round=0),      # big softbox on the right, a little behind
    dict(d=[-.84, .34, -.42], w=20, h=62, roll=-6, L=7.0, c=[.94, .97, 1.0], round=0),     # tall strip on the left, behind
    dict(d=[-.34, .52, .80], w=33, h=33, roll=0, L=8.5, c=[1.0, .98, .95], round=1),       # round front light
    dict(d=[.12, 1.0, .10], w=64, h=24, roll=0, L=3.4, c=[1.0, 1.0, 1.0], round=0),        # overhead
    dict(d=[.42, .10, .90], w=16, h=46, roll=0, L=1.0, c=[1.0, .98, .95], round=0),        # weak fill from the camera side
]
AMB = dict(top=.085, horizon=.055)
FLOORL = dict(near=.75, far=.04, r=2.7)
def frame(l):
    d = unit(np.array(l['d'], float)); up = np.array([0, 1.0, 0]) if abs(d[1]) < .95 else np.array([0, 0, -1.0])
    x = unit(np.cross(up, d)); y = np.cross(d, x); a = np.radians(l['roll']); return d, x * np.cos(a) + y * np.sin(a), y * np.cos(a) - x * np.sin(a)
def panel(l, u, v):
    r = np.sqrt(u * u + v * v); e = 1 - S(.80, 1, r) if l['round'] else (1 - S(.86, 1, np.abs(u))) * (1 - S(.86, 1, np.abs(v)))
    return e * (.70 + .30 * np.exp(-1.3 * r * r))
def radiance(d, floor=None):
    """light arriving from direction d (n,3), seen from the middle of the set"""
    o = np.zeros(d.shape); a = AMB['horizon'] + (AMB['top'] - AMB['horizon']) * np.clip(d[:, 1], 0, 1); o += a[:, None]
    dn = d[:, 1] < -.004
    if dn.any(): p = d[dn] * (FLOOR / d[dn][:, 1:2]); o[dn] = floor_light(p[:, 0], p[:, 2], floor)[:, None]
    for l in LIGHTS:
        c, x, y = frame(l); k = d @ c; ok = (k > .05) & (~dn | bool(l.get('low')))          # low: a panel standing on the table line
        u = (d @ x) / np.maximum(k, .05) / np.tan(np.radians(l['w'] / 2)); v = (d @ y) / np.maximum(k, .05) / np.tan(np.radians(l['h'] / 2))
        o += np.where(ok & (np.abs(u) < 1) & (np.abs(v) < 1), l['L'] * panel(l, u, v), 0)[:, None] * np.array(l['c'])
    return o
def floor_light(x, z, shade=None):
    r2 = x * x + z * z; f = FLOORL['far'] * np.exp(-r2 / 90) + (FLOORL['near'] - FLOORL['far']) * np.exp(-r2 / FLOORL['r'] ** 2)
    return f if shade is None else f * shade(x, z)
def dump(): return dict(lights=[dict(l, d=list(map(float, unit(np.array(l['d'], float))))) for l in LIGHTS], amb=AMB, floorL=FLOORL, floor=FLOOR)

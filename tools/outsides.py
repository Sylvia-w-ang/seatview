"""The library the arena outsides are built with (tools/arenas_outside.py says what each one looks like).
Walls, windows, roofs, fins, canopies and signs on a real footprint; then soft shadows for every corner, packed small for the site.
  pip install numpy scipy trimesh shapely embreex"""
import gzip, json, math, struct
import numpy as np, trimesh
from scipy.spatial import Delaunay
from shapely.geometry import Polygon, LineString, Point, MultiPoint
from shapely.ops import triangulate
from shapely.prepared import prep

BRICK, CAST, STONE, PANEL, RIB, RUST, ROOF, ASPHALT, GRASS = range(9)   # what a face is made of; public/real.js draws it
rad = math.radians
def rgb(c):
    if not isinstance(c, str): return np.array(c, float)
    v = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
call = lambda y: y if callable(y) else (lambda x, z, y=y: y)
def poly(p): return p if hasattr(p, 'exterior') or hasattr(p, 'geoms') else Polygon(p)
def points(p):
    """Corners of an outline, always in the same direction (outside on the left hand side of the walk)."""
    if hasattr(p, 'geoms'): p = max(p.geoms, key=lambda g: g.area)
    q = [tuple(c[:2]) for c in (p.exterior.coords[:-1] if hasattr(p, 'exterior') else p)]
    q = [a for a, b in zip(q, q[1:] + q[:1]) if math.dist(a, b) > .05]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) < 0: q = q[::-1]
    return q
def grow(p, d, round_=False):
    q = poly(p).buffer(d, join_style=1 if round_ else 2, mitre_limit=3)
    return points(max(q.geoms, key=lambda g: g.area) if hasattr(q, 'geoms') else q)
def soften(p, times=2, flat=None):
    """Round the corners of an outline drawn with few points. flat: edges longer than this keep their straight middle."""
    p = points(p)
    for _ in range(times):
        out = []
        for a, b in zip(p, p[1:] + p[:1]):
            L = math.dist(a, b); k = .25 if not flat or L < flat else flat * .2 / L
            out += [(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k), (b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k)]
        p = out
    return p
def oval(cx, cz, a, b, n=2, turn=0, count=128):
    c, s = math.cos(rad(turn)), math.sin(rad(turn)); out = []
    for i in range(count):
        t = i / count * 2 * math.pi; C, S = math.cos(t), math.sin(t); x, z = a * math.copysign(abs(C) ** (2 / n), C), b * math.copysign(abs(S) ** (2 / n), S)
        out.append((cx + x * c - z * s, cz + x * s + z * c))
    return out
def rect(cx, cz, w, d, turn=0):
    c, s = math.cos(rad(turn)), math.sin(rad(turn)); return [(cx + x * c - z * s, cz + x * s + z * c) for x, z in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]
def dense(path, step, closed=True):
    out = []; path = list(path)
    for a, b in zip(path, path[1:] + path[:1] if closed else path[1:]):
        n = max(1, round(math.dist(a, b) / step)); out += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    return out if closed else out + [path[-1]]
def part(p, a0, a1, step=1.5, at=None):
    """The stretch of an outline seen between two directions, in degrees: 0 is +x, 90 is +z (towards you on the plan), going round that way."""
    q = dense(points(p), step); c = at or poly(p).centroid.coords[0]; span = (a1 - a0) % 360 or 360
    ang = [(math.degrees(math.atan2(z - c[1], x - c[0])) - a0) % 360 for x, z in q]; keep = [a <= span for a in ang]
    if all(keep): return q
    i = next(i for i in range(len(q)) if keep[i] and not keep[i - 1]); out = []
    while keep[i % len(q)]: out.append(q[i % len(q)]); i += 1
    return thin(out)
def thin(path):
    if len(path) < 3: return path
    out = [path[0]]
    for a, b, c in zip(path, path[1:], path[2:]):
        if abs((b[0] - out[-1][0]) * (c[1] - b[1]) - (b[1] - out[-1][1]) * (c[0] - b[0])) > 1e-3 * math.dist(b, c): out.append(b)
    return out + [path[-1]]
def facing(p, deg):
    """Middle and direction of the wall that faces a way: (x, z, degrees, length)."""
    p = points(p); d = (math.cos(rad(deg)), math.sin(rad(deg))); best = None
    for a, b in zip(p, p[1:] + p[:1]):
        L = math.dist(a, b)
        if L < 1: continue
        n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); s = (n[0] * d[0] + n[1] * d[1]) * 100 + min(L, 40) * .5
        if best is None or s > best[0]: best = (s, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, math.degrees(math.atan2(n[1], n[0])), L)
    return best[1:]

class Arena:
    def __init__(self, key, bowl, rim): self.rim = Polygon(rim).buffer(0); self.key, self.bowl, self.tri, self.signs, self.hall, self.info = key, bowl, {}, [], None, {}
    def put(self, kind, tris, color, made=PANEL):
        t = np.asarray(tris, float).reshape(-1, 3, 3); c = np.zeros((len(t), 4)); c[:, :3] = rgb(color); c[:, 3] = made; self.tri.setdefault(kind, []).append((t, c))
    def quad(self, a, b, c, d, color, made=PANEL, kind='solid'): self.put(kind, [a, b, c, a, c, d], color, made)
    def strip(self, path, y0, y1, color, made=PANEL, closed=True, off=0, off1=None, kind='solid', step=5, rows=5):
        """A wall along a path. y0, y1: heights, or functions of (x, z). off, off1: how far out it stands at the bottom and the top."""
        path = points(path) if closed else list(path); y0, y1 = call(y0), call(y1); off1 = off if off1 is None else off1
        lo = shift(path, off, closed); hi = shift(path, off1, closed); n = len(path); T = []
        for i in range(n if closed else n - 1):
            j = (i + 1) % n; k = max(1, math.ceil(math.dist(path[i], path[j]) / step))
            for m in range(k):
                P = []
                for t in (m / k, (m + 1) / k):
                    a, b = lerp(lo[i], lo[j], t), lerp(hi[i], hi[j], t); P.append(((a[0], y0(*a), a[1]), (b[0], y1(*b), b[1])))
                (A, D), (B, C) = P; h = max(D[1] - A[1], C[1] - B[1])
                if h < .02: continue
                r = max(1, round(h / rows)) if kind == 'solid' else 1
                for q in range(r):
                    a, b, c, d = lerp(A, D, q / r), lerp(B, C, q / r), lerp(B, C, (q + 1) / r), lerp(A, D, (q + 1) / r); T += [a, c, b, a, d, c]
        if T: self.put(kind, T, color, made)
    def bar(self, p, q, w, d, color, made=PANEL, kind='solid', up=(0, 1, 0)):
        """A straight beam from p to q, w wide and d deep."""
        p, q = np.array(p, float), np.array(q, float); a = q - p; L = np.linalg.norm(a)
        if L < .01: return
        a /= L; u = np.cross(a, up); u = np.cross(a, (1, 0, 0)) if np.linalg.norm(u) < .01 else u; u /= np.linalg.norm(u); v = np.cross(a, u); u, v = u * w / 2, v * d / 2
        A, B = [p + s * u + t * v for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [q + s * u + t * v for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; T = []
        for i in range(4): j = (i + 1) % 4; T += [A[i], B[i], B[j], A[i], B[j], A[j]]
        self.put(kind, T + [A[0], A[1], A[2], A[0], A[2], A[3], B[0], B[2], B[1], B[0], B[3], B[2]], color, made)
    def flat(self, p, y, color, made=ROOF, holes=(), kind='solid', step=9):
        q = poly(p)
        for h in holes: q = q.difference(poly(h))
        self.roof(q, y, color, made, kind=kind, step=step)
    def roof(self, p, h, color, made=ROOF, kind='roof', step=5):
        """A roof over an outline, at the height a function gives."""
        h = call(h); q = poly(p).buffer(0)
        y = max(h(*q.representative_point().coords[0]), h(*self.rim.representative_point().coords[0]) if q.contains(self.rim.representative_point()) else -99) if not q.is_empty else 99
        if not kind.endswith('+') and y < self.bowl + 4 and q.intersects(self.rim):   # what covers the seats lifts off with the lid
            if y > self.bowl - 12: self.roof(q.intersection(self.rim.buffer(.3)), h, color, made, kind + '+', step)
            q = q.difference(self.rim.buffer(.3))
        for g in getattr(q, 'geoms', [q]):
            if g.area < .5: continue
            pts = [c for r in [g.exterior, *g.interiors] for c in dense([tuple(v[:2]) for v in r.coords[:-1]], step)]; x0, z0, x1, z1 = g.bounds; inner = prep(g.buffer(-step * .4))
            pts += [(x, z) for i, x in enumerate(np.arange(x0 + step / 2, x1, step)) for z in np.arange(z0 + step / 2 * (i % 2 + .5), z1, step) if inner.contains(Point(x, z))]
            pts = np.array(pts) + np.random.default_rng(3).random((len(pts), 2)) * 1e-5; whole = prep(g.buffer(.02)); T = []
            for t in Delaunay(pts).simplices:
                a, b, c = pts[t]
                if abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-3 or not whole.contains(Point(*(a + b + c) / 3)): continue
                if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0: b, c = c, b
                T += [(v[0], h(*v), v[1]) for v in (a, b, c)]
            if T: self.put(kind, T, color, made)
    def block(self, p, y0, y1, color, made=PANEL, top=None, parapet=.9, deck='#a9a7a2'):
        """A plain volume with a flat roof behind a parapet."""
        self.strip(p, y0, y1, color, made); self.flat(p, (call(y1)(*points(p)[0]) if callable(y1) else y1) - parapet, top or deck, ROOF)
        if parapet: self.strip(grow(p, -.4), (y1 if not callable(y1) else y1(*points(p)[0])) - parapet, y1, color, made); self.ring(p, y1, .45, color, made)
    def ring(self, p, y, w, color, made=PANEL):
        q = poly(points(p)); r = q.difference(q.buffer(-w, join_style=2)); self.roof(r, y, color, made, kind='solid', step=8) if not r.is_empty else None
    def lip(self, p, h, out, thick, color, made=PANEL, under=None, inner=None):
        """The edge of a roof that stands out over the walls: a fascia all round, and its underside."""
        h = call(h); o = grow(p, out); self.strip(o, lambda x, z: h(x, z) - thick, lambda x, z: h(x, z) + .02, color, made); r = poly(o).difference(poly(grow(p, inner if inner is not None else -.6))); self.roof(r, lambda x, z: h(x, z) - thick, under or color, made, kind='solid', step=4)
    def glass(self, path, y0, y1, tint='#6f8894', frame='#c9ced2', bay=3, floor=3.8, closed=False, off=0, off1=None, bars=.14, kind='glass', rails=True):
        """A wall of windows with its frame."""
        path = points(path) if closed else list(path); y0, y1 = call(y0), call(y1); off1 = off if off1 is None else off1; self.strip(path, y0, y1, tint, 0, closed, off, off1, kind=kind, step=12)
        if not frame: return
        lo, hi = shift(path, off + .1, closed), shift(path, off1 + .1, closed); n = len(path); run = 0
        for i in range(n if closed else n - 1):
            j = (i + 1) % n; L = math.dist(path[i], path[j]); s = (-run) % bay if bay else L + 1
            while bay and s < L:
                a, b = lerp(lo[i], lo[j], s / L), lerp(hi[i], hi[j], s / L); self.bar((a[0], y0(*a), a[1]), (b[0], y1(*b), b[1]), bars, bars * 2.2, frame, up=(b[0] - a[0] + (path[j][1] - path[i][1]), 0, b[1] - a[1] - (path[j][0] - path[i][0]))); s += bay
            run += L
            if not rails: continue
            A, B = y0(*lo[i]), y1(*hi[i]); C, D = y0(*lo[j]), y1(*hi[j]); k = max(1, round(max(B - A, D - C) / floor)); cols = max(1, math.ceil(L / 14))
            for r in range(k + 1):
                t = r / k; p, q = (*lerp(lo[i], hi[i], t),), (*lerp(lo[j], hi[j], t),)
                self.bar((p[0], A + (B - A) * t, p[1]), (q[0], C + (D - C) * t, q[1]), bars * (2.4 if r in (0, k) else 1.2), bars * 2, frame)
    def fins(self, path, y0, y1, every, w, d, color, made=PANEL, closed=False, off=0, off1=None, lean=0):
        """Upright ribs along a wall."""
        path = points(path) if closed else list(path); y0, y1 = call(y0), call(y1); off1 = off if off1 is None else off1; line = dense(path, .5, closed); run = 0; a = line[0]; nx = every / 2
        for b in line[1:] + ([line[0]] if closed else []):
            L = math.dist(a, b)
            while run + L >= nx and L > 0:
                t = (nx - run) / L; p = lerp(a, b, t); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (u[1], -u[0]); lo = (p[0] + n[0] * (off + d / 2), p[1] + n[1] * (off + d / 2)); hi = (p[0] + n[0] * (off1 + d / 2) + u[0] * lean, p[1] + n[1] * (off1 + d / 2) + u[1] * lean)
                self.bar((lo[0], y0(*p), lo[1]), (hi[0], y1(*p), hi[1]), w, d, color, made, up=(n[0], 0, n[1])); nx += every
            run += L; a = b
    def courses(self, path, ys, h, d, color, made=PANEL, closed=True, off=0):
        """Bands that run along a wall and stand out from it."""
        for y in ys:
            f = call(y); self.strip(path, f, lambda x, z: f(x, z) + h, color, made, closed, off + d)
            for up in (0, h):
                a, b = shift(path if not closed else points(path), off, closed), shift(path if not closed else points(path), off + d, closed); n = len(a); T = []
                for i in range(n if closed else n - 1): j = (i + 1) % n; A, B, C, D = [(v[0], f(*v) + up, v[1]) for v in (a[i], a[j], b[j], b[i])]; T += [A, B, C, A, C, D] if up else [A, C, B, A, D, C]
                self.put('solid', T, color, made)
    def windows(self, path, y0, y1, w, h, gap, rise, tint='#39464f', closed=False, off=.06, frame='#8d9296'):
        """Rows of single windows in a solid wall."""
        path = points(path) if closed else list(path); n = len(path); T, sills = [], []
        for i in range(n if closed else n - 1):
            a, b = path[i], path[(i + 1) % n]; L = math.dist(a, b); k = int((L - gap * .6) // (w + gap))
            if k < 1: continue
            u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); N = (u[1], -u[0]); s0 = (L - k * (w + gap) + gap) / 2
            for j in range(k):
                p, q = [(a[0] + u[0] * s + N[0] * off, a[1] + u[1] * s + N[1] * off) for s in (s0 + j * (w + gap), s0 + j * (w + gap) + w)]; y = y0
                while y + h <= y1 + .01:
                    T += [(p[0], y, p[1]), (q[0], y + h, q[1]), (q[0], y, q[1]), (p[0], y, p[1]), (p[0], y + h, p[1]), (q[0], y + h, q[1])]
                    if frame: self.bar((p[0], y - .1, p[1]), (q[0], y - .1, q[1]), .3, .2, frame); self.bar((p[0], y + h + .1, p[1]), (q[0], y + h + .1, q[1]), .3, .2, frame)
                    y += rise
        if T: self.put('glass', T, tint)
    def doors(self, x, z, deg, w, h=3.2, depth=5, top=None, color='#d8dadb', post=None, y=4.6, thick=.6):
        """An entrance: lit doors under a canopy, facing `deg`."""
        c, s = math.cos(rad(deg)), math.sin(rad(deg)); at = lambda u, o: (x + c * o - s * u, z + s * o + c * u); a, b = at(w / 2, .35), at(-w / 2, .35); path = [b, a] if True else [a, b]
        if (path[1][1] - path[0][1]) * c - (path[1][0] - path[0][0]) * s < 0: path = path[::-1]
        self.glass(path, 0, h, '#ffd9a0', '#3a3d42', 2, h, kind='light'); self.strip(path, h, y, '#4a4e53', PANEL, False, .02)
        if depth:
            q = [at(w / 2 + 1, .1), at(-w / 2 - 1, .1), at(-w / 2 - 1, depth), at(w / 2 + 1, depth)]; self.strip(q, y, y + thick, color); self.flat(q, y + thick, top or color, PANEL); self.flat(q, y, color, PANEL)
            if post:
                for u in np.linspace(-w / 2, w / 2, max(2, round(w / 9) + 1)): p = at(u, depth - .7); self.tube((p[0], 0, p[1]), (p[0], y, p[1]), .22, post)
    def tube(self, p, q, r, color, made=PANEL, n=10, r1=None, kind='solid'):
        p, q = np.array(p, float), np.array(q, float); a = q - p; L = np.linalg.norm(a); a /= max(L, 1e-6); u = np.cross(a, (0, 1, 0)) if abs(a[1]) < .95 else np.array((1., 0, 0)); u -= a * (u @ a); u /= np.linalg.norm(u); v = np.cross(a, u); T = []; r1 = r if r1 is None else r1
        C = [(math.cos(i / n * 2 * math.pi), math.sin(i / n * 2 * math.pi)) for i in range(n)]; A, B = [p + (u * c + v * s) * r for c, s in C], [q + (u * c + v * s) * r1 for c, s in C]
        for i in range(n): j = (i + 1) % n; T += [A[i], B[j], B[i], A[i], A[j], B[j], q, B[i], B[j]]
        self.put(kind, T, color, made)
    def units(self, spots, y, color='#b4b8bd'):
        """Machines on a roof: (x, z, wide, deep, high)."""
        y = call(y)
        for x, z, w, d, h in spots: q = rect(x, z, w, d); self.strip(q, y(x, z) - .5, y(x, z) + h, color); self.flat(q, y(x, z) + h, '#8f9498', PANEL)
    def sign(self, x, y, z, deg, w, h, color='#ffffff', text=None, r=0, out=.3, kind='sign'):
        """Letters on a wall, facing `deg`. r: how much the wall curves (its radius). text: something other than the arena's name."""
        self.signs.append({k: v for k, v in dict(kind=kind, x=round(x + math.cos(rad(deg)) * out, 2), y=y, z=round(z + math.sin(rad(deg)) * out, 2), deg=round(deg, 1), w=w, h=h, color=color, text=text, r=r).items() if v})
    def screen(self, x, y, z, deg, w, h, r=0, out=.5):
        c, s = math.cos(rad(deg)), math.sin(rad(deg)); a, b = [(x + c * (out - .3) - s * u, z + s * (out - .3) + c * u) for u in (w / 2 + .5, -w / 2 - .5)]
        if not r: self.bar((a[0], y, a[1]), (b[0], y, b[1]), h + 1, .5, '#15171b', up=(c, 0, s))
        self.sign(x, y, z, deg, w, h, r=r, out=out, kind='screen')
    def title(self, x, z, y, w, h, deg=90, color='#ffffff', text=None): self.signs.append({k: v for k, v in dict(kind='title', x=x, y=y, z=z, deg=deg, w=w, h=h, color=color, text=text).items() if v is not None})

def lerp(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))
def shift(path, d, closed=True):
    """Every corner of a path moved outwards."""
    if not d: return list(path)
    n = len(path); out = []
    for i in range(n):
        a, b, c = path[i - 1] if closed or i else None, path[i], path[(i + 1) % n] if closed or i < n - 1 else None; N = []
        for p, q in ((a, b), (b, c)):
            if p is None or q is None or math.dist(p, q) < 1e-6: continue
            L = math.dist(p, q); N.append(((q[1] - p[1]) / L, -(q[0] - p[0]) / L))
        m = (sum(v[0] for v in N) / len(N), sum(v[1] for v in N) / len(N)); k = max(.35, m[0] ** 2 + m[1] ** 2); out.append((b[0] + m[0] / k * d, b[1] + m[1] / k * d))
    return out

def cut(t, c, y):
    """Divide triangles at a height: (below, above)."""
    lo, hi = t[:, :, 1].min(1), t[:, :, 1].max(1); down, up = hi <= y + 1e-6, lo >= y - 1e-6; mid = ~(down | up); below, above = [(t[down], c[down])], [(t[up & ~down], c[up & ~down])]; B, A = [], []
    for tri, col in zip(t[mid], c[mid]):
        for side, out in ((1, B), (-1, A)):
            q = []
            for i in range(3):
                p, n = tri[i], tri[(i + 1) % 3]; a, b = (y - p[1]) * side, (y - n[1]) * side
                if a >= 0: q.append(p)
                if a * b < 0: q.append(p + (n - p) * (a / (a - b)))
            for i in range(1, len(q) - 1): out.append((np.array([q[0], q[i], q[i + 1]]), col))
    for L, out in ((below, B), (above, A)):
        if out: L.append((np.array([o[0] for o in out]), np.array([o[1] for o in out])))
    return [(np.concatenate([x[0] for x in L]), np.concatenate([x[1] for x in L])) for L in (below, above)]

def pack(a, folder):
    """Write one arena. What is above the top row of seats goes into the lid, which lifts off."""
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    parts = {}; out = a.rim.difference(poly(a.hall)).area / a.rim.area; out > .012 and print(a.key, 'stands stick out by %.1f%%' % (out * 100)); a.hall = points(poly(a.hall).buffer(0).union(a.rim.buffer(1)).simplify(.05))
    for kind, items in a.tri.items():
        t, c = np.concatenate([i[0] for i in items]), np.concatenate([i[1] for i in items]); n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); L = np.linalg.norm(n, axis=1); t, c = t[L > 1e-5], c[L > 1e-5]
        for name, (p, q) in zip(('walls', 'lid'), cut(t, c, -999 if kind.endswith('+') else a.bowl)):
            if name == 'walls' and len(p):
                inner = prep(a.rim.buffer(-.25)); keep = np.array([not inner.contains(Point(x, z)) for x, z in p.mean(1)[:, [0, 2]]]); p, q = p[keep], q[keep]
            kind_ = kind.rstrip('+')
            if len(p): parts[name, kind_] = tuple(np.concatenate(v) for v in zip(parts[name, kind_], (p, q))) if (name, kind_) in parts else (p, q)
    everything = np.concatenate([p for p, _ in parts.values()] + [np.array([[[-400, 0, -400], [400, 0, 400], [400, 0, -400]], [[-400, 0, -400], [-400, 0, 400], [400, 0, 400]]], float)])
    hit = RayMeshIntersector(trimesh.Trimesh(everything.reshape(-1, 3), np.arange(len(everything) * 3).reshape(-1, 3), process=False)); rng = np.random.default_rng(1); RAYS, FAR = 40, 8.
    def light(t):   # how open to the sky each corner is. A thin wall is seen from its brighter side
        n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None]; mid = t.mean(1, keepdims=True); o = (t + (mid - t) * .15).reshape(-1, 3); N = np.repeat(n, 3, 0); best = np.zeros(len(o))
        for side in (1, -1):
            nrm = N * side; up = np.where(np.abs(nrm[:, 1:2]) > .9, [[1., 0, 0]], [[0, 1., 0]]); u = np.cross(nrm, up); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(nrm, u); total = np.zeros(len(o))
            for _ in range(RAYS):
                f, r = rng.random(len(o)) * 2 * np.pi, np.sqrt(rng.random(len(o))); d = u * (r * np.cos(f))[:, None] + w * (r * np.sin(f))[:, None] + nrm * np.sqrt(1 - r * r)[:, None]
                loc, ray, _ = hit.intersects_location(o + nrm * .03, d, multiple_hits=False); np.add.at(total, ray, np.clip(1 - np.linalg.norm(loc - o[ray], axis=1) / FAR, 0, 1))
            best = np.maximum(best, 1 - total / RAYS)
        return best
    STEP, head, body, tris = 160, [], b'', 0
    for (group, kind), (t, c) in sorted(parts.items()):
        p = t.reshape(-1, 3); col = np.repeat(c, 3, 0); v = light(t) if kind == 'solid' else np.ones(len(p)); tris += len(t)
        q = np.zeros((len(p), 4), '<i2'); q[:, :3] = np.round(p * STEP); q[:, 3] = col[:, 3]; assert np.abs(p * STEP).max() < 32767, a.key
        lin = col[:, :3] * (.25 + .75 * np.round(v * 24) / 24)[:, None]; srgb = np.where(lin <= .0031308, lin * 12.92, 1.055 * np.maximum(lin, 1e-9) ** (1 / 2.4) - .055); k = np.full((len(p), 4), 255, 'u1'); k[:, :3] = np.clip(np.round(srgb * 255), 0, 255)
        if kind != 'roof': n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n = np.repeat(np.round(n / np.linalg.norm(n, axis=1)[:, None] * 40), 3, 0)   # corners are shared only by faces of one plane
        else: n = np.zeros((len(p), 3))
        _, first, back = np.unique(np.hstack([q, k, n]), axis=0, return_index=True, return_inverse=True); f = back.reshape(-1, 3); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; Q, K = q[first], k[first]
        for i in range(0, len(f), 20000):   # a point's number has to fit in 16 bits
            used, g = np.unique(f[i:i + 20000], return_inverse=True); head.append({'group': group, 'kind': kind, 'points': len(used), 'corners': g.size}); body += Q[used].tobytes() + K[used].tobytes() + g.reshape(-1).astype('<u2').tobytes() + (b'\0\0' if g.size % 2 else b'')
    h = json.dumps({'step': STEP, 'parts': head, 'signs': a.signs, 'hall': [round(float(v), 1) for q in a.hall for v in q], **a.info}, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    out = gzip.compress(struct.pack('<I', len(h)) + h + body, 9, mtime=0); open(f'{folder}/{a.key}.bin', 'wb').write(out); print(a.key, tris, 'triangles', len(out) // 1024, 'KB', flush=True)

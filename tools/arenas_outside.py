"""What each arena looks like from outside. Metres: x along the court, z across it, y up from the court floor. `g` is street level:
most courts are dug in, so the street is well above the floor.
Footprints and most heights are OpenStreetMap's (© OpenStreetMap contributors, ODbL); materials and shapes follow photographs and the architects' descriptions.
  python tools/arenas_outside.py DATA public/models [KEY ...]      DATA holds outlines.json, town.json and rims.json"""
import json, math, sys
from outsides import *
D, OUT = sys.argv[1], sys.argv[2]
OSM, TOWN, RIM = (json.load(open(f'{D}/{n}.json')) for n in ('outlines', 'town', 'rims'))
WHITE, PALE, LIME, BUFF, DARK = '#e9ebec', '#c9ced1', '#d9cdb6', '#c8b08a', '#3b4046'
sin, cos = math.sin, math.cos

def new(k, g, front, hall=None, **info):
    a = Arena(k, RIM[k]['bowl'], RIM[k]['rim']); a.g = g; a.foot = points(poly(next(p['p'] for p in OSM[k]['parts'] if p['me'])).buffer(0).union(a.rim.buffer(1.2)).simplify(.15)); a.hall = points(hall or a.foot)
    a.info = dict(front=front, grade=g, town=TOWN[k], **info); a.parts = [p for p in OSM[k]['parts'] if not p['me']]
    return a
def bump(cx, cz, X, Z, h, rise, n=2): return lambda x, z: h + rise * max(0, 1 - (abs((x - cx) / X) ** n + abs((z - cz) / Z) ** n))   # a shallow dome
def vault(c, half, h, rise, along='x'): return (lambda x, z: h + rise * max(0, 1 - ((z - c) / half) ** 2)) if along == 'x' else (lambda x, z: h + rise * max(0, 1 - ((x - c) / half) ** 2))
def box2(p): x, z = zip(*points(p)); return min(x), min(z), max(x), max(z)
def spots(p, n, seed, w=(3, 9), d=(3, 6), h=(1.4, 3), edge=8):
    r, q, out = np.random.default_rng(seed), prep(poly(grow(p, -edge))), []; x0, z0, x1, z1 = box2(p)
    while len(out) < n:
        x, z = r.uniform(x0, x1), r.uniform(z0, z1)
        if q.contains(Point(x, z)) and all(math.dist((x, z), o[:2]) > 11 for o in out): out.append((x, z, r.uniform(*w), r.uniform(*d), r.uniform(*h)))
    return out
def put_sign(a, p, deg, y, w, h, color, off=.35, **o): x, z, t, L = facing(p, deg); a.sign(x, y, z, t, min(w, L * .92) if not o.get('r') else w, h, color, out=off, **o)

def LAC():   # an oval net of steel diamonds filled with white membrane, folded over the whole building; glass and open terraces under its rim
    g = 9; foot = soften(points(next(p['p'] for p in OSM['LAC']['parts'] if p['me'])), 2, 24); a = new('LAC', g, 232, foot, away=1.12); N = 92; base = LineString(foot + foot[:1])
    line = [base.interpolate(i / (2 * N), normalized=True).coords[0] for i in range(2 * N)]; cx, cz = -2, 0
    deg = lambda x, z: math.degrees(math.atan2(z - cz, x - cx)) % 360
    def rim(x, z): d = abs((deg(x, z) - 232 + 180) % 360 - 180); return g + 5.5 + 7 * math.exp(-(d / 26) ** 2) + 2.2 * math.exp(-((d - 180) / 40) ** 2)   # it lifts over the plaza
    S = [(1.0, 0), (1.024, .15), (1.04, .31), (1.044, .48), (1.03, .64), (.995, .78), (.94, .885), (.87, .95), (.79, .985), (.7, 1.0)]
    top = g + 33
    def at(i, r):   # r: which ring; rings run from the rim up and over
        x, z = line[i % (2 * N)]; k, h = S[r]; lo = rim(x, z); return np.array((cx + (x - cx) * k, lo + (top - lo) * h, cz + (z - cz) * k))
    rng = np.random.default_rng(5); steel = '#eef0f1'
    for r in range(len(S)):
        for i in range(r % 2, 2 * N, 2):
            L, R = at(i - 1, r), at(i + 1, r); up = at(i, r + 1) if r + 1 < len(S) else None; dn = at(i, r - 1) if r else None
            if up is not None: a.bar(L, up, .5, .7, steel); a.bar(R, up, .5, .7, steel)
            else: a.bar(L, R, .5, .7, steel)
            if not r: a.bar(L, R, .7, .8, steel)
            c = at(i, r); o = np.array((c[0] - cx, 0, c[2] - cz)); o /= np.linalg.norm(o); P = [q for q in (L, up, R, dn) if q is not None]; mid = sum(P) / len(P); P = [q + (mid - q) * .075 - o * .1 for q in P]
            open_ = rng.random(); kind = 'glass' if .0 < open_ < .16 and 0 < r < 7 else 'solid'; fold = mid + o * (1.0 if r < 6 else .12) + np.array((0, .1 + (.5 if r > 3 else -.35), 0)); tone = ['#f4f5f5', '#e6e9ea', '#dadfe2', '#eceeee'][int(rng.integers(4))]
            for p, q in zip(P, P[1:] + P[:1]): a.put(kind, [p, fold, q], tone if kind == 'solid' else '#9fb2bd', PANEL)
    inner = [tuple(at(i, len(S) - 1)[[0, 2]]) for i in range(2 * N)]; h = bump(cx, cz, 82, 47, top - .1, 2.4); a.roof(inner, h, '#eceeed', step=6)
    for z in np.arange(-31, 32, 3.1):   # solar panels round the name
        for x in np.arange(-58, 56, 9.6):
            if abs(z) < 11 and abs(x) < 36 or not poly(grow(inner, -9)).contains(Point(x, z)): continue
            a.bar((x - 4.5, h(x, z) + .55, z), (x + 4.5, h(x, z) + .55, z), 2.2, .12, '#1f2c44', up=(0, .97, -.25))
    a.title(cx, 0, top + 3.3, 62, 13, 270, '#1f4fd8'); body = grow(foot, -4.5); bot = grow(foot, -9)
    a.glass(body, g, lambda x, z: rim(x, z) + 2.5, '#5f7682', '#dfe2e4', 3, 4.2, True); a.strip(body, g, g + 1.1, '#c9c8c4', CAST, off=.2); a.strip(bot, lambda x, z: rim(x, z) + 1, top - 5, '#7d858b', PANEL)
    for d in range(200, 268, 11): x, z, _, _ = facing(body, d); a.tube((x + 5 * cos(rad(d)), g, z + 5 * sin(rad(d))), (x + 2 * cos(rad(d)), rim(x, z) + 4, z + 2 * sin(rad(d))), .55, steel)
    for d, w in ((232, 44), (215, 20), (90, 22), (0, 18)): x, z, t, L = facing(body, d); a.doors(x, z, t, min(w, max(L, 14)), 3.6, 0)
    x, z, t, _ = facing(body, 232); m = part(foot, 231, 233, .6)[0]; a.sign(m[0], rim(*m) + 3, m[1], t, 34, 4, '#1f4fd8', out=4)
    x, z, t, _ = facing(foot, 90); a.sign(x, rim(x, z) + 1.4, z, 90, 38, 4, '#1f4fd8', out=2.6)
    return a

def ATL():   # white folded roof planes; seven steel letters, A-T-L-A-N-T-A, hold up the front
    a = new('ATL', 8, 63); g, F = 8, a.foot; x0, z0, x1, z1 = box2(F); H = lambda x, z: 31.5 + g + 7.5 * math.exp(-((z + 12) / 34) ** 2) - .055 * max(0, z - 30)
    a.strip(F, g, lambda x, z: H(x, z) - 6, '#cfd0cc', PANEL); a.strip(F, lambda x, z: H(x, z) - 6, H, '#e6e8e8', RIB, off=.35); a.courses(F, [g + 7.6, g + 15.4], .5, .4, '#a9adae'); a.windows(F, g + 9, H(0, 80) - 7, 5, 2.2, 3.4, 5.6)
    a.roof(grow(F, 1.2), H, '#f1f2f1', step=5); a.lip(F, H, 2.4, 1.3, '#f6f7f7')
    for z in (-46, -12, 22): a.roof([(x0 + 8, z - 12), (x1 - 8, z - 12), (x1 - 8, z + 12), (x0 + 8, z + 12)], lambda x, z_, z=z: H(x, z_) + 1.3 + .9 * (1 - ((z_ - z) / 12) ** 2), '#fbfbfa', step=5)
    p, q = (-6.2, 92.6), (81.1, 54.1); u = ((q[0] - p[0]) / math.dist(p, q), (q[1] - p[1]) / math.dist(p, q)); n = (-u[1], u[0]); L = math.dist(p, q); face = [(q[0] + n[0] * .8, q[1] + n[1] * .8), (p[0] + n[0] * .8, p[1] + n[1] * .8)]
    a.glass(face, g, lambda x, z: H(x, z) - 1.5, '#6d8794', '#dfe3e5', 3, 4.4, off=0)
    out = 7.5; roof = [p, q, (q[0] + n[0] * (out + 3), q[1] + n[1] * (out + 3)), (p[0] + n[0] * (out + 3), p[1] + n[1] * (out + 3))]; a.roof(roof, lambda x, z: 33 + g, '#f4f5f5', kind='solid'); a.strip(roof, 31.6 + g, 33 + g, '#f4f5f5')
    strokes = dict(A=[((0, 0), (.5, 1)), ((.5, 1), (1, 0)), ((.22, .4), (.78, .4))], T=[((.5, 0), (.5, 1)), ((0, 1), (1, 1))], L=[((0, 0), (0, 1)), ((0, 0), (1, 0))], N=[((0, 0), (0, 1)), ((0, 1), (1, 0)), ((1, 0), (1, 1))]); w, gap = L / 7 * .74, L / 7
    for i, c in enumerate('ATLANTA'):
        for (s, y), (s1, y1) in strokes[c]: f = lambda s, y: (p[0] + u[0] * (gap * (i + .13) + s * w) + n[0] * out, g + .8 + y * 29.6, p[1] + u[1] * (gap * (i + .13) + s * w) + n[1] * out); a.bar(f(s, y), f(s1, y1), 2.3, 2.2, '#e3e5e6', PANEL, up=(n[0], 0, n[1]))
    d = math.degrees(math.atan2(n[1], n[0])); a.doors((p[0] + q[0]) / 2 + n[0], (p[1] + q[1]) / 2 + n[1], d, 56, 3.6, 3.5); put_sign(a, F, 0, g + 24, 40, 5, '#d71920'); put_sign(a, F, 180, g + 24, 44, 5.4, '#d71920'); put_sign(a, F, 270, g + 24, 40, 5, '#d71920'); a.units(spots(F, 9, 1, edge=20), lambda x, z: H(x, z) + 1)
    a.title(0, -14, g + 43.5, 60, 11, 90, '#d71920'); return a

def BKN():   # three bands of rusted steel mesh that swell and pinch round the block, and a canopy with a hole in it over the plaza
    g = 9; a = new('BKN', g, 196, roof=GRASS, away=1.12); F = a.foot; body = soften(grow(F, -3), 2, 30); cx, cz = 0, 5
    t = lambda x, z: math.atan2(z - cz, x - cx); b1 = lambda x, z: g + 8.6 + 2.6 * sin(2 * t(x, z) + .4); b2 = lambda x, z: b1(x, z) + 3 + 1.7 * sin(3 * t(x, z)); top = lambda x, z: g + 27 + 3 * sin(2 * t(x, z) + 2.1)
    a.glass(body, g, lambda x, z: top(x, z) - 1, '#4f6068', '#4a4037', 2.6, 4.2, True)
    RU = ['#8a4b2a', '#7a3f24', '#9a5a34', '#6b3820']; rng = np.random.default_rng(2)
    def mesh(lo, hi, off, bulge):
        P = dense(body, 2.1)
        for i in range(len(P)):
            p, q = P[i], P[(i + 1) % len(P)]; L = math.dist(p, q); n = ((q[1] - p[1]) / L, -(q[0] - p[0]) / L); A, B = lo(*p), hi(*p); rows = max(1, round((B - A) / 1.5)); C, E = lo(*q), hi(*q)
            for r in range(rows):
                s, e = r / rows, (r + 1) / rows; o = [off + bulge * sin(math.pi * v) for v in (s, e)]; f = lambda c, v, k, lo_, hi_: (c[0] + n[0] * o[k], lo_ + (hi_ - lo_) * v, c[1] + n[1] * o[k]); m = .1 + .13 * rng.random()
                a.quad(f(lerp(p, q, .06), s + (e - s) * m, 0, A, B), f(lerp(p, q, .94), s + (e - s) * m, 0, C, E), f(lerp(p, q, .94), e - .02 * (e - s), 1, C, E), f(lerp(p, q, .06), e - .02 * (e - s), 1, A, B), RU[int(rng.integers(4))], RUST)
    mesh(lambda x, z: g + 4.6 + 1.2 * sin(2 * t(x, z)), b1, 1.2, 1.7); mesh(b2, top, .8, 3.2); a.strip(body, top, lambda x, z: top(x, z) + 1, '#5b3320', RUST, off=1.1)
    H = lambda x, z: top(x, z) + .3 + 3.4 * max(0, 1 - (x / 86) ** 2 - ((z - 3) / 66) ** 2); a.roof(grow(body, .9), H, '#6f7f4a', GRASS, step=5); a.lip(body, top, 1.2, .9, '#5b3320', RUST)
    tip = (-104, -22); o = oval(tip[0] - 1, tip[1] + 3, 33, 25, 2.3, 28); hole = oval(tip[0] - 7, tip[1] + 2, 15.5, 9.5, 2, 28); q = poly(o).difference(poly(hole)).difference(poly(grow(body, -2)))
    for y, m in ((g + 14.6, '#6b3820'), (g + 9.4, '#83482a')): a.roof(q, y, m, RUST, kind='solid', step=4)
    a.strip(o, g + 9.4, g + 14.6, '#8a4b2a', RUST, step=2.5, rows=1.7); a.fins(o, g + 9.6, g + 14.4, 2.2, .3, .35, '#6b3820', RUST, True); a.strip(hole, g + 9.4, g + 14.6, '#15171b', PANEL); a.strip(hole, g + 10, g + 14, '#7fb7ff', PANEL, off=.2, kind='light')
    x, z, d, L = facing(body, 180); a.doors(tip[0] + 22, tip[1] - 2, 196, 26, 3.6, 0); a.sign(tip[0] - 26, g + 12, tip[1] - 13, 214, 26, 3.6, '#ffffff', r=30, out=5.4)
    for deg in (90, 0, 300, 135): put_sign(a, body, deg, g + 20, 34, 4, '#ffffff', 4.2)
    return a

def BOS():   # a tall plain box of tan precast and grey metal over the railway station
    g = -9; a = new('BOS', g, 292); F = a.foot = [(x * 1.01, z * 1.05) for x, z in a.foot]; T = 40; x0, z0, x1, z1 = box2(F); hall = rect((x0 + x1) / 2 - 3, (z0 + z1) / 2, x1 - x0 - 10, z1 - z0); a.hall = points(F)
    a.strip(F, g, g + 13, '#b7a78c', CAST); a.strip(F, g + 13, g + 38, '#cdbd9f', CAST, off=.02); a.strip(F, g + 38, T + 4, '#a9b0b3', RIB, off=.4); a.courses(F, [g + 13, g + 21, g + 29.4, g + 38], .9, .5, '#e0d3b8', CAST); a.fins(F, g + 13, g + 38, 9, 1.2, .55, '#dccfb2', CAST, True)
    a.windows(F, g + 2.4, g + 12, 5.4, 3, 3.4, 4.6, '#46555e'); a.windows(F, g + 23, g + 28, 6.4, 3.2, 2.6, 9, '#46555e'); a.strip(F, T + 3, T + 4.4, '#8d9497', PANEL, off=.7)
    k = lambda x, z: T + 4 + 5.5 * min(1, min(x - x0, x1 - x, z - z0, z1 - z) / 30); a.roof(F, k, '#d5d6d3', step=5); a.units(spots(F, 13, 4), k)
    for d, w in ((270, 60), (90, 50), (180, 40), (0, 44)): put_sign(a, F, d, T - 1.4, w, 5, '#1c7a3c', .9)
    x, z, d, L = facing(F, 270)
    lob = rect(x, z - 5, 48, 12); a.glass(lob, g, g + 17, '#5f7884', '#d8dbdc', 3, 4.2, True); a.flat(lob, g + 17, '#b9bcbb', ROOF); a.lip(lob, g + 17.3, .8, .9, '#dfe1e1'); a.doors(x, z - 11, 270, 34, 3.6, 4); a.sign(x, g + 14.6, z - 11, 270, 26, 3, '#ffd200', out=.6); return a

def CHA():   # OpenStreetMap has it part by part: a brick and glass drum, and a white barrel roof across the middle
    g = 8; a = new('CHA', g, 128); F = a.foot
    for i, p in enumerate(a.parts):
        t = p['tags']; h = float(t.get('height', 9)); P = points(p['p']); x0, z0, x1, z1 = box2(P); A = poly(P).area
        if h == 43:
            c, W = (x0 + x1) / 2, (x1 - x0) / 2; H = lambda x, z: g + 32 + 8 * max(0, 1 - ((x - c) / W) ** 2); a.strip(P, g + 20, H, '#c4cacd', RIB); a.roof(grow(P, 1), H, '#eef0ef', step=4); a.lip(P, H, 1.8, 1.2, '#dfe3e4'); a.fins(P, g + 34, H, 6, .5, .5, '#9aa2a6', PANEL, True)
            for d in (90, 270): q = part(P, d - 32, d + 32); a.glass(q, g + 22, lambda x, z: H(x, z) - 2.2, '#5d7482', '#e3e6e7', 3, 4, off=.4); put_sign(a, P, d, g + 35, 40, 4.4, '#ffffff' if d == 90 else '#1d1160', 1)
        elif h == 35: a.strip(P, g + 20, g + 31, '#d3d8da', RIB); a.flat(P, g + 31, '#eceeed', ROOF); a.lip(P, g + 31.2, 1.4, 1.2, '#e3e6e7'); a.courses(P, [g + 25.6], .5, .3, '#9aa2a6')
        elif h == 23: a.strip(P, g, g + 20.5, '#a5583c', BRICK); a.strip(P, g + 20.5, g + 23, '#d9cdb6', STONE, off=.2); a.flat(P, g + 22.6, '#b9b7b0', ROOF); a.courses(P, [g + 6.2, g + 13.8], .7, .3, '#d9cdb6', STONE); a.windows(P, g + 1.6, g + 6, 4, 3.4, 2.6, 9); a.windows(P, g + 8, g + 13.6, 4, 4.4, 2.6, 9); a.windows(P, g + 15.4, g + 20, 4, 3.4, 2.6, 9)
        elif A > 60: a.strip(P, g, g + h - 1.4, '#a5583c' if i % 2 else '#d9cdb6', BRICK if i % 2 else STONE); a.strip(P, g + h - 1.4, g + h, '#d9cdb6', STONE, off=.15); a.flat(P, g + h - .4, '#b9b7b0', ROOF); a.glass(P, g + .8, g + min(h - 2, 6), '#5d7482', '#d8dadb', 3, 5, True, .12)
    from shapely.ops import unary_union
    rest = poly(F).difference(unary_union([poly(p['p']).buffer(.6) for p in a.parts]))
    for q in getattr(rest, 'geoms', [rest]):
        if q.area > 30: a.strip(points(q), g, g + 9, '#d9cdb6', STONE); a.flat(q, g + 9, '#b9b7b0', ROOF)
    drum = max((points(p['p']) for p in a.parts if p['tags'].get('height') == '23'), key=lambda q: poly(q).area); a.strip(a.rim.buffer(1.4), g, g + 20.5, '#a5583c', BRICK); a.strip(a.rim.buffer(1.4), g + 20.5, g + 31, '#d3d8da', RIB); a.flat(a.rim.buffer(1.4), g + 31, '#eceeed', ROOF)
    lob = part(F, 100, 165); a.glass(lob, g, g + 19, '#5d7482', '#e3e6e7', 3, 4.4, off=1.6); a.strip(lob, g + 19, g + 20.4, '#eceeee', PANEL, False, 2.2); x, z, d, L = facing(F, 128); a.doors(x + 2 * cos(rad(d)), z + 2 * sin(rad(d)), d, 24, 3.6, 5); a.sign(x, g + 21.8, z, d, 34, 3.4, '#ffffff', out=2.6)
    for d in (0, 200): put_sign(a, F, d, g + 17.4, 26, 2.8, '#ffffff', .5)
    return a

def CHI():   # cream precast with stepped corners and tall arched windows, like the old Chicago Stadium; a glass atrium on the east
    g = 1; a = new('CHI', g, 48); F = a.foot; T = 38; a.strip(F, g, g + 9, '#c3b596', STONE); a.strip(F, g + 9, T, '#d6c9ac', CAST); a.strip(F, T - 3.4, T + 1.6, '#e2d7be', STONE, off=.5); a.courses(F, [g + 9, g + 26.5, T - 3.4], .8, .5, '#ece2cb', STONE); a.courses(F, [g + 12, T + .8], .4, .3, '#b9a987', STONE)
    a.windows(F, g + 2, g + 8.6, 4.6, 4.2, 2.6, 9, '#3f4d55')
    q = points(F)
    for A, B in zip(q, q[1:] + q[:1]):
        L = math.dist(A, B)
        if L < 6: continue
        u = ((B[0] - A[0]) / L, (B[1] - A[1]) / L); n = (u[1], -u[0]); k = max(1, int(L // 8.4))
        for i in range(k):
            m = L * (i + .5) / k; c = (A[0] + u[0] * m, A[1] + u[1] * m); w = 2.7; f = lambda s, y, o=.1: (c[0] + u[0] * s + n[0] * o, y, c[1] + u[1] * s + n[1] * o); y0, y1 = g + 13.4, g + 22.4; arc = [(w * cos(t), y1 + w * sin(t)) for t in np.linspace(0, math.pi, 9)]; ring = [(-w, y0), (w, y0)] + arc
            a.put('glass', [v for i_ in range(1, len(ring) - 1) for v in (f(*ring[0]), f(*ring[i_]), f(*ring[i_ + 1]))], '#46555e'); 
            for P, Q in zip(ring[1:], ring[2:] + ring[:1]): a.bar(f(*P, .25), f(*Q, .25), .55, .5, '#efe6d0', STONE, up=(n[0], 0, n[1]))
            for s in (-.9, .9): a.bar(f(s, y0, .2), f(s, y1 + 2.4, .2), .14, .2, '#cfc7b4')
            for y in (y0 + 3, y0 + 6, y1): a.bar(f(-w, y, .2), f(w, y, .2), .14, .2, '#cfc7b4')
            a.bar(f(4.1, g + 9.6, .3), f(4.1, T - 3.6, .3), 1, .7, '#e2d7be', STONE, up=(n[0], 0, n[1]))
    x0, z0, x1, z1 = box2(F); H = bump(0, 0, (x1 - x0) / 2, (z1 - z0) / 2, T + 1.4, 5.5, 2.6); a.roof(F, H, '#e4e4e0', step=5); a.units(spots(F, 10, 6, edge=16), H)
    atr = rect(x1 + 10, 4, 24, 66); a.glass(atr, g, g + 15, '#5f7a88', '#d9dcdd', 3, 4.6, True); a.flat(atr, g + 15.2, '#cfd2d2', PANEL); a.lip(atr, g + 15.4, 2, 1, '#e6e8e8'); a.doors(x1 + 22, 4, 0, 40, 3.6, 5)
    a.title(0, 0, T + 9, 76, 11, 90, '#ce1141')
    for d in (90, 270, 0, 180): put_sign(a, F, d, T - 6.2, 40, 3.6, '#ce1141', .8)
    return a

def CLE():   # precast grids and a shallow dome; since 2019 a rippling wall of glass along one side
    g = 7; a = new('CLE', g, 196); F = a.foot; T = 38; x0, z0, x1, z1 = box2(F); main = points(poly(F)); a.strip(F, g, g + 10, '#c9bd a6'.replace(' ', ''), CAST); a.strip(F, g + 10, T - 5, '#ddd3bf', CAST); a.strip(F, T - 5, T, '#c4c9cc', RIB, off=.4); a.courses(F, [g + 10, g + 17.5, T - 5], .7, .45, '#ece4d3', CAST)
    a.windows(F, g + 11.6, T - 6, 2.4, 2.4, 1.1, 3.4, '#4a5a63', frame=None); a.windows(F, g + 1.6, g + 9, 4.4, 5.6, 2.4, 12); H = bump(-4, 4, 82, 74, T, 6); a.roof(F, H, '#eceded', step=5); a.lip(F, H, 1.2, 1.2, '#e3e6e7'); a.units(spots(F, 12, 8, edge=16), H)
    for s in (-24, 0, 24): a.bar((-60, H(-60, s) + 3, s), (62, H(62, s) + 1, s), 1.1, 2.2, '#f4f5f5')
    n = 74; zz = np.linspace(z0 + 3, z1 - 12, n); X = lambda z, y: x0 - 5.5 - 3.4 * sin(z / 11 + y / 6) - 1.6 * sin(z / 5.3 - y / 9); ys = np.linspace(g + 4.4, g + 24, 9)   # hundreds of flat panes, each turned a little
    for i in range(n - 1):
        for j in range(8): P = [(X(zz[i], ys[j]), ys[j], zz[i]), (X(zz[i + 1], ys[j]), ys[j], zz[i + 1]), (X(zz[i + 1], ys[j + 1]), ys[j + 1], zz[i + 1]), (X(zz[i], ys[j + 1]), ys[j + 1], zz[i])]; a.quad(*P, '#7f9aa8', kind='glass'); a.bar(P[0], P[1], .12, .2, '#e6e9ea'); a.bar(P[0], P[3], .12, .2, '#e6e9ea')
    for y in (g + 4.4, g + 24): a.put('solid', [v for i in range(n - 1) for v in ((X(zz[i], y), y, zz[i]), (x0 + .5, y, zz[i]), (x0 + .5, y, zz[i + 1]), (X(zz[i], y), y, zz[i]), (x0 + .5, y, zz[i + 1]), (X(zz[i + 1], y), y, zz[i + 1]))], '#e6e9ea', PANEL)
    a.glass([(x0 - 2, z0 + 3), (x0 - 2, z1 - 12)][::-1], g, g + 4.4, '#63808d', '#d8dbdc', 3, 4.4); a.doors(x0 - 2.2, 6, 180, 44, 3.4, 0); a.sign(x0, g + 27.6, 4, 180, 44, 4.4, '#6f263d', out=1)
    for d in (270, 20, 60): put_sign(a, F, d, T - 2.5, 36, 3.6, '#6f263d', .7)
    a.title(0, 4, T + 9.4, 60, 11, 180, '#6f263d'); return a

def DAL():   # red brick and limestone with a tower at each corner, a great glass arch on every side, and curved roofs that cross
    g = 12.5; a = new('DAL', g, 90); F = a.foot; x0, z0, x1, z1 = box2(F); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; B, S = '#9c4a33', '#dccfb4'
    core = rect(cx, cz, x1 - x0 - 13, z1 - z0 - 11); a.hall = points(F); X0, Z0, X1, Z1 = box2(core); a.strip(core, g, g + 21, B, BRICK); a.strip(core, g + 21, g + 23, S, STONE, off=.35); a.courses(core, [g + 6.4, g + 14.2], .8, .4, S, STONE); a.windows(core, g + 1.4, g + 6, 5, 3.8, 3, 9); a.windows(core, g + 8, g + 14, 3.2, 5, 2.4, 9); a.windows(core, g + 16, g + 20.6, 3.2, 3.6, 2.4, 9); a.flat(core, g + 22.4, '#b3b0a8', ROOF)
    W, D_ = 82, 56; barrel_x = lambda x, z: g + 23 + 13.5 * max(0, 1 - ((z - cz) / (D_ / 2)) ** 2) ** .8; barrel_z = lambda x, z: g + 23 + 13.5 * max(0, 1 - ((x - cx) / (W / 2)) ** 2) ** .8
    both = lambda x, z: max(barrel_x(x, z) if abs(z - cz) < D_ / 2 else 0, barrel_z(x, z) if abs(x - cx) < W / 2 else 0)
    cross = poly(rect(cx, cz, x1 - x0, D_)).union(poly(rect(cx, cz, W, z1 - z0))); hall = rect(cx, cz, X1 - X0 - 22, Z1 - Z0 - 18); top = poly(hall).union(cross); H = lambda x, z: max(both(x, z), g + 29); a.strip(hall, g + 22, g + 29.2, '#c9cdd0', RIB); a.roof(top, H, '#dfe2e2', step=3.4); 
    for d, half, x, z in ((90, W / 2, cx, z1), (270, W / 2, cx, z0), (0, D_ / 2, x1, cz), (180, D_ / 2, x0, cz)):
        c, s = cos(rad(d)), sin(rad(d)); f = lambda u, y, o: (x + c * o - s * u, y, z + s * o + c * u); arch = lambda u: g + 23 + 13.5 * max(0, 1 - (u / half) ** 2) ** .8; U = np.linspace(-half, half, 41)
        for u, v in zip(U, U[1:]):
            a.quad(f(u, g, 0), f(v, g, 0), f(v, g + 10, 0), f(u, g + 10, 0), B, BRICK); inside_ = abs(u + v) / 2 < half * .74
            if inside_: a.quad(f(u, g + 10, -.3), f(v, g + 10, -.3), f(v, arch(v) - 4, -.3), f(u, arch(u) - 4, -.3), '#5a717d', kind='glass'); a.bar(f(u, g + 10, 0), f(u, arch(u) - 4, 0), .3, .4, '#d9dcdd', up=(c, 0, s)); a.quad(f(u, arch(u) - 4, .1), f(v, arch(v) - 4, .1), f(v, arch(v), .1), f(u, arch(u), .1), S, STONE)
            else: a.quad(f(u, g + 10, 0), f(v, g + 10, 0), f(v, arch(v), 0), f(u, arch(u), 0), B, BRICK)
            a.bar(f(u, arch(u) + .1, .5), f(v, arch(v) + .1, .5), 1.4, 2.4, '#e4e6e6')
        for y in np.arange(g + 14, g + 33, 4): k = [u for u in U if abs(u) < half * .74 and arch(u) - 4 > y]; k and a.bar(f(k[0], y, 0), f(k[-1], y, 0), .3, .4, '#d9dcdd')
        a.bar(f(-half, g + 10, .4), f(half, g + 10, .4), 1.2, .9, S, STONE); a.doors(x + c * .2, z + s * .2, d, half * .9, 4, 5.5, y=6); a.sign(x, g + 8.2, z, d, 34, 3, '#ffffff', out=.6)
        for u in (-half, half): q = f(u, 0, -3); r = rect(q[0], q[2], 7, 7); a.strip(r, g, g + 26, B, BRICK); a.strip(r, g + 26, g + 28, S, STONE, off=.4); a.flat(grow(r, .4), g + 28, '#c9c2b2', ROOF)
    for x in (x0 + 7, x1 - 7):
        for z in (z0 + 7, z1 - 7): r = rect(x, z, 12, 12); a.strip(r, g, g + 25, B, BRICK); a.courses(r, [g + 6.4, g + 14.2, g + 21], .8, .4, S, STONE); a.glass(r, g + 25, g + 29, '#5a717d', S, 2.4, 4, True, .1); a.windows(r, g + 8, g + 20, 2.2, 4.4, 1.6, 7.6); a.lip(r, g + 29.8, 1.2, .9, '#e4e6e6'); a.roof(grow(r, 1.2), lambda X, Z, x=x, z=z: g + 29.8 + max(0, 3.6 * (1 - max(abs(X - x), abs(Z - z)) / 7.2)), '#aeb6ba', step=2)
    return a

def DEN():   # OpenStreetMap has it part by part: brick and glass drums under a slate-blue steel roof with a raised oval
    g = 9; a = new('DEN', g, 40); F = a.foot; big = None
    for p in sorted(a.parts, key=lambda p: -poly(p['p']).buffer(0).area):
        t = p['tags']; P = points(p['p'])
        if len(P) < 3: continue
        A = poly(P).buffer(0).area; h = float(t.get('height', '17')); lo = float(t.get('min_height', 0)); col = t.get('building:colour', '#b0896a')
        if A < 22 and h < 20: continue
        if 'glass' in t.get('building:material', ''): a.glass(P, g + lo, g + h, '#5b7482', '#dadddf', 3, 4.2, True); a.flat(P, g + h, '#8b8f92', ROOF); a.lip(P, g + h + .2, .5, .8, '#c8ccce')
        elif col in ('#f5deb3', '#d2b48c', 'wheat', 'tan'): a.strip(P, g + lo, g + h, '#d8c39b', STONE); a.flat(P, g + h - .2, '#8b8f92', ROOF); a.strip(P, g + h - 1, g + h + .3, '#e8dcc2', STONE, off=.3); a.windows(P, g + 2, g + h - 2, 3, 3, 2, 5)
        elif col == '#9f390c': a.strip(P, g + lo, g + h, '#9c4c2e', BRICK); a.flat(P, g + h - .2, '#6b7076', ROOF); a.strip(P, g + h - 1.2, g + h + .3, '#d8c39b', STONE, off=.3); a.courses(P, [g + 5.4, g + 11.6], .6, .3, '#d8c39b', STONE); a.windows(P, g + 6.6, g + 11, 3, 3.4, 2.4, 9)
        elif lo >= 15 and A < 400: a.strip(P, g + lo, g + h, '#8c99a6', PANEL); a.flat(P, g + h, '#8c99a6', PANEL)
    b = sorted(a.parts, key=lambda p: -poly(p['p']).buffer(0).area); ovals = [points(p['p']) for p in b if len(p['p']) > 24 and poly(p['p']).buffer(0).area > 1500 and abs(poly(p['p']).buffer(0).centroid.x) < 12][:4]; hall = grow(max(ovals, key=lambda q: poly(q).area), .5, True); a.hall = points(poly(hall).union(poly(RIM['DEN']['rim']).buffer(1.5)).convex_hull); hall = a.hall
    x0, z0, x1, z1 = box2(hall); a.strip(hall, g, g + 17, '#a8573a', BRICK); a.courses(hall, [g + 5.4, g + 11.6, g + 17], .7, .4, '#d8c39b', STONE); a.glass(hall, g + 17.7, g + 22.5, '#5b7482', '#c9ced1', 3, 4, True, .1); a.strip(hall, g + 22.5, g + 25, '#7f8d9a', RIB, off=.8); H = bump((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, g + 25, 3); a.roof(grow(hall, .8, True), H, '#8b98a4', step=5); a.lip(hall, H, 3.4, 1.4, '#9aa6b0')
    small = grow(hall, -26, True); a.glass(small, lambda x, z: H(x, z) - 1, g + 32, '#6d838f', '#c9ced1', 3, 4, True); a.roof(grow(small, 2.4, True), bump(0, 0, 50, 34, g + 32, 3.4), '#76848f', step=4); a.lip(small, g + 32.2, 2.6, 1.2, '#aab4bc')
    r = grow(hall, 2.6, True); a.fins(r, g + 17.6, g + 25, 10.4, .7, .6, '#d5dadd', PANEL, True, 0, 1.2)
    x, z, d, L = facing(F, 40)
    for d in (55, 235, 145, 325): q = part(hall, d - 15, d + 15); a.glass(q, g, g + 24, '#5b7482', '#e0e3e4', 3, 4.2, off=2.2); m = q[len(q) // 2]; a.strip(q, g + 24, g + 25.6, '#d5dadd', PANEL, False, 2.6); a.sign(*[m[0], g + 20, m[1]], d, 32, 3.8, '#ffffff', r=62, out=2.9); a.doors(m[0] + 2.4 * cos(rad(d)), m[1] + 2.4 * sin(rad(d)), d, 18, 3.4, 5)
    return a

def DET():   # the bowl in a skin of lit metal panels, wrapped in low brick buildings, with a glass-roofed street between them
    g = 10; a = new('DET', g, 0, away=.95); F = a.foot; q = soften(max((points(p['p']) for p in a.parts if len(p['p']) > 12), key=lambda q: poly(q).buffer(0).area), 1); bowl = points(poly(oval(0, 0, 76, 62, 2.5)).union(poly(RIM['DET']['rim']).buffer(1)).convex_hull); a.hall = bowl; BR = ['#8d4a38', '#a8644a', '#6f3b30', '#b98a68', '#5d4a44', '#9c7358', '#7d3a2c', '#c2a184']; rng = np.random.default_rng(4)
    for i, p in enumerate(a.parts):
        P = points(p['p']); G = poly(P).buffer(0)
        if G.area > 7000 or G.area < 40: continue
        t = p['tags']; G = G.difference(poly(grow(bowl, 5, True))); h = float(t.get('building:levels', 4)) * 3.9
        for G in getattr(G, 'geoms', [G]):
            if G.geom_type != 'Polygon' or G.area < 60: continue
            P = points(G)
            if 'glass' in t.get('roof:material', ''): a.glass(P, g, g + h - 1, '#6d8693', '#e4e7e8', 3, 4, True); a.flat(P, g + h - 1, '#a9bcc6', kind='glass'); continue
            c = BR[int(rng.integers(8))]; metal = t.get('building:material') == 'metal'; a.strip(P, g, g + h, '#6b7378' if metal else c, RIB if metal else BRICK); a.flat(P, g + h - .6, '#b3b2ad', ROOF); a.strip(P, g + h - .7, g + h + .3, '#d9cfbd' if not metal else '#b9bfc2', STONE, off=.25); a.glass(P, g + .5, g + 4.4, '#465560', '#2c2f33', 3.2, 5, True, .1); a.windows(P, g + 6.2, g + h - 1.4, 2.1, 2.5, 1.7, 3.9, '#46555e'); a.courses(P, [g + 4.8], .5, .3, '#d9cfbd', STONE); a.units(spots(P, max(1, int(G.area // 500)), i, (2, 5), (2, 4), edge=3) if G.buffer(-3).area > 80 else [], g + h - .6)
    ring = poly(F).difference(poly(grow(bowl, 5, True))); 
    P = dense(bowl, 3.6); rng = np.random.default_rng(6)
    for i in range(len(P)):   # panels like fish scales, each tipped a little
        p, q_ = P[i], P[(i + 1) % len(P)]; L = math.dist(p, q_); n = ((q_[1] - p[1]) / L, -(q_[0] - p[0]) / L)
        for j in range(9): y = g + 1 + j * 2.75; o, o2 = .3 + .35 * rng.random(), .3 + .75 * rng.random(); s = (j % 2) * .5; A, B = lerp(p, q_, .03 + 0 * s), lerp(p, q_, .97); a.quad((A[0] + n[0] * o, y, A[1] + n[1] * o), (B[0] + n[0] * o2, y, B[1] + n[1] * o2), (B[0] + n[0] * o, y + 2.6, B[1] + n[1] * o), (A[0] + n[0] * o2, y + 2.6, A[1] + n[1] * o2), ['#b7bec3', '#a3abb1', '#c8cdd0', '#8f989f'][int(rng.integers(4))], PANEL)
    a.strip(bowl, g, g + 26, '#50575d', PANEL); a.strip(bowl, g + 26, g + 27, '#ff5a5a', PANEL, off=.6, kind='light'); H = bump(0, 0, 77, 63, g + 27, 5, 2.4); a.roof(grow(bowl, 1, True), H, '#edeeed', step=5); a.lip(bowl, H, 1.6, 1, '#dfe2e3'); a.title(0, 0, g + 34, 78, 13, 90, '#d8261c'); a.units(spots(bowl, 9, 3, edge=30), H)
    via = poly(grow(bowl, 14, True)).difference(poly(grow(bowl, 5, True))).intersection(poly(F)); 
    for d in (0, 180, 90, 270): x, z, t_, L = facing(F, d); a.doors(x, z, t_, min(18, L * .6), 3.6, 4); a.sign(x, g + 13.4, z, t_, min(26, L * .8), 3, '#ffffff', out=.8)
    return a

def GSW():   # a white drum wrapped in ribbed panels that sweep round it like sails, parted by long slits of glass
    g = 9; a = new('GSW', g, 330, away=1.05); F = a.foot; body = soften(points(poly(oval(-6, 0, 73, 78, 2.05)).intersection(poly(F).buffer(1)).convex_hull), 1); x0, z0, x1, z1 = box2(body); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; a.hall = body; th = lambda x, z: math.degrees(math.atan2(z - cz, x - cx)) % 360
    low = points(poly(F)); a.glass(low, g, g + 8.6, '#5c727d', '#e6e8e9', 3, 4.3, True); a.flat(low, g + 9.4, '#c9cac6', ROOF); a.strip(low, g + 8.6, g + 10, '#eff1f1', PANEL, off=.6)
    a.glass(body, g + 9, g + 34, '#4f646f', '#cfd4d6', 3, 4.2, True)
    for i, (d0, d1, y0, y1, s0, s1, off) in enumerate([(300, 80, 9, 22, 3, -2, 2.6), (45, 190, 11, 27, 5, 8, 1.6), (150, 320, 9.4, 21, -2, 6, 2.8), (250, 60, 24, 34, 5, 2.4, 1.6), (30, 170, 30.4, 35, 0, 3, 2.4), (150, 285, 25, 36, 6, 1, 1.4)]):   # each sail: from, to, bottom, top, and how much each rises on the way
        span = (d1 - d0) % 360; P = part(body, d0, d1, 1.5, (cx, cz)); f = lambda x, z, d0=d0, span=span: max(0, min(1, ((th(x, z) - d0) % 360) / span)); lo, hi = (lambda x, z, f=f: g + y0 + s0 * f(x, z)), (lambda x, z, f=f: g + y1 + s1 * f(x, z)); lo = lambda x, z, f=f, y0=y0, s0=s0: g + y0 + s0 * f(x, z); hi = lambda x, z, f=f, y1=y1, s1=s1: g + y1 + s1 * f(x, z)
        a.strip(P, lo, hi, '#eef0f0', RIB, False, off, off + .9, step=3); a.fins(P, lo, hi, 1.55, .16, .45, '#f8f9f9', PANEL, False, off, off + .9); a.strip(P, lambda x, z: lo(x, z) - .1, lambda x, z: lo(x, z) + .5, '#d5d9db', PANEL, False, off + .2); a.strip(P, lambda x, z: hi(x, z) - .4, lambda x, z: hi(x, z) + .2, '#ffffff', PANEL, False, off + 1.1)
    H = bump(cx, cz, 76, 80, g + 34.6, 3.6); a.roof(grow(body, 1.6, True), H, '#f0f1f0', step=5); a.lip(body, H, 3, 1.2, '#f6f7f7'); a.units(spots(body, 12, 5, edge=26), H); a.title(cx, cz, g + 39.6, 64, 13, 330, '#1d428a')
    for d in (330, 100, 215): m = part(body, d - 1, d + 1, .6, (cx, cz))[0]; a.sign(m[0], g + 17, m[1], d, 36, 5, '#1d428a', r=78, out=5.2)
    x, z = 58, -52; a.screen(56, g + 17, -44, 322, 30, 15, out=6); a.doors(66, -30, 330, 34, 3.8, 0); return a

def HOU():   # curved limestone and glass corners under a low white arched roof
    g = 10; a = new('HOU', g, 236); F = soften(points(a.foot), 1, 14); T = g + 27; a.strip(F, g, g + 8, '#bfae90', STONE); a.strip(F, g + 8, T, '#d8ccb2', CAST); a.courses(F, [g + 8, g + 15.6, T - 3.6], .7, .45, '#ece3cf', STONE); a.windows(F, g + 1.8, g + 7.6, 4.6, 4.6, 2, 9); x0, z0, x1, z1 = box2(F)
    for d, w in ((236, 27), (52, 25), (142, 14), (322, 14), (90, 13), (270, 13)):
        q = part(F, d - w, d + w); a.glass(q, g + 5, T - 1.6, '#5e7986', '#e3e6e7', 2.8, 4.2, off=1.4); a.strip(q, g + 4.2, g + 5.2, '#e3e6e7', PANEL, False, 1.9); a.strip(q, T - 1.6, T, '#e3e6e7', PANEL, False, 1.9); m = q[len(q) // 2]; a.doors(m[0] + 1.4 * cos(rad(d)), m[1] + 1.4 * sin(rad(d)), facing(F, d)[2], 16, 3.6, 4)
    H = lambda x, z: T + 1 + 9 * max(0, 1 - (x / 82) ** 2) ** .9 - .0009 * z * z; a.strip(F, T, H, '#c5cbce', RIB, off=-.4); a.roof(grow(F, 1.6, True), H, '#eef0ef', step=4.5); a.lip(F, H, 3.6, 1.1, '#f3f4f4')
    for x in (-52, -26, 0, 26, 52): Z = [z for z in np.arange(z0 + 6, z1 - 4, 6)]; [a.bar((x, H(x, p) + .5, p), (x, H(x, q) + .5, q), .8, .9, '#ffffff') for p, q in zip(Z, Z[1:])]
    a.units(spots(F, 7, 2, edge=18), H); a.title(0, 0, T + 12, 66, 12, 270, '#ce1141')
    for d in (236, 52, 180, 0): m = part(F, d - 1, d + 1)[0]; a.sign(m[0], T - 5.4 if d in (236, 52) else T - 2, m[1], facing(F, d)[2], 34, 3.6, '#ce1141' if d in (180, 0) else '#ffffff', r=90 if d in (236, 52) else 0, out=2.1 if d in (236, 52) else .8)
    return a

def IND():   # a giant old Indiana fieldhouse: brick, limestone, steel windows and a long arched roof with glazed ends
    g = 14; a = new('IND', g, 200); F = a.foot; arena = next(points(p['p']) for p in a.parts if poly(p['p']).area > 5000); B, S = '#97503a', '#d9cdb4'; x0, z0, x1, z1 = box2(arena); T = g + 21; full = F
    a.strip(full, g, T - 1.8, B, BRICK); a.strip(full, g, g + 2.2, S, STONE, off=.25); a.courses(full, [g + 7.4, g + 14.6], .8, .35, S, STONE); a.strip(full, T - 1.8, T, S, STONE, off=.5); a.fins(full, g + 2, T - 1.8, 7.2, 1.2, .5, B, BRICK, True); a.windows(full, g + 2.8, g + 7, 4.4, 3.8, 2.8, 9, '#4c6460', frame='#3f5a52'); a.windows(full, g + 8.6, g + 14.2, 4.4, 5.2, 2.8, 9, '#4c6460', frame='#3f5a52'); a.windows(full, g + 15.8, T - 2, 4.4, 2.9, 2.8, 9, '#4c6460', frame='#3f5a52'); a.flat(full, T - .5, '#a9a69c', ROOF)
    W = 47; X0, X1 = x0 + 4, x1 - 2; arch = lambda x, z: T + 3 + 17 * max(0, 1 - (z / W) ** 2) ** .72; body = rect((X0 + X1) / 2, 0, X1 - X0, 2 * W); a.strip(body, T - 1, T + 3.2, '#4d6f64', PANEL); a.roof(body, arch, '#b9c0bd', RIB, step=3)
    for x in np.arange(X0, X1 + 1, 11.4):   # the arches show through the roof as ribs
        Z = np.linspace(-W, W, 25); [a.bar((x, arch(x, p) + .3, p), (x, arch(x, q) + .3, q), .9, .7, '#dfe3e0') for p, q in zip(Z, Z[1:])]
    for x, s in ((X0, -1), (X1, 1)):
        Z = np.linspace(-W, W, 33)
        for p, q in zip(Z, Z[1:]):
            y = lambda v: arch(0, v); a.quad((x + s * .1, T + .5, p), (x + s * .1, T + .5, q), (x + s * .1, y(q) - 1.6, q), (x + s * .1, y(p) - 1.6, p), '#5d7f86', kind='glass'); a.bar((x + s * .4, T + .5, p), (x + s * .4, y(p) - 1, p), .28, .45, '#45665b'); a.bar((x + s * .5, y(p) - .7, p), (x + s * .5, y(q) - .7, q), 1.4, 2, S, STONE)
        for y_ in np.arange(T + 4, T + 19, 3.6): k = [z for z in Z if arch(0, z) - 1.6 > y_]; k and a.bar((x + s * .4, y_, k[0]), (x + s * .4, y_, k[-1]), .28, .45, '#45665b')
    for z in (-1, 1):
        for x in np.arange(X0 + 8, X1 - 4, 11.4): a.glass([(x - 4.4, z * W * 1.002), (x + 4.4, z * W * 1.002)][::z], T - .4, T + 2.8, '#5d7f86', '#45665b', 2.2, 3.2, off=.15)
    for z in (-1, 1): put_sign(a, F, 90 * z, T - 8.6 + 12.2, 44, 3.4, '#ffffff', 1.4)
    a.title(0, -20, T + 19.3, 60, 9, 90, '#fdbb30'); a.title(0, 20, T + 19.3, 60, 9, 270, '#fdbb30')
    fx0 = box2(F)[0]; pav = rect(fx0 - 6, 0, 14, 46); a.glass(pav, g, g + 13, '#5d7f86', '#2f3b38', 2.6, 4.2, True); a.flat(pav, g + 13, '#d4d6d2', PANEL); a.lip(pav, g + 13.4, 3.4, 1, '#2f3b38'); a.doors(fx0 - 13, 0, 180, 32, 3.6, 4); a.sign(fx0 - 13, g + 15.4, 0, 180, 40, 3.4, '#ffffff', out=2.6); return a

def LAL():   # a tilted disc on a curved glass drum, with silver and stone wings either side
    g = 9; a = new('LAL', g, 52, away=1.08); F = soften(points(a.foot), 1, 12); disc = oval(0, 0, 75, 69, 2.1); a.hall = disc; tilt = lambda x, z: g + 30 + 4.4 * (z * .75 + x * .5) / 70
    a.strip(F, g, g + 6.5, '#8f8a80', STONE); a.strip(F, g + 6.5, g + 21, '#c3c8cb', PANEL); a.courses(F, [g + 6.5, g + 11.5, g + 16.5, g + 20.4], .5, .4, '#e4e7e8'); a.flat(F, g + 20.6, '#b7b6b1', ROOF); a.windows(F, g + 1.4, g + 6, 5, 3.6, 2.4, 9); a.windows(F, g + 8, g + 20, 6.6, 2.2, 2, 5, '#4f626d')
    front = part(F, 350, 120); a.glass(front, g, g + 24, '#5f7f8e', '#e8eaeb', 2.8, 4, off=1.5); a.strip(front, g + 24, g + 25.6, '#eef0f1', PANEL, False, 2.8); back = shift(front, -5, False); a.flat(shift(front, 2.4, False) + back[::-1], g + 25.4, '#d5d8d8', PANEL)
    a.strip(disc, g + 18, lambda x, z: tilt(x, z) - 4, '#a9b0b4', RIB); a.glass(part(disc, 340, 140), g + 21, lambda x, z: tilt(x, z) - 4, '#5f7f8e', '#e8eaeb', 2.8, 4, off=.4); a.strip(disc, lambda x, z: tilt(x, z) - 4, tilt, '#dfe3e4', PANEL, off=.8, off1=5.5); a.lip(disc, tilt, 5.5, .5, '#f1f3f3'); H = lambda x, z: tilt(x, z) + 3.6 * max(0, 1 - (x / 76) ** 2 - (z / 70) ** 2); a.roof(grow(disc, 5.5, True), H, '#eef0ef', step=5); a.title(0, 0, g + 36, 92, 17, 52, '#1a1a1c'); a.strip(disc, lambda x, z: tilt(x, z) - 4.4, lambda x, z: tilt(x, z) - 3.9, '#7a4fd0', PANEL, off=1, kind='light')
    for d in (52, 5, 100): m = part(F, d - 1, d + 1)[0]; a.sign(m[0], g + 21.4, m[1], facing(F, d)[2], 36, 3.6, '#ffffff', r=80, out=2.1); a.doors(m[0] + 1.6 * cos(rad(d)), m[1] + 1.6 * sin(rad(d)), facing(F, d)[2], 22, 3.8, 6)
    m = part(F, 76, 78)[0]; a.screen(m[0], g + 13, m[1], facing(F, 77)[2], 17, 9, out=2.4)
    for d in (200, 270): put_sign(a, F, d, g + 18.6, 36, 3.4, '#1a1a1c', .7)
    return a

def MEM():   # half drum, half box: orange brick, silver ribbed metal and a glass corner towards Beale Street
    g = 9; a = new('MEM', g, 20); F = a.foot; q = soften(points(poly(RIM['MEM']['rim']).buffer(5).intersection(poly(F).buffer(4))), 1); hall = points(poly(oval(2, -2, 76, 68, 2.3)).intersection(poly(F).buffer(3)).union(poly(RIM['MEM']['rim']).buffer(1.5)).convex_hull); a.hall = hall; T = g + 29
    a.strip(F, g, g + 13.4, '#a9573a', BRICK); a.strip(F, g + 13.4, g + 15, '#d6cab2', STONE, off=.3); a.flat(F, g + 14.6, '#aeaca5', ROOF); a.courses(F, [g + 5.6], .6, .3, '#d6cab2', STONE); a.windows(F, g + 1.4, g + 5.2, 4.4, 3.2, 2.2, 9); a.windows(F, g + 7, g + 13, 3, 4.4, 2.4, 9)
    a.strip(hall, g + 10, T - 4, '#b6bdc1', RIB); a.courses(hall, [g + 20], .6, .4, '#8f979c'); a.strip(hall, T - 4, T, '#8e979d', PANEL, off=.8); H = bump(2, -2, 80, 72, T, 6.4); a.roof(grow(hall, 1, True), H, '#dfe2e1', step=5); a.lip(hall, H, 3, 1.2, '#cfd4d6'); a.units(spots(hall, 9, 7, edge=24), H)
    gl = part(F, 312, 75); a.glass(gl, g, g + 21, '#5b7684', '#dfe2e3', 2.8, 4.2, off=1.4); a.strip(gl, g + 21, g + 22.6, '#e6e9ea', PANEL, False, 3); a.flat(shift(gl, 3, False) + shift(gl, -6, False)[::-1], g + 22.4, '#cfd3d4', PANEL)
    for d in (20, 330, 60): m = part(F, d - 1, d + 1)[0]; t = facing(F, d)[2]; a.doors(m[0] + 1.5 * cos(rad(t)), m[1] + 1.5 * sin(rad(t)), t, 18, 3.6, 5); a.sign(m[0], g + 19, m[1], t, 28, 3.2, '#ffffff', r=70, out=2)
    dr = oval(74, 40, 11, 11); a.glass(dr, g, g + 25, '#5b7684', '#dfe2e3', 2.6, 4.2, True); a.roof(grow(dr, 2, True), g + 26, '#cfd4d6', step=4); a.lip(dr, g + 26, 2.4, 1.4, '#e6e9ea'); a.sign(74, g + 23, 40, 35, 18, 3.4, '#ffbd3d', r=11.4, out=11.4)
    for d in (180, 90, 270): put_sign(a, hall, d, T - 7, 36, 4, '#12173f', 1.2, r=90 if d != 180 else 0)
    a.title(0, 0, T + 9, 62, 11, 20, '#12173f'); return a

def MIA():   # a white building on the bay: long curved walls that bow outwards, dark glass between them, a big round media screen
    g = 6; a = new('MIA', g, 118, away=1.02); F = soften(points(a.foot), 2, 30); T = g + 31; cx, cz = 0, 0; a.glass(F, g, T - 2, '#3f535f', '#cdd2d5', 3, 4.2, True, -3); a.strip(grow(F, -3), g, g + 1, '#e6e8e8', CAST)
    for i, (d0, d1, y0, y1, r0, r1) in enumerate([(135, 262, 7, 27, 4, 0), (285, 82, 7, 27, 0, 4), (60, 100, 17, 30, 2, -2), (250, 296, 18, 30, 0, 0)]):   # sails
        P = part(F, d0, d1, 1.5, (0, 0)); span = (d1 - d0) % 360; f = lambda x, z, d0=d0, span=span: max(0, min(1, ((math.degrees(math.atan2(z, x)) - d0) % 360) / span)); lo = lambda x, z, f=f, y0=y0, r0=r0: g + y0 + r0 * 4 * f(x, z) * (1 - f(x, z)); hi = lambda x, z, f=f, y1=y1, r1=r1: g + y1 + r1 * 4 * f(x, z) * (1 - f(x, z))
        o0, o1 = (.5, 5.5) if i < 2 else (1, 3); a.strip(P, lo, hi, '#f1f2f1', PANEL, False, o0, o1, step=3); a.strip(P, lambda x, z: hi(x, z) - .2, lambda x, z: hi(x, z) + .9, '#fbfbfa', PANEL, False, o1 + .1)
        for k in (.33, .66): m = lambda x, z, k=k: lo(x, z) + (hi(x, z) - lo(x, z)) * k; a.strip(P, m, lambda x, z: m(x, z) + .16, '#aab0b3', PANEL, False, o0 + (o1 - o0) * k + .08)
    H = bump(0, 0, 80, 84, T, 2.6); a.strip(F, T - 2.4, T, '#eef0ef', PANEL, off=.4); a.roof(grow(F, 1.5, True), H, '#f3f4f3', step=5); a.lip(F, H, 6.4, 1, '#fafafa'); a.units(spots(F, 14, 9, edge=34), H); a.title(0, 0, T + 4.6, 96, 18, 118, '#98002e')
    m = part(F, 112, 114, .6, (0, 0))[0]; t = facing(F, 116)[2]; a.screen(m[0], g + 17, m[1], t, 42, 15, out=5.4); a.doors(m[0] - 2 * cos(rad(t)), m[1] - 2 * sin(rad(t)), t, 50, 4, 8, y=5.4); stairs = 9
    for i in range(stairs): q = [(m[0] + (10 + i * 1.2) * cos(rad(t)) - s * 34 * sin(rad(t)), m[1] + (10 + i * 1.2) * sin(rad(t)) + s * 34 * cos(rad(t))) for s in (-1, 1)]; a.bar((q[0][0], g + (stairs - i) * .1, q[0][1]), (q[1][0], g + (stairs - i) * .1, q[1][1]), 1.2, .3, '#d9d6ce', CAST)
    for d in (200, 330, 30): p = part(F, d - 1, d + 1, .6, (0, 0))[0]; a.sign(p[0], g + 21, p[1], d, 40, 6, '#98002e', r=74, out=5.2)
    return a

def MIL():   # a bronze zinc roof that rises over the plaza, rounds the north side and comes down to the ground; ribbed glass on the east
    g = 8; a = new('MIL', g, 303, away=1.05); a.parts = [{**p, 'p': [(x * 1.04, z) for x, z in p['p']]} for p in a.parts]; F = a.foot = [(x * 1.04, z) for x, z in a.foot]; big = max((points(p['p']) for p in a.parts), key=lambda q: poly(q).buffer(0).area); x0, z0, x1, z1 = box2(big); Z = '#8c7253'; ZD = '#6f5b43'; west = [(x, z) for x, z in F]
    left = lambda z: poly(big).intersection(LineString([(-200, z), (200, z)])).bounds[0] if z0 < z < z1 else x0
    a.hall = points(poly(big)); top = g + 39
    def H(x, z): L = left(max(z0 + .5, min(z1 - .5, z))); u = (x - L) / (x1 - L); return g + 24.5 + 14.5 * math.sqrt(max(0, 1 - ((.36 - u) / .40) ** 2)) if u < .36 else top - 13.5 * ((u - .36) / .64) ** 1.5
    n = 46; zs = np.linspace(z0 + .6, z1 - .6, n); E0 = lambda z: 0
    ez = lambda x: poly(big).intersection(LineString([(x, -200), (x, 200)])).bounds   # where the plaza front and the back are at this x
    a.roof(big, H, '#eceded', step=4)
    for i in range(n - 1):   # the zinc wall: bowed, in tall strips
        for j in range(8):
            t0, t1 = j / 8, (j + 1) / 8; b = lambda t: -2.6 * sin(math.pi * min(1, t * .9 + .1)); y = lambda t, z: g + 1.5 + (H(left(z) + .05, z) - g - 1.4) * t; P = [(left(zs[i]) + b(t0), y(t0, zs[i]), zs[i]), (left(zs[i + 1]) + b(t0), y(t0, zs[i + 1]), zs[i + 1]), (left(zs[i + 1]) + b(t1), y(t1, zs[i + 1]), zs[i + 1]), (left(zs[i]) + b(t1), y(t1, zs[i]), zs[i])]; a.quad(*P, Z if (i * 7 + j * 3) % 5 else ZD, PANEL)
            if i % 2 == 0: a.bar(P[0], P[3], .3, .5, ZD)
    for front in (True, False):   # the two gable ends follow the roof
        X = np.linspace(x0 + 7, x1, 48); zz = lambda x: ez(min(x, x1 - .05))[1 if front else 3]; s = -1 if front else 1
        for p, q in zip(X, X[1:]):
            a.quad((p, g, zz(p)), (q, g, zz(q)), (q, H(q, zz(q)), zz(q)), (p, H(p, zz(p)), zz(p)), '#5c6063', PANEL); a.bar((p, H(p, zz(p)) - .2, zz(p) + s * 1.7), (q, H(q, zz(q)) - .2, zz(q) + s * 1.7), 4.2, 2.6, Z)
        if front:
            for p, q in zip(X, X[1:]):
                if not x0 + 13 < p < x1 - 1: continue
                t0, t1 = g + 4.8, min(g + 23, H(p, zz(p)) - 6); a.quad((p, t0, zz(p) - 2), (q, t0, zz(q) - 2), (q, t1, zz(q) - 2), (p, t1, zz(p) - 2), '#4f7c86', kind='glass'); a.bar((p, t0, zz(p) - 2.1), (p, t1, zz(p) - 2.1), .15, .3, '#cfd6d8')
                for y in np.arange(t0, t1, 1.25): a.bar((p, y, zz(p) - 2.3), (q, y, zz(q) - 2.3), .12, .55, '#c9d3d5')
                if x0 + 24 < p < x0 + 74: a.quad((p, g + 25.2, zz(p) - 1.5), (q, g + 25.2, zz(q) - 1.5), (q, g + 30.6, zz(q) - 1.5), (p, g + 30.6, zz(p) - 1.5), '#4f7c86', kind='glass'); [a.bar((p, y, zz(p) - 1.8), (q, y, zz(q) - 1.8), .5, .9, '#c4c8ca') for y in (g + 25, g + 30.8)]
            a.sign(x0 + 48, g + 33.4, zz(x0 + 48), 277, 40, 3.8, '#eee1c6', out=1.4)
            m = (x0 + x1) / 2 + 4; b0 = zz(m); shop = [(x1 - 2, zz(x1 - 2) - 10), (x0 + 30, zz(x0 + 30) - 10), (x0 + 30, zz(x0 + 30)), (x1 - 2, zz(x1 - 2))]; a.glass(shop, g, g + 4.4, '#5b7f88', '#e6e8e8', 2.6, 4.4, True); a.flat(shop, g + 5, '#f0f1f0', PANEL); a.strip(shop, g + 4.4, g + 5.6, '#f3f4f3', PANEL, off=.5); a.doors(m, b0 - 10.2, 277, 26, 3.6, 0); a.sign(m + 24, g + 7, b0 - 5, 277, 24, 2.2, '#17321f', out=5.6)
    for z in np.linspace(z0 + 10, z1 - 6, 13): a.bar((x1 + 5.5, g, z - 4), (x1 + 1.2, H(x1, z) - 1, z), .95, .95, '#f2f3f3'); a.bar((x1 - .5, H(x1, z) - .8, z), (x1 + 2.4, H(x1, z) - .8, z), .8, 1.2, Z)
    side = [(x1, z0 + 4), (x1, z1 - 2)]; a.glass(side, g + 1, lambda x, z: H(x1, z) - 2, '#4f6a73', '#aab0b2', 5, 4.6, off=.1); low = poly(F).difference(poly(big).buffer(.4)); 
    for q in getattr(low, 'geoms', [low]):
        if q.area > 120: P = points(q); a.strip(P, g, g + 6.4, '#a7988a', BRICK); a.flat(P, g + 6, '#c9c9c4', ROOF); a.strip(P, g + 6, g + 7, '#e3e4e2', PANEL, off=.2)
    a.units(spots(big, 10, 3, edge=20), lambda x, z: H(x, z)); a.title(2, 0, top + 1.6, 66, 12, 270, '#17321f'); return a

def MIN():   # grey and dark metal panels in uneven strips, a glass atrium on the corner, a planted flat roof
    g = 2; a = new('MIN', g, 205, roof=GRASS); F = a.foot; T = 38; P = dense(F, 3); rng = np.random.default_rng(3); tones = ['#5a6066', '#7d848a', '#a3a9ad', '#c3c7c9', '#444a50', '#8f969b']
    a.strip(F, g, g + 6, '#59493f', STONE); 
    for i in range(len(P)):
        p, q = P[i], P[(i + 1) % len(P)]; y = g + 6
        while y < T - 1: h = float(rng.choice([2.4, 4.8, 7.2, 9.6])); y1 = min(T, y + h); a.strip([p, q], y, y1 - .08, tones[int(rng.integers(6))], RIB if rng.random() < .4 else PANEL, False, .1 + .22 * rng.random(), rows=9); y = y1
    a.windows(F, g + 1, g + 5.8, 5, 4.2, 1.6, 9); a.strip(F, T - .4, T + 1, '#3f454a', PANEL, off=.5); a.roof(F, T + .2, '#7c8a55', GRASS, step=8); a.units(spots(F, 9, 2), T + .2)
    x0, z0, x1, z1 = box2(F); gl = part(F, 168, 262); a.glass(gl, g, g + 24, '#5f7f8f', '#e6e9ea', 2.6, 4.6, off=1.2); a.strip(gl, g + 24, g + 25.4, '#e6e9ea', PANEL, False, 1.8)
    x, z, t, L = facing(F, 205); m = part(F, 212, 214)[0]; a.doors(m[0], m[1] - 1.5, 270, 24, 3.8, 6); a.screen(m[0] + 42, g + 17, m[1], 270, 24, 12, out=2)
    for d in (270, 180, 90, 0): x, z, t, L = facing(F, d); a.sign(x, T - 5.4, z, t, min(38, L * .8), 5, '#ffffff', out=.8)
    return a

def NOP():   # a grey-blue metal octagon that leans in towards the top, with a coloured glass front
    g = 1; a = new('NOP', g, 90); F = a.foot; oct_ = points(poly(RIM['NOP']['rim']).buffer(3, join_style=2)); x0, z0, x1, z1 = box2(F); hall = points(Polygon([(x, z) for x, z in points(F) if x > -72]).convex_hull.union(poly(RIM['NOP']['rim']).buffer(1.6)).convex_hull.buffer(1.4, join_style=2)); a.hall = hall; T = 35
    a.strip(F, g, g + 8.4, '#8a9298', CAST); a.flat(F, g + 8.2, '#a9aaa6', ROOF); a.strip(F, g + 7.8, g + 9, '#c3c9cc', PANEL, off=.3); a.windows(F, g + 1.4, g + 7, 5.6, 3.4, 3, 9)
    a.strip(hall, g + 6, g + 21, '#7e93a3', RIB); a.strip(hall, g + 21, T, '#aebac2', RIB, off=0, off1=-2.4); a.courses(hall, [g + 13.4, g + 20.6], .7, .4, '#d3dadd'); a.fins(hall, g + 6, g + 21, 8.2, .8, .6, '#93a5b2', PANEL, True); top = grow(hall, -2.4); H = bump(0, 0, 76, 58, T, 3.4, 2.4); a.roof(top, H, '#e6e8e6', step=5); a.lip(top, H, .9, 1, '#d3dadd'); a.units(spots(top, 10, 4), H)
    for d in (90, 0, 270):
        x, z, t, L = facing(hall, d); w = min(L * .8, 62); c, s = cos(rad(t)), sin(rad(t)); q = [(x + c * 3 + s * w / 2, z + s * 3 - c * w / 2), (x + c * 3 - s * w / 2, z + s * 3 + c * w / 2)]; a.glass(q, g, g + 19, '#5d86a0', '#e9ecee', 3, 4.6); a.block([q[0], q[1], (x - s * w / 2, z + c * w / 2), (x + s * w / 2, z - c * w / 2)], g + 19, g + 21, '#dfe4e7'); a.strip(q, g + 9, g + 9.8, '#ffb92e', PANEL, False, .3, kind='light'); a.sign(x, g + 23.6, z, t, 44, 4.4, '#ffffff', out=1.4); a.doors(x + c * 3.2, z + s * 3.2, t, 30, 3.6, 5)
    a.title(0, 0, T + 5, 66, 12, 90, '#0c2340'); return a

def NYK():   # OpenStreetMap has it part by part: a drum of pale precast fins on the station, with glass bridges round it
    g = -11; a = new('NYK', g, 112, away=1.0); drum = next(points(p['p']) for p in a.parts if p['tags'].get('building:colour') == '#D8C8B0'); drum = soften(points(poly(drum).union(poly(RIM['NYK']['rim']).buffer(1)).convex_hull), 1); a.hall = drum; T = g + 45; C, F = '#d8c8b0', a.foot
    a.strip(drum, g, T, '#cbb99c', CAST); a.fins(drum, g + 13, T - 4.4, 5.35, 1.3, 1.5, '#e0d2ba', CAST, True); a.strip(drum, T - 4.4, T, C, CAST, off=1.6); a.strip(drum, g + 10.4, g + 13, C, CAST, off=1.7); a.courses(drum, [T - 4.4, T - .5, g + 10.4], .4, 2, '#e6dac4', CAST); a.glass(drum, g + 14, g + 17.6, '#46525a', None, closed=True, off=.12)
    H = lambda x, z: T - .6 - 5 * max(0, 1 - (x * x + z * z) / 64 ** 2); a.roof(drum, H, '#c9c5bb', step=5); a.ring(grow(drum, 1.6, True), T, 2.4, C, CAST); u = oval(0, 0, 9, 9); a.strip(u, T - 6, T - 3, '#aaa79f', PANEL); a.flat(u, T - 3, '#b9b6ae', PANEL)
    for i in range(48): t = i / 48 * 2 * math.pi; q = poly(drum).exterior.interpolate(i / 48, normalized=True).coords[0]; a.bar((q[0] * .97, H(q[0] * .97, q[1] * .97) + .3, q[1] * .97), (9 * cos(math.atan2(q[1], q[0])), T - 5.2, 9 * sin(math.atan2(q[1], q[0]))), .5, .3, '#b3afa4')
    for p in a.parts:
        t = p['tags']; c = t.get('building:colour'); P = points(p['p']); h = float(t.get('height', 23))
        if c == '#D8C8B0' or poly(P).buffer(0).area < 8: continue
        q = poly(P).buffer(0).buffer(.8, join_style=2).difference(poly(grow(drum, .9, True)))
        for G in getattr(q, 'geoms', [q]):
            if G.geom_type != 'Polygon' or G.area < 6: continue
            P = points(G)
            if c == '#2C2B3D': a.glass(P, g, g + h - 1, '#3f4b5c', '#9ea4aa', 2.6, 4.2, True); a.flat(P, g + h - 1, '#8f9294', ROOF); a.strip(P, g + h - 1.4, g + h, '#8b9294', PANEL, off=.2)
            else: a.strip(P, g, g + h, '#8b9294', PANEL); a.flat(P, g + h, '#8f9294', ROOF)
    for d in (38, 128, 218, 308): m = part(drum, d - 1, d + 1)[0]; a.sign(m[0], T - 2.1, m[1], d, 44, 3, '#3a332a', r=68, out=1.9)
    for d in (8, 172): m = part(F, d - 1, d + 1, .6)[0]; t = 0 if d == 8 else 180; a.screen(m[0], g + 19, m[1], t, 26, 11, out=3); a.doors(m[0], m[1], t, 26, 4, 8, y=5.4); a.sign(m[0], g + 9, m[1], t, 28, 2.8, '#ffffff', out=2)
    a.title(0, 22, T - .2, 58, 10, 90, '#3a332a'); return a

def OKC():   # brick below and silver metal above under a shallow roof, with glass rotundas at the entrances
    g = 7; a = new('OKC', g, 215); F = a.foot; hall = points(poly(oval(0, 0, 77, 66, 2.2)).union(poly(RIM['OKC']['rim']).buffer(1)).convex_hull); a.hall = hall; T = g + 29.5
    a.strip(F, g, g + 13, '#a4553c', BRICK); a.strip(F, g, g + 1.6, '#cfc2a8', STONE, off=.2); a.strip(F, g + 13, g + 15, '#d9ccb2', STONE, off=.35); a.flat(F, g + 14.6, '#b2b0a9', ROOF); a.courses(F, [g + 6.6], .6, .3, '#d9ccb2', STONE); a.windows(F, g + 2, g + 6.2, 4, 3.6, 2.4, 9); a.windows(F, g + 7.8, g + 12.6, 4, 4, 2.4, 9)
    a.strip(hall, g + 10, T - 3, '#c5ccd0', PANEL); a.fins(hall, g + 14.6, T - 3, 7.7, .7, .5, '#e2e6e8', PANEL, True); a.glass(hall, g + 21, g + 24, '#57707d', '#dfe3e5', 3, 4, True, .15); a.strip(hall, T - 3, T, '#9aa4aa', RIB, off=.7); H = bump(0, 0, 80, 69, T, 6); a.roof(grow(hall, 1, True), H, '#e6e8e7', step=5); a.lip(hall, H, 3.2, 1.2, '#d9dee0'); a.units(spots(hall, 9, 8, edge=24), H); a.title(0, 0, T + 8, 66, 12, 215, '#007ac1')
    for d in (215, 130, 320, 60):
        m = part(F, d - 1, d + 1, .6)[0]; t = d; c = (m[0] - 4 * cos(rad(t)), m[1] - 4 * sin(rad(t))); r = oval(*c, 14 if d == 215 else 10, 14 if d == 215 else 10); h = 24 if d == 215 else 18; a.glass(r, g, g + h, '#57788a', '#e6e9eb', 2.6, 4.2, True); a.roof(grow(r, 2, True), g + h + .9, '#d9dee0', step=4); a.lip(r, g + h + .9, 2.2, 1.2, '#e9ecee'); R = 14 if d == 215 else 10; a.sign(c[0], g + h - 2.4, c[1], t, R * 1.9, 3, '#ffffff', r=R + .4, out=R + .4); a.doors(c[0] + (R - .3) * cos(rad(t)), c[1] + (R - .3) * sin(rad(t)), t, 9, 3.6, 5)
    p = facing(F, 180); a.screen(p[0], g + 8, p[1], p[2], 23, 6.5, out=.8)
    for d in (0, 180, 90): m = part(hall, d - 1, d + 1)[0]; a.sign(m[0], T - 6.4 + 1.2, m[1], d, 36, 2.6, '#007ac1', r=80 if d == 90 else 66, out=1.4)
    return a

def ORL():   # silver metal and glass, crisp and square, with a lit tower on the corner and a wall of coloured light
    g = 7; a = new('ORL', g, 218); F = a.foot; T = g + 33; x0, z0, x1, z1 = box2(F); a.strip(F, g, g + 8, '#b9b4a8', CAST); a.strip(F, g + 8, T, '#cdd3d7', PANEL); a.courses(F, np.arange(g + 8, T, 3.1), .16, .12, '#8f999f'); a.strip(F, T - 1, T + .8, '#e6eaec', PANEL, off=.5); a.flat(F, T, '#dcdedd', ROOF)
    dome = next(points(p['p']) for p in a.parts if p['tags'].get('height') == '47'); a.strip(dome, T - .5, T + 4, '#c2c9cd', RIB); H = bump(0, 0, 76, 62, T + 4, 7); a.roof(grow(dome, 1, True), H, '#eef0ef', step=5); a.lip(dome, H, 1.6, 1, '#dfe4e6'); a.units(spots(dome, 6, 4, edge=26), H)
    n = part(F, 150, 236); a.glass(n, g, g + 25, '#5d8296', '#eef1f2', 2.8, 4.2, off=1.4); a.strip(n, g + 25, g + 26.6, '#eef1f2', PANEL, False, 2.6)
    for d, w in ((90, 60), (0, 46)): x, z, t, L = facing(F, d); c, s = cos(rad(t)), sin(rad(t)); q = [(x + s * w / 2, z - c * w / 2), (x - s * w / 2, z + c * w / 2)]; a.glass(q, g + 9, g + 25, '#5d8296', '#eef1f2', 3, 4.2, off=.4); a.doors(x, z, t, 22, 3.6, 5)
    wall = next(points(p['p']) for p in a.parts if p['tags'].get('height') == '33' and max(q[0] for q in p['p']) < x0 + 6 and max(abs(q[1]) for q in p['p']) < 45); X0, Z0, X1, Z1 = box2(wall); a.strip(wall, g + 6, g + 30, '#30363c', PANEL); a.flat(wall, g + 30, '#50575d', PANEL); a.screen(X0, g + 18, (Z0 + Z1) / 2, 180, (Z1 - Z0) * .92, 21, out=.6)
    t0 = next(points(p['p']) for p in a.parts if p['tags'].get('height') == '33' and min(q[1] for q in p['p']) < z0 - 3); c = poly(t0).centroid; r = rect(x0 - 1, z0 - 5, 11, 11, 0); a.glass(r, g, g + 42, '#7fb3d0', '#f0f3f4', 1.9, 3.4, True); a.strip(r, g + 28, g + 40, '#8fd0ff', PANEL, off=.2, kind='light'); a.flat(grow(r, 1), g + 42.5, '#e6eaec', PANEL); a.lip(r, g + 42.6, 1.6, 1, '#f0f3f4'); a.tube((x0 - 1, g + 42, z0 - 5), (x0 - 1, g + 55, z0 - 5), .9, '#f0f3f4', r1=.12)
    x, z, t, L = facing(n, 218); m = n[len(n) // 2]; a.doors(x0 - 1, z0 + 26, 180, 24, 3.8, 7); 
    for d in (270, 90, 0): put_sign(a, F, d, T - 3.6, 42, 4.4, '#0077c0', .8)
    a.sign(x0, T - 3.2, z0 + 30, 180, 40, 4.4, '#0077c0', out=2.8); a.title(0, 0, T + 12.6, 70, 13, 180, '#0077c0'); return a

def PHI():   # white panels and tan brick under a big white roof with a curved edge; a glass rotunda beside a tall white slab
    g = 9; a = new('PHI', g, 118); F = a.foot; T = g + 27; x0, z0, x1, z1 = box2(F); hall = points(poly(oval(2, -4, 86, 74, 3)).intersection(poly(F).buffer(3)).union(poly(RIM['PHI']['rim']).buffer(1)).convex_hull); a.hall = hall; B, W = '#b07a5c', '#edeeec'
    a.strip(F, g, g + 5, '#cfcac0', CAST); a.strip(F, g + 5, g + 20.5, B, BRICK); a.courses(F, [g + 5, g + 20], .8, .4, W); a.flat(F, g + 20.4, '#c3c1bb', ROOF); a.windows(F, g + 1, g + 5, 4.6, 3.4, 1.6, 9)
    for d0, d1 in ((255, 345), (150, 205), (20, 62)): q = part(F, d0, d1); a.strip(q, g + 5, g + 21.6, W, PANEL, False, .5); [a.glass(q, y, y + 2.7, '#2f3d46', '#5a656c', 3, 4, off=.75) for y in (g + 6.6, g + 11, g + 15.4)]
    a.strip(hall, g + 18, T, W, PANEL); a.courses(hall, [g + 23.4], .5, .3, '#c9ccca'); H = bump(2, -4, 90, 78, T, 7.4, 2.4); a.roof(grow(hall, 3, True), H, '#f3f4f3', step=5); a.lip(hall, H, 4.2, 1.6, '#e9ebea'); a.fins(grow(hall, 1, True), T - 3, T - .6, 5.2, .4, 2.8, '#c3c8ca', PANEL, True)
    a.units([(-40, 66, 12, 4, 2.4), (10, 70, 20, 5, 2.6), (60, 56, 9, 5, 2.4)] if poly(F).contains(Point(10, 70)) else [], g + 20.4); s = part(F, 88, 91, .5)[0]; slab = rect(s[0] - 8, s[1] + 1.5, 32, 3.2, facing(F, 90)[2] - 90); a.block(slab, g, g + 27, W); t = facing(F, 90)[2]; a.sign(s[0] - 8 + 1.7 * cos(rad(t)), g + 22.4, s[1] + 1.5 + 1.7 * sin(rad(t)), t, 28, 4.6, '#e4572e', out=.3)
    r = oval(-38, z1 - 5, 12.5, 12.5); a.strip(r, g, g + 17.6, W, PANEL); a.glass(r, g, g + 4, '#2f3d46', '#c9ced0', 2.6, 4, True, .15); a.glass(r, g + 11.6, g + 14.6, '#2f3d46', '#5a656c', 2.6, 4, True, .2); a.strip(r, g + 5, g + 10.6, '#5b2f91', PANEL, off=.2); a.flat(r, g + 17.2, '#d9dad7', ROOF); a.strip(r, g + 16.8, g + 18, '#dfe1e0', PANEL, off=.3); a.sign(-38, g + 7.8, z1 - 5, 100, 24, 3.4, '#ffffff', r=12.9, out=12.9); a.doors(-38 + 3, z1 + 7.4, 82, 9, 3.6, 5)
    gl = [(x1 - 24, z1 - 9), (s[0] + 12, z1 - 4)][::-1]; q = part(F, 45, 78); a.glass(q, g + 5, g + 20, '#33454e', '#d5dad9', 2.6, 3.4, off=.6)
    for d in (270, 0, 180): put_sign(a, F, d, g + 23.6 - 5.4 + 5, 40, 3.8, '#e4572e', 1.4)
    p = facing(F, 0); a.screen(p[0], g + 11, p[1], p[2], 16, 9, out=1); a.title(0, 0, T + 10, 66, 12, 90, '#e4572e'); return a

def PHX():   # a concave glass front on the plaza, copper-coloured lattice and masonry behind, an eight-sided metal roof tipped to one side
    g = 9; a = new('PHX', g, 178); F = a.foot; o = next(points(p['p']) for p in a.parts); hall = points(poly(o).union(poly(RIM['PHX']['rim']).buffer(1)).convex_hull); a.hall = hall; x0, z0, x1, z1 = box2(hall)
    a.strip(F, g, g + 5, '#8f8478', CAST); a.strip(F, g + 5, g + 14, '#b69f86', CAST); a.flat(F, g + 13.8, '#b7b3aa', ROOF); a.courses(F, [g + 5, g + 13.4], .7, .4, '#d9cbb6', CAST); a.windows(F, g + 6.6, g + 12.8, 5, 2.4, 3, 3.4)
    a.strip(hall, g + 8, g + 22, '#a5644a', RIB); P = dense(hall, 4.2)
    for i in range(len(P)): p, q = P[i], P[(i + 1) % len(P)]; L = math.dist(p, q); n = ((q[1] - p[1]) / L * .5, -(q[0] - p[0]) / L * .5); [(a.bar((p[0] + n[0], y, p[1] + n[1]), (q[0] + n[0], y + 3.5, q[1] + n[1]), .3, .3, '#c77a55'), a.bar((q[0] + n[0], y, q[1] + n[1]), (p[0] + n[0], y + 3.5, p[1] + n[1]), .3, .3, '#c77a55')) for y in np.arange(g + 8, g + 21, 3.5)]
    T = lambda x, z: g + 24 + 3.4 * (z - z0) / (z1 - z0); a.strip(hall, g + 22, T, '#b9c0c3', RIB, off=.6); H = lambda x, z: T(x, z) + 7 * max(0, min(1, min((x - x0) / 34, (x1 - x) / 34, (z - z0) / 26, (z1 - z) / 44))); a.roof(grow(hall, 1), H, '#dfe1df', step=4); a.lip(hall, T, 2.2, 1.4, '#cfd4d5'); a.units(spots(hall, 8, 2, edge=22), H)
    path = dense([(-89, 49), (-78, 52), (-68, 60), (-65, 67), (-64, 80), (-67, 90), (-72, 95), (-76, 97)], 3, False); hgt = lambda x, z: g + 17 + 5 * (z - 49) / 48   # hollow towards the plaza
    n = (cos(rad(176)), sin(rad(176))); test = ((path[1][1] - path[0][1]) * n[0] - (path[1][0] - path[0][0]) * n[1]); path = path if test > 0 else path[::-1]
    a.glass(path, g, hgt, '#5f8a8c', '#e3e6e6', 2.6, 4.2, off=.2); a.strip(path, lambda x, z: hgt(x, z) - .4, lambda x, z: hgt(x, z) + 1, '#e8eaea', PANEL, False, .6); lobby = poly(F).intersection(poly([(-104, 30), (-40, 30), (-40, 112), (-104, 112)])).difference(poly(hall)); a.roof(max(getattr(lobby, 'geoms', [lobby]), key=lambda q: q.area), lambda x, z: hgt(x, z) - .3, '#c9cac6', ROOF, kind='solid'); m = path[len(path) // 2]; a.doors(m[0] + n[0] * .3, m[1] + n[1] * .3, 176, 24, 3.6, 5); a.sign(m[0], hgt(*m) + 3.2, m[1], 176, 40, 4, '#3f6fb5', out=1.2)
    
    for d in (0, 270, 90): put_sign(a, hall, d, g + 19.4, 40, 3.8, '#ffffff', 1.4)
    a.title(0, 0, g + 36, 66, 12, 176, '#1d1160'); return a

def POR():   # a white saucer of a roof over glass and cream precast; the corners of the bowl show under its edge
    g = 9; a = new('POR', g, 100); F = a.foot; r = soften(points(poly(RIM['POR']['rim']).buffer(1.5).convex_hull), 1); a.hall = r; T = g + 24; W, C = '#ebece9', '#e8e1cd'
    a.strip(F, g, g + 5.4, '#b9ae98', CAST); a.strip(F, g + 5.4, g + 13, C, CAST); a.flat(F, g + 12.8, '#bdbab1', ROOF); a.courses(F, [g + 5.4, g + 12.4], .7, .4, '#f3eddc', CAST); a.windows(F, g + 1, g + 5, 4.4, 3.4, 1.8, 9); a.windows(F, g + 7, g + 12, 6, 3.6, 2.4, 9)
    a.strip(r, g + 8, g + 17, C, CAST); a.glass(r, g + 12.8, T - 1, '#5c7582', '#dfe3e4', 2.8, 4, True, .2); a.strip(r, T - 1, T, W, PANEL, off=.4)
    eave = lambda x, z: T + 1.6 * cos(2 * math.atan2(z, x)); a.strip(r, lambda x, z: eave(x, z) - 1.4, eave, W, PANEL, off=.6, off1=8); H = lambda x, z: eave(x, z) + 9.6 * max(0, 1 - (x / 84) ** 2 - (z / 70) ** 2) ** .85; a.roof(grow(r, 8, True), H, '#f1f2ef', step=4.5); a.lip(r, eave, 8, 1, '#f6f7f5'); a.fins(grow(r, .5, True), g + 13, lambda x, z: eave(x, z) - 1.2, 11, .8, .8, '#cfd4d5', PANEL, True, 0, 4)
    for d in (100, 10, 190, 280):
        m = part(F, d - 1, d + 1, .6)[0]; t = facing(F, d)[2]; q = part(F, d - 14, d + 14); a.glass(q, g, g + 17, '#5c7f8e', '#e6e9ea', 2.8, 4.2, off=1.2); a.strip(q, g + 17, g + 18.2, W, PANEL, False, 2); a.doors(m[0] + 1.4 * cos(rad(t)), m[1] + 1.4 * sin(rad(t)), t, 18, 3.6, 5); a.sign(m[0], g + 20.4, m[1], t, 28, 3.6, '#c8102e', out=1.8)
    a.units(spots(r, 5, 6, edge=34), H); a.title(0, 0, T + 12.4, 62, 12, 100, '#c8102e'); return a

def SAC():   # silver panels stamped with leaves above glass, and five huge glass doors that fold open to the plaza
    g = 10; a = new('SAC', g, 150); F = soften(points(a.foot), 1, 16); T = g + 32; cx, cz = poly(F).centroid.coords[0]; a.hall = F; mid = lambda x, z: g + 9.6 + 2.6 * sin(2 * math.atan2(z - cz, x - cx) + 1)
    a.glass(F, g, lambda x, z: mid(x, z) + .6, '#5a6f79', '#c9ced0', 3, 4.4, True); P = dense(F, 2.5); rng = np.random.default_rng(8)
    leaf = lambda s, y: sin(s / 7.3 + 1.7 * sin(y / 5.1)) * cos(y / 4.7 + 1.3 * sin(s / 9.1))
    a.strip(F, mid, T, '#6c7377', PANEL); run = 0
    for i in range(len(P)):
        p, q = P[i], P[(i + 1) % len(P)]; L = math.dist(p, q); n = ((q[1] - p[1]) / L, -(q[0] - p[0]) / L); y = mid(*p); run += L
        while y < T - .3: h = min(3.2, T - y); v = leaf(run, y); o = .35 + .5 * max(0, v); A, B = lerp(p, q, .025), lerp(p, q, .975); a.quad((A[0] + n[0] * o, y + .06, A[1] + n[1] * o), (B[0] + n[0] * o, y + .06, B[1] + n[1] * o), (B[0] + n[0] * (o + .2 * v), y + h - .06, B[1] + n[1] * (o + .2 * v)), (A[0] + n[0] * (o + .2 * v), y + h - .06, A[1] + n[1] * (o + .2 * v)), '#%02x%02x%02x' % tuple(int(tone) + d for tone in [min(238, max(120, 196 + 36 * v + rng.normal() * 9))] for d in (0, 3, 5)), PANEL); y += 3.2
    a.strip(F, T - .2, T + 1.1, '#dfe3e4', PANEL, off=.8); H = bump(cx, cz, 96, 92, T + .6, 3); a.roof(F, H, '#e9ebea', step=5); a.units(spots(F, 14, 3, edge=16), H)
    for x in np.arange(-34, 35, 5.2):
        for z in np.arange(-22, 23, 2.6): a.bar((x - 2.3, H(x, z) + .7, z), (x + 2.3, H(x, z) + .7, z), 2, .1, '#22304a', up=(0, .97, -.25))
    m = part(F, 149, 151, .6)[0]; t = 150; c, s = cos(rad(t)), sin(rad(t)); w = 46; q = [(m[0] + c * 2.4 + s * w / 2, m[1] + s * 2.4 - c * w / 2), (m[0] + c * 2.4 - s * w / 2, m[1] + s * 2.4 + c * w / 2)]; a.block([q[0], q[1], (q[1][0] - c * 14, q[1][1] - s * 14), (q[0][0] - c * 14, q[0][1] - s * 14)], g, g + 24, '#c3c9cb')
    for i in range(5):   # the doors, half open
        A, B = lerp(q[0], q[1], (i + .06) / 5), lerp(q[0], q[1], (i + .94) / 5); o = 3.4; mid_ = g + 9.5; f = lambda v, y, k: (v[0] + c * k, y, v[1] + s * k); a.quad(f(A, g + 13, o), f(B, g + 13, o), f(B, g + 21.5, .4), f(A, g + 21.5, .4), '#6f858e', kind='glass'); a.quad(f(A, g + 4.6, .4), f(B, g + 4.6, .4), f(B, g + 13, o), f(A, g + 13, o), '#6f858e', kind='glass'); a.quad(f(A, g, .15), f(B, g, .15), f(B, g + 4.6, .15), f(A, g + 4.6, .15), '#ffd9a0', kind='light')
        for u in np.linspace(0, 1, 5): v = lerp(A, B, u); a.bar(f(v, g + 4.6, .5), f(v, g + 13, o + .1), .18, .3, '#2f3438'); a.bar(f(v, g + 13, o + .1), f(v, g + 21.5, .5), .18, .3, '#2f3438')
        for y, k in ((g + 4.6, .5), (g + 8.8, 2), (g + 13, o + .1), (g + 17.2, 2), (g + 21.5, .5)): a.bar(f(A, y, k), f(B, y, k), .25, .3, '#2f3438')
    a.sign(m[0], g + 27, m[1], t, 42, 4.6, '#ffffff', out=2.6); 
    for d in (0, 90, 235, 300): p = part(F, d - 1, d + 1, .6)[0]; e = facing(F, d)[2]; a.sign(p[0], T - 5, p[1], e, 36, 4.2, '#5a2d81', out=1.6); a.doors(p[0], p[1], e, 14, 3.6, 4)
    a.title(cx, cz + 34, T + 5, 60, 11, 150, '#5a2d81'); return a

def SAS():   # silver roofs that swoop over brick corners, with a round stair tower at each; a glass front under a long sign
    g = 12; a = new('SAS', g, 90); F = a.foot; T = g + 22; x0, z0, x1, z1 = box2(F); body = points(poly(F).buffer(-4).buffer(4)); a.hall = points(poly(body).union(poly(RIM['SAS']['rim']).buffer(1)).convex_hull); B = '#a4452f'
    a.strip(body, g, g + 5, '#c8b691', STONE); a.strip(body, g + 5, g + 15.6, B, BRICK); a.courses(body, [g + 5, g + 15], .7, .4, '#d9cba9', STONE); a.strip(body, g + 15.6, T, '#7d868c', RIB, off=.3); a.windows(body, g + 7, g + 14.6, 3.4, 5.6, 3, 9); a.windows(body, g + 1, g + 4.8, 4, 3, 2.4, 9)
    H = lambda x, z: T + 9.6 * max(0, 1 - (x / 86) ** 2) ** .9 - .8 * (abs(z) / 60) ** 2; hall = a.hall; a.strip(hall, T - 1, H, '#c4ccd1', RIB); a.roof(grow(hall, 1.5), H, '#ccd3d7', RIB, step=4); a.lip(hall, H, 3.4, 1.2, '#e2e7e9')
    for s in (-1, 1):   # low wings that curve down at both ends
        P = [(s * (x1 - 24), -34), (s * (x1 + 7), -34), (s * (x1 + 7), 34), (s * (x1 - 24), 34)]; a.roof(P, lambda x, z: T + 1 - 13 * max(0, (abs(x) - (x1 - 22)) / 29) ** 2, '#aab3b8', RIB, step=3); [a.bar((s * (x1 + 5), g, z), (s * (x1 + 1), T - 8, z), .7, .7, '#dfe4e6') for z in np.arange(-30, 31, 10)]
    for p in ((1, 1), (1, -1), (-1, 1), (-1, -1)): c = (64.5 * p[0], 47.5 * p[1]); r = oval(*c, 8.4, 8.4, count=48); a.strip(r, g, g + 17, '#c8b691', STONE); a.glass(r, g + 6, g + 14, '#54707c', '#dfe4e6', 2.2, 4, True, .1); a.roof(grow(r, 1.6, True), lambda x, z, c=c: g + 18 + 2.6 * (1 - math.dist((x, z), c) / 10), '#aab3b8', step=2); a.lip(r, g + 18, 1.6, 1, '#e2e7e9')
    for s in (1, -1):
        d = 90 * s; z = z1 if s > 0 else z0; q = [(-24, z + s * 5), (24, z + s * 5)] if s < 0 else [(24, z + s * 5), (-24, z + s * 5)]; a.glass(q, g + 4.4, T - 2, '#54707c', '#d5dadc', 2.6, 4.2); a.glass(q, g, g + 4.4, '#ffd9a0', '#3a3d42', 2, 4.4, kind='light'); a.flat([(-26, z), (26, z), (26, z + s * 10), (-26, z + s * 10)], T - 1.6, '#c4ccd1', PANEL); a.strip([(-26, z), (26, z), (26, z + s * 10), (-26, z + s * 10)], T - 2.4, T - 1.2, '#e2e7e9')
        for x in (-22, -11, 11, 22): a.tube((x, g, z + s * 9), (x, T - 8, z + s * 9), .45, '#50585d'); a.tube((x, T - 8, z + s * 9), (x - 4, T - 2.4, z + s * 9), .3, '#50585d'); a.tube((x, T - 8, z + s * 9), (x + 4, T - 2.4, z + s * 9), .3, '#50585d')
        for sx in (-1, 1): q = rect(sx * 33, z + s * 1.5, 16, 8); a.block(q, g, g + 16, '#8f979c')
        sg = rect(0, z + s * 9.6, 44, 1.2); a.strip(sg, T - .6, T + 9, '#9aa4a9', RIB); a.flat(sg, T + 9, '#9aa4a9', PANEL); a.sign(0, T + 4.2, z + s * 10.2, d, 40, 6.4, '#ffffff', out=.3); a.doors(0, z + s * 5.3, d, 22, 3.8, 6, y=4.8)
    a.title(0, 0, T + 11.6, 60, 11, 90, '#26343c'); a.units(spots(hall, 6, 5, edge=26), H); return a

def TOR():   # the art-deco limestone front of the old post office on two sides, a dark arched hall behind it, glass on the others
    g = 3; a = new('TOR', g, 250); F = a.foot; L_, K = '#d9cbb0', '#474d53'; big = points(poly(RIM['TOR']['rim']).buffer(2)); hall = points(poly(F).intersection(poly(rect(-2, -2, 150, 124, 0))).union(poly(RIM['TOR']['rim']).buffer(1)).convex_hull); a.hall = hall; T = 38.5
    x0, z0, x1, z1 = box2(hall); a.strip(hall, g + 14, T, K, RIB); a.courses(hall, [g + 24, T - 1], .8, .5, '#8f979c'); H = vault(0, 66, T, 6.5); a.strip(hall, T - .1, H, K, RIB); a.roof(grow(hall, 1), H, '#a9aeb1', step=4.5); a.lip(hall, H, 2, 1.4, '#6d757b'); a.units(spots(hall, 10, 4, edge=18), H); a.glass(hall, g + 26, g + 32, '#4f6570', '#9aa1a6', 3.2, 3, True, .2)
    a.strip(F, g, g + 15, L_, STONE); a.strip(F, g, g + 1.6, '#9d9486', STONE, off=.3); a.strip(F, g + 15, g + 18, L_, STONE, off=-.3); a.courses(F, [g + 14.2, g + 17.4], .6, .45, '#e8ddc7', STONE); a.flat(F, g + 17.4, '#a3a19a', ROOF); a.fins(F, g + 1.6, g + 14.2, 6.3, 1.5, .45, '#e3d7be', STONE, True); a.windows(F, g + 3, g + 13.6, 3.2, 9.4, 3.1, 12, '#43515a')
    q = points(F)   # carved panels between the piers
    for d0, d1 in ((60, 118), (335, 25)): s = part(F, d0, d1); a.glass(s, g, g + 20, '#5a7886', '#dfe2e3', 2.8, 4.2, off=1); a.strip(s, g + 20, g + 21.4, '#c9ced0', PANEL, False, 1.6)
    for d in (250, 180, 90, 0): x, z, t, L = facing(F, d); a.doors(x, z, t, min(22, L * .6), 3.8, 5); a.sign(x, g + 22.4 if d in (90, 0) else g + 19.8, z, t, min(36, L * .85), 3.2, '#e31837', out=1.8)
    for d in (270, 90, 0, 180): put_sign(a, hall, d, T - 4.2, 44, 4.6, '#ffffff', 1)
    x, z, t, L = facing(F, 90); a.screen(x + 26, g + 11, z, t, 18, 9, out=1.6); a.title(0, 0, T + 8, 66, 12, 250, '#e31837'); return a

def UTA():   # a square of blue-green mirror glass standing on granite, stepped at the corners, with the roof trusses in view
    g = 8; a = new('UTA', g, 90); F = a.foot; T = g + 33; main = points(max((poly(p['p']).buffer(0) for p in a.parts), key=lambda q: q.area)); X0, Z0, X1, Z1 = box2(main); a.hall = points(poly(main).union(poly(RIM['UTA']['rim']).buffer(1)).convex_hull); main = a.hall; G, FR = '#4a7285', '#a9bcc4'
    a.strip(main, g, g + 7, '#8d8076', STONE); a.glass(main, g + 7, T - 2, G, FR, 3, 3.3, True); a.strip(main, T - 2, T, '#d5d9da', PANEL, off=.5); a.flat(main, T - .6, '#d5d6d2', ROOF)
    for p in a.parts:
        P = points(p['p']); q = poly(P).buffer(0); l = float(p['tags'].get('building:levels', 1))
        if q.area > 6000 or q.area < 60: continue
        q = q.difference(poly(main)); 
        for E in getattr(q, 'geoms', [q]):
            if E.geom_type != 'Polygon' or E.area < 40: continue
            P = points(E); h = {9: 28, 3: 12, 1: 5}.get(int(l), 9)
            if l > 5: a.strip(P, g, g + 7, '#8d8076', STONE); a.glass(P, g + 7, g + h - 1, G, FR, 3, 3.3, True); a.strip(P, g + h - 1, g + h + .4, '#d5d9da', PANEL, off=.4); a.flat(P, g + h, '#d5d6d2', ROOF)
            else: a.strip(P, g, g + h, '#a39a8c', CAST); a.flat(P, g + h, '#c3c1ba', ROOF); a.strip(P, g + h - .8, g + h + .3, '#d9d5ca', CAST, off=.3); a.glass(P, g + .4, g + h - 1, G, '#d5d9da', 3, 4, True, .1)
    r = rect(0, 0, 92, 74); a.strip(r, T - 1, T + 5.4, '#c4c9ca', RIB); a.flat(r, T + 5.4, '#e4e5e2', ROOF); a.lip(r, T + 5.8, 1.2, 1, '#e6e9ea')   # the raised middle, hung from trusses above it
    for s in (-1, 1):
        for z in (s * 26,):
            X = np.arange(-60, 61, 10); lo, hi = T + 6.2, T + 12.4; [a.tube((x, y, z), (x + 10, y, z), .55, '#eef0f0') for x in X[:-1] for y in (lo, hi)]; [a.tube((x, lo if i % 2 else hi, z), (x + 10, hi if i % 2 else lo, z), .35, '#eef0f0') for i, x in enumerate(X[:-1])]; [a.tube((x, T - .6, z), (x, hi, z), .6, '#eef0f0') for x in (-60, 60)]
        X = np.arange(-40, 41, 10); x_ = s * 34; [a.tube((x_, y, z), (x_, y, z + 10), .5, '#eef0f0') for z in X[:-1] for y in (T + 6.2, T + 12.4)]; [a.tube((x_, T + 6.2 if i % 2 else T + 12.4, z), (x_, T + 12.4 if i % 2 else T + 6.2, z + 10), .32, '#eef0f0') for i, z in enumerate(X[:-1])]
    for d in (90, 0, 180, 270): x, z, t, L = facing(F, d); a.doors(x, z, t, min(30, L * .6), 3.6, 5); x, z, t, L = facing(main, d); a.sign(x, T - 4.6, z, t, 38, 4.2, '#ffffff', out=.8)
    a.title(0, 0, T + 6.6, 62, 11, 90, '#1d2a44'); return a

def WAS():   # a city block of buff precast and brick with big glazed bays, a curved glass corner and long screens
    g = 9; a = new('WAS', g, 78); F = a.foot; T = g + 30; x0, z0, x1, z1 = box2(F); C, B = '#cbb795', '#a7694e'; a.strip(F, g, g + 6, '#8e8272', STONE); a.strip(F, g + 6, g + 19, C, CAST); a.strip(F, g + 19, T - 2, B, BRICK, off=-.02); a.strip(F, T - 2, T, '#ddd0b4', CAST, off=.5); a.courses(F, [g + 6, g + 12.6, g + 19], .7, .4, '#e3d8c0', CAST); a.fins(F, g + 6, T - 2, 8.6, 1.3, .6, '#d6c6a6', CAST, True); a.glass(F, g + .6, g + 5.4, '#485a63', '#2f3438', 2.8, 5, True, .1); a.windows(F, g + 7.4, T - 2.6, 5.4, 4.4, 3.2, 6.6, '#4b6069')
    for d, w in ((90, 62), (0, 48), (180, 44), (270, 50)): x, z, t, L = facing(F, d); c, s = cos(rad(t)), sin(rad(t)); q = [(x + s * w / 2, z - c * w / 2), (x - s * w / 2, z + c * w / 2)]; a.glass(q, g, T + 1.4, '#53717e', '#e0e4e5', 2.8, 4.2, off=1.6); a.block([(q[0][0] + c * 2.4, q[0][1] + s * 2.4), (q[1][0] + c * 2.4, q[1][1] + s * 2.4), (q[1][0] - c * 5, q[1][1] - s * 5), (q[0][0] - c * 5, q[0][1] - s * 5)], T + 1.4, T + 3, '#e0e4e5'); a.sign(x, g + 21.6, z, t, 40, 4.6, '#ffffff', out=2.2); a.doors(x + c * 1.7, z + s * 1.7, t, w * .55, 3.8, 5)
    a.screen(x1 - 20, g + 13.4, z1, 90, 20, 10, out=.9); a.screen(x0 + 18, g + 13.4, z1, 90, 18, 10, out=.9); r = oval(x1 - 7, z1 - 7, 11, 11); a.glass(r, g, g + 27, '#53717e', '#e0e4e5', 2.4, 4.2, True); a.flat(grow(r, 1.6, True), g + 28, '#d5d8d6', PANEL); a.lip(r, g + 28, 1.8, 1.2, '#e6eaeb')
    top = rect((x0 + x1) / 2, (z0 + z1) / 2, 128, 100); a.flat(F, T - .8, '#b7b4ab', ROOF); H = vault((z0 + z1) / 2, 50, T + 3, 6.4); a.strip(top, T - 1, H, '#aab2b6', RIB); a.roof(grow(top, 1), H, '#e4e6e4', step=4.5); a.lip(top, H, 1.4, 1, '#cfd5d7'); a.units(spots(top, 8, 9, edge=14), H); a.title(0, 0, T + 10.6, 68, 12, 90, '#0c2340'); return a

for k in sys.argv[3:] or list(OSM): pack(globals()[k](), OUT)

"""What stands around each arena: real streets, buildings, parks, car parks and water from OpenStreetMap (© OpenStreetMap contributors, ODbL),
in the arena's own metres. Reads map pieces saved by OpenStreetMap's API (/api/0.6/map.json) as FOLDER/KEY.json."""
import json, math, re
import numpy as np
from shapely.geometry import Polygon, LineString, box
metres = lambda s: float(re.match(r'[\d.]+', s)[0]) * (.3048 if re.search("ft|'", s) else 1) if s and re.match(r'[\d.]+', s) else 0
WIDE = dict(motorway=15, trunk=14, primary=15, secondary=13, tertiary=11.5, residential=9.5, unclassified=9, service=5.5, motorway_link=8, primary_link=7, secondary_link=7, living_street=7, trunk_link=7, busway=8, pedestrian=6)
def town(folder, key, part, reach=300):
    """part: the arena's outline as in the raw map order, already in the arena's metres: used to work out how the map turns into them."""
    E = json.load(open(f'{folder}/{key}.json')); N = {e['id']: (e['lon'], e['lat']) for e in E if e['type'] == 'node'}; W = {e['id']: e for e in E if e['type'] == 'way'}
    raw = [N[n] for n in part['nodes']]; k = math.cos(math.radians(raw[0][1])); o = np.array(raw[0]); f = lambda p: (np.array(p) - o) * [111320 * k, -111320]
    A = np.c_[[f(p) for p in raw], np.ones(len(raw))]; M, *_ = np.linalg.lstsq(A, np.array(part['p']), rcond=None); err = np.abs(A @ M - part['p']).max(); assert err < 1, (key, err)
    at = lambda ids: [tuple((np.append(f(N[i]), 1) @ M)) for i in ids if i in N]; me = Polygon(part['p']).buffer(0); zone = box(-reach, -reach, reach, reach)
    def loops(e):
        if e['type'] == 'way': return [e['nodes']]
        ws = [list(W[m['ref']]['nodes']) for m in e['members'] if m['type'] == 'way' and m['role'] != 'inner' and m['ref'] in W]; out = []
        while ws:
            r = ws.pop(0)
            while r[0] != r[-1]:
                i = next((i for i, w in enumerate(ws) if r[-1] in (w[0], w[-1])), None)
                if i is None: break
                w = ws.pop(i); r += (w if w[0] == r[-1] else w[::-1])[1:]
            out.append(r)
        return out
    flat = lambda c: [round(v) for p in c for v in p]; out = dict(b=[], r=[], g=[], w=[], p=[], s=[])
    for e in {(e['type'], e['id']): e for e in E}.values():
        t = e.get('tags') or {}
        if not t or e['type'] == 'node' or t.get('location') == 'underground' or t.get('tunnel') == 'yes' or metres(t.get('layer')) < 0 or str(t.get('layer', '')).startswith('-'): continue
        kind = 'b' if t.get('building') and t['building'] not in ('roof', 'no', 'construction') else 'g' if t.get('landuse') in ('grass', 'recreation_ground', 'forest') or t.get('leisure') in ('park', 'garden', 'pitch') or t.get('natural') in ('wood', 'scrub', 'grassland') else 'w' if t.get('natural') == 'water' or t.get('waterway') == 'riverbank' else 'p' if t.get('amenity') == 'parking' and t.get('parking', 'surface') == 'surface' else 's' if t.get('place') == 'square' or t.get('highway') == 'pedestrian' and (t.get('area') == 'yes' or e['type'] == 'relation') else None
        if kind:
            for ids in loops(e):
                c = at(ids)
                if len(c) < 4: continue
                q = Polygon(c).buffer(0)
                if kind == 'b':
                    if q.is_empty or q.area < 60 or not q.representative_point().within(zone) or q.intersection(me).area > q.area * .25: continue
                    q = q.difference(me.buffer(1))
                else: q = q.intersection(zone)
                for g in getattr(q, 'geoms', [q]):
                    if g.geom_type != 'Polygon' or g.area < 40: continue
                    g = g.simplify(.9); h = metres(t.get('height')) or metres(t.get('building:levels')) * 3.7 or (5 if g.area < 250 else 9 if g.area < 900 else 13); out[kind].append(([round(h)] if kind == 'b' else []) + flat(g.exterior.coords[:-1]))
        elif t.get('highway') in WIDE and e['type'] == 'way' and t.get('bridge') != 'yes' or t.get('highway') in ('motorway', 'trunk', 'primary', 'secondary') and e['type'] == 'way':
            c = at(e['nodes'])
            if len(c) < 2: continue
            w = min(24, max(WIDE.get(t['highway'], 9), metres(t.get('lanes')) * 3.3 if t.get('lanes') else 0)); q = LineString(c).intersection(zone).simplify(.8)
            for g in getattr(q, 'geoms', [q]):
                if g.geom_type == 'LineString' and g.length > 4: out['r'].append([round(w)] + flat(g.coords))
    return out

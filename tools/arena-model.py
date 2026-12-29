"""Turns an arena's GLB (made in Higgsfield's 3D builder) into the small file the site loads.
Works out soft shadows for every corner, then packs positions and colours tightly.
  pip install numpy trimesh embreex
  python tools/arena-model.py arenas.glb public/models
The GLB holds meshes named like DAL_WALLS_solid or DAL_LID_glass (the lid is the part that lifts off), made of solid, roof, glass or light, with vertex colours."""
import gzip, json, struct, sys
import numpy as np, trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector

MADE = ('brick', 'cast', 'stone', 'panel', 'rib', 'rust', 'roof')   # what a face is made of: COLOR_0's alpha times 255 counts along this list, and public/real.js draws it
raw = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]
doc, data = json.loads(raw[20:20 + n]), raw[28 + n:]
KIND = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def read(i):
    a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]; t = np.dtype(KIND[a['componentType']]); w = WIDE[a['type']]
    assert v.get('byteStride', t.itemsize * w) == t.itemsize * w
    out = np.frombuffer(data, t, a['count'] * w, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, w)
    return out / np.iinfo(t).max if a.get('normalized') else out
arenas = {}
for node in doc['nodes']:
    if 'mesh' not in node or node['name'].count('_') != 2: continue
    key, name = node['name'].split('_', 1)
    for p in doc['meshes'][node['mesh']]['primitives']:
        at = p['attributes']; arenas.setdefault(key, []).append([name, read(at['POSITION']).astype(float), read(at['NORMAL']).astype(float), read(at['COLOR_0']).astype(float), read(p['indices']).reshape(-1, 3).astype(int)])

def pack(key, parts):
    base, V, F = 0, [], []
    for _, p, _, _, f in parts: V.append(p); F.append(f + base); base += len(p)
    V.append(np.array([[-300, 0, -300], [300, 0, -300], [300, 0, 300], [-300, 0, 300.]])); F.append(np.array([[0, 2, 1], [0, 3, 2]]) + base)
    hit = RayMeshIntersector(trimesh.Trimesh(np.vstack(V), np.vstack(F), process=False)); rng = np.random.default_rng(1); RAYS, FAR = 64, 7.0
    def light(p, nrm, f):   # how open to the sky each corner is, sampled just inside its own face
        mid, count = np.zeros_like(p), np.zeros(len(p)); c = p[f].mean(1)
        for k in range(3): np.add.at(mid, f[:, k], c); np.add.at(count, f[:, k], 1)
        o = p + (mid / np.maximum(count, 1)[:, None] - p) * .2 + nrm * .02; total = np.zeros(len(p))
        up = np.where(np.abs(nrm[:, 1:2]) > .9, [[1., 0, 0]], [[0, 1., 0]]); u = np.cross(nrm, up); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(nrm, u)
        for _ in range(RAYS):
            a, r = rng.random(len(p)) * 2 * np.pi, np.sqrt(rng.random(len(p)))
            d = u * (r * np.cos(a))[:, None] + w * (r * np.sin(a))[:, None] + nrm * np.sqrt(1 - r * r)[:, None]
            at, ray, _ = hit.intersects_location(o, d, multiple_hits=False); near = np.linalg.norm(at - o[ray], axis=1); np.add.at(total, ray, np.clip(1 - near / FAR, 0, 1))
        return 1 - total / RAYS

    STEP, head, body = 200, [], b''
    for name, p, nrm, col, f in parts:
        if name.endswith('roof'):   # shared corners, so the site can shade the curve smoothly
            _, first, back = np.unique(np.round(p, 2), axis=0, return_index=True, return_inverse=True); f = back.reshape(-1)[f]; p, nrm, col = p[first], nrm[first], col[first]
        made = np.clip(np.round(col[:, 3] * 255), 0, len(MADE) - 1); col = col[:, :3]; v = light(p, nrm, f) if name.endswith('solid') else np.ones(len(p))
        q = np.zeros((len(p), 4), '<i2'); q[:, :3] = np.round(p * STEP); q[:, 3] = made
        rgb = col * (.25 + .75 * v)[:, None]; srgb = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * np.maximum(rgb, 1e-9) ** (1 / 2.4) - .055)
        c = np.full((len(p), 4), 255, 'u1'); c[:, :3] = np.clip(np.round(srgb * 255), 0, 255)
        assert np.abs(p * STEP).max() < 32767
        group, kind = name.split('_')
        for k in range(0, len(f), 20000):   # a point's number has to fit in 16 bits
            used, g = np.unique(f[k:k + 20000], return_inverse=True); head.append({'group': group.lower(), 'kind': kind, 'points': len(used), 'corners': g.size})
            body += q[used].tobytes() + c[used].tobytes() + g.reshape(-1).astype('<u2').tobytes() + (b'\0\0' if g.size % 2 else b'')
    h = json.dumps({'step': STEP, 'parts': head}).encode(); h += b' ' * (-len(h) % 4)
    out = gzip.compress(struct.pack('<I', len(h)) + h + body, 9, mtime=0); open(f'{sys.argv[2]}/{key}.bin', 'wb').write(out); print(key, len(out), 'bytes')
for key, parts in arenas.items(): pack(key, parts)

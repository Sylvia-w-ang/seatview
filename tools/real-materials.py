"""Prepares photographed materials and light for the site, from Poly Haven's public-domain (CC0) library.
  pip install numpy opencv-python-headless
  python tools/real-materials.py textures/ sky.hdr city.hdr public/real
textures/ holds NAME_diff.jpg, NAME_nor_gl.jpg, NAME_rough.jpg and NAME_ao.jpg (the 1k versions).
Writes one picture of colour and one of relief per material, the sky you see, and the light and reflections of a real city square."""
import gzip, os, sys
import cv2, numpy as np
src, sky, city, out = sys.argv[1:]; os.makedirs(out, exist_ok=True)
NAMES = ['red_brick', 'concrete_wall_008', 'concrete_pavement', 'beige_wall_001', 'corrugated_iron_02', 'rust_coarse_01', 'concrete_floor_worn_001', 'clean_asphalt', 'leafy_grass', 'smooth_concrete_floor', 'ash_veneer']
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)
read = lambda n, k: cv2.imread(f'{src}/{n}_{k}.jpg') if os.path.exists(f'{src}/{n}_{k}.jpg') else None
SMALL = {1, 3, 5, 6, 7, 8, 9, 10}   # these have no fine pattern, so half the size will do
def webp(n, x, q):
    if n[1:].isdigit() and int(n[1:]) in SMALL: x = cv2.resize(x.astype('f4'), (512, 512), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{out}/{n}.webp', np.clip(np.round(x), 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, q])
def soft(x, s): p = 256; return cv2.GaussianBlur(cv2.copyMakeBorder(x, p, p, p, p, cv2.BORDER_WRAP), (0, 0), s)[p:-p, p:-p]
for i, n in enumerate(NAMES):
    c = lin(read(n, 'diff') / 255).astype('f4'); ao = read(n, 'ao'); c *= (ao / 255.) ** .7 if ao is not None else 1
    if n != 'smooth_concrete_floor': c /= soft(c, 90) ** .8   # the site paints its own large stains, so the pattern does not show its repeats
    grey = c.mean(2, keepdims=True); c = c / c.mean((0, 1)); grey = grey / grey.mean(); c = grey + (c - grey) * .6
    webp(f'c{i}', srgb(np.clip(c * .35, 0, 1)) * 255, 74)   # how much lighter or darker than average, times .35
    nor, r = read(n, 'nor_gl'), read(n, 'rough'); r = r[..., 0] if r is not None else np.full(nor.shape[:2], 205, 'u1')
    webp(f'n{i}', np.dstack([r, nor[..., 1], nor[..., 2]]), 76)   # red and green: relief, blue: roughness
aces = lambda x: np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1)
h = cv2.imread(sky, -1); H, W = h.shape[:2]; y, x = np.unravel_index(h[..., 1].argmax(), (H, W)); s = srgb(aces(h * .26 / np.median(h[:H // 2]))) * 255
up = np.arange(H, dtype='f4'); e = 90 - up / H * 180; e = np.where(e > 0, 7.5 + e * (82.5 / 90), 7.5); my = np.repeat(((90 - e) / 180 * H)[:, None], W, 1).astype('f4'); s = cv2.remap(s.astype('f4'), np.repeat(np.arange(W, dtype='f4')[None], H, 0), my, cv2.INTER_CUBIC)   # clouds down to the horizon, without the haze below them
rim = s[int(H * .47):int(H * .5)].mean((0, 1)); k = np.clip((np.arange(H) / H - .472) / .03, 0, 1)[:, None, None]; webp('sky', s * (1 - k) + rim * k, 88)
print('sun at', x / W, 90 - y / H * 180, 'rim', [int(v) for v in rim[::-1]])
c = cv2.resize(cv2.imread(city, -1), (512, 256), interpolation=cv2.INTER_AREA); c = np.minimum(c / np.median(c[:100]), 6) # the sun is a light of its own
m = np.maximum(c.max(2), 1e-6); e = np.ceil(np.log2(m)); q = np.dstack([np.clip(np.round(c[..., ::-1] / 2 ** e[..., None] * 127) * 2, 0, 255), e + 128]).astype('u1')
open(f'{out}/light.bin', 'wb').write(gzip.compress(q.transpose(2, 0, 1).tobytes(), 9, mtime=0))
print({f: os.path.getsize(f'{out}/{f}') // 1024 for f in sorted(os.listdir(out))})

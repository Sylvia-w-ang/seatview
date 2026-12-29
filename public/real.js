// Real materials and real light. The pictures in ./real are photographs of brick, concrete, stone, metal and grass, a photographed
// sky, and the light of a real city square, all from Poly Haven (public domain), prepared by tools/real-materials.py.
import * as T from './vendor/three.module.min.js';

export const BRICK = 0, CAST = 1, STONE = 2, PANEL = 3, RIB = 4, RUST = 5, ROOF = 6, ASPHALT = 7, GRASS = 8, STAIN = 9, WOOD = 10, CITY = 11;
const LAYERS = 11, RIM = [158, 172, 193]; // the colour of the sky at the horizon, which far things fade into

// Until the pictures arrive (or if they never do) every material is plain, without grain or relief
const layers = (size, fill, srgb) => { const d = new Uint8Array(size * size * 4 * LAYERS); for (let i = 0; i < d.length; i++) d[i] = fill[i % 4]; const t = new T.DataArrayTexture(d, size, size, LAYERS); t.format = T.RGBAFormat; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
const shared = { tC: { value: layers(1, [160, 160, 160, 255], true) }, tN: { value: layers(1, [128, 128, 200, 255]) } };
/** The light and the sky, once loaded. */
export const real = { ready: false, light: null, sky: null, haze: new T.Color().setRGB(...RIM.map(v => v / 255), T.SRGBColorSpace) };

/** A phone or tablet: smaller pictures, fewer leaves. */
export const small = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
let loading;
/** Fetches the photographs, once for the whole visit. Never fails: on a slow line the plain materials stay. */
export const fetchReal = () => loading ||= (async () => {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000), get = async n => { const r = await fetch(new URL(`./real/${n}`, import.meta.url), { signal: stop.signal }); if (!r.ok) throw new Error(n); return r; };
  const S = small ? 512 : 1024;
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d', { willReadFrequently: true });
  const C = layers(S, [160, 160, 160, 255], true), N = layers(S, [128, 128, 200, 255]);
  const fill = async (tex, name, i) => { const pic = await createImageBitmap(await (await get(`${name}${i}.webp`)).blob()); x.drawImage(pic, 0, 0, S, S); pic.close(); tex.image.data.set(x.getImageData(0, 0, S, S).data, i * S * S * 4); };
  const light = async () => { const d = new Uint8Array(await new Response((await get('light.bin')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), W = 512, H = 256, n = W * H, out = new Uint16Array(n * 4), half = T.DataUtils.toHalfFloat;
    for (let i = 0; i < n; i++) { const k = 2 ** (d[n * 3 + i] - 128) / 255, o = ((H - 1 - (i / W | 0)) * W + i % W) * 4; out[o] = half(d[i] * k); out[o + 1] = half(d[n + i] * k); out[o + 2] = half(d[n * 2 + i] * k); out[o + 3] = 15360; }
    const t = new T.DataTexture(out, W, H, T.RGBAFormat, T.HalfFloatType); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.LinearSRGBColorSpace; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
  const sky = async () => { const pic = await createImageBitmap(await (await get('sky.webp')).blob(), { imageOrientation: 'flipY' }), t = new T.Texture(pic); t.flipY = false; t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; };
  try {
    const [l, s] = await Promise.all([light(), sky(), ...Array.from({ length: LAYERS }, (_, i) => [fill(C, 'c', i), fill(N, 'n', i)]).flat()]);
    shared.tC.value = C; shared.tN.value = N; Object.assign(real, { light: l, sky: s, ready: true });
  } catch (x) { console.warn('Plain materials:', x.message); } finally { clearTimeout(t); }
})();

/** Times a small heavy drawing, once. A slow computer gets the same photographs with less relief, weather and reflection. */
export const power = { weak: null };
export function measure(r) {
  if (power.weak !== null) return power.weak;
  const m = new T.ShaderMaterial({ vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; void main() { vec3 p = vec3(u, 1.); for (int i = 0; i < 60; i++) p = abs(sin(p.yzx * 1.7 + float(i))) + p * .1; gl_FragColor = vec4(p, 1.); }' });
  const t = new T.WebGLRenderTarget(256, 256), s = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), m), c = new T.Camera(), px = new Uint8Array(4); q.frustumCulled = false; s.add(q); r.setRenderTarget(t);
  const go = () => { const at = performance.now(); r.render(s, c); r.readRenderTargetPixels(t, 0, 0, 1, 1, px); return performance.now() - at; };
  go(); power.ms = Math.min(go(), go(), go()); r.setRenderTarget(null); t.dispose(); m.dispose(); q.geometry.dispose(); return power.weak = power.ms > 5;
}

const VERT = `
#ifdef MADE
attribute float made;
varying float vMade;
#endif
varying vec3 vP; varying vec3 vN;
#ifdef HOME
attribute vec2 home;
#endif`;
const FRAG = `
uniform highp sampler2DArray tC; uniform highp sampler2DArray tN;
#ifdef MADE
varying float vMade;
#endif
#ifdef SITE
uniform sampler2D site; uniform vec3 siteAt;
#endif
varying vec3 vP; varying vec3 vN;
float rGrain = 1.; vec3 rBump = vec3(0.); float rMetal = 0.; vec3 rRoom = vec3(0.); vec3 wT, wB;
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
const vec4 LOOKS[12] = vec4[12]( // metres per picture, relief, roughness, shine as metal
  vec4(2.3, 1.1, 1., 0.), vec4(3.2, .9, 1., 0.), vec4(3.6, 1., .95, 0.), vec4(2.6, .25, .62, .08), vec4(3.4, .9, .8, .35), vec4(4.5, 1., 1., 0.),
  vec4(6., .7, 1.25, 0.), vec4(5., 1., 1.1, 0.), vec4(4., 1.4, 1.2, 0.), vec4(9., .5, 1., 0.), vec4(1.6, .4, .5, 0.), vec4(3.2, .5, 1., 0.));
void face(vec3 n) { if (abs(n.y) > .75) { wT = vec3(1., 0., 0.); wB = vec3(0., 0., -1.); } else { wT = normalize(vec3(n.z, 0., -n.x)); wB = normalize(cross(n, wT)); if (wB.y < 0.) wB = -wB; } }
vec2 flat2(vec3 p, float m) { return vec2(dot(p, wT), -dot(p, wB)) / m; }
/** Colour (as a share of the average), relief and roughness of one material at this spot. */
vec3 stuff(int k, vec3 p, float shareOf) { vec4 L = LOOKS[k]; vec2 uv = flat2(p, L.x); float layer = k == 11 ? 1. : float(k);
  vec3 c = texture(tC, vec3(uv, layer)).rgb / .35, r;
  #ifdef WEAK
    rGrain += (min(.8 * L.z, 1.) - 1.) * shareOf; rMetal += L.w * shareOf; return c;
  #endif
  r = texture(tN, vec3(uv, layer)).rgb; vec2 b = (r.xy * 2. - 1. - .004) * L.y; rBump += (wT * b.x + wB * b.y) * shareOf; rGrain += (clamp(r.z * L.z, .05, 1.) - 1.) * shareOf; rMetal += L.w * shareOf; return c; }
float stain(vec2 uv) { return dot(texture(tC, vec3(uv, 9.)).rgb, vec3(1. / 1.05)); }
/** Weather: large pale and dark patches, streaks running down walls, dirt splashed up from the street. */
float weather(int k, vec3 p, bool wall) { float big = stain(flat2(p, 61.)), mid = stain(flat2(p, 17.) + .37), a = k == 6 ? .5 : k == 3 || k == 4 ? .16 : k == 5 ? .45 : .3;
  if (k == 10) return 1.;
  #ifdef WEAK
    return wall ? mix(.8, 1., smoothstep(0., 5., p.y)) : 1.;
  #endif
  float w = mix(1., big * .6 + mid * .4, a); if (wall) { float run = stain(vec2(dot(p, wT) / 7., p.y / 95.)); w *= mix(1., run, k == 3 || k == 4 ? .14 : .22) * mix(.8, 1., smoothstep(0., 5., p.y)); } return clamp(w, .45, 1.35); }
/** A room behind a window: look along the ray to the wall, floor or ceiling it meets. */
vec3 room(vec3 p, vec3 n, float on, vec3 lamp) {
  #ifdef WEAK
    return vec3(.03) + lamp * step(.8, hash(vec3(floor(vec2(dot(p, wT) / 6., p.y / 3.7)), 3.))) * .08;
  #endif
  vec3 S = vec3(6., 3.7, 7.), q = vec3(dot(p, wT), p.y, 0.), d = normalize(p - cameraPosition); vec3 r = vec3(dot(d, wT), d.y, max(.05, -dot(d, n)));
  vec2 id = floor(q.xy / S.xy); vec3 f = vec3(fract(q.xy / S.xy) * S.xy, 0.), t = vec3((r.x > 0. ? S.x - f.x : -f.x) / (abs(r.x) < 1e-4 ? 1e-4 : r.x), (r.y > 0. ? S.y - f.y : -f.y) / (abs(r.y) < 1e-4 ? 1e-4 : r.y), S.z / r.z); float m = min(t.x, min(t.y, t.z)); vec3 h = f + r * m;
  float who = hash(vec3(id, 3.)), deep = exp(-h.z * .42); vec3 c = m == t.y ? (r.y > 0. ? vec3(.62) : vec3(.2, .18, .16)) : m == t.z ? mix(vec3(.42, .4, .37), vec3(.3, .24, .18), who) : vec3(.36, .35, .33);
  float tube = m == t.y && r.y > 0. ? step(abs(fract(h.x / 2.) - .5), .12) * step(abs(fract(h.z / 2.4) - .5), .36) : 0.; float lit = max(on, step(.8, who) * .5);
  return c * (deep * .34 + lit * .3 * lamp) + tube * lamp * (lit * 1.5 + .04); }`;
const COLOR = `
vec3 wn = normalize(vN); if (dot(wn, cameraPosition - vP) < 0.) wn = -wn; face(wn);
#ifdef GLASS
  vec3 tint = diffuseColor.rgb; float gray = dot(tint, vec3(.3, .6, .1)); tint = mix(vec3(gray), tint, .45) / max(gray, .02);
  if (abs(wn.y) > .7) { rRoom = GLASS == 2 ? vColor.rgb * 1.5 : vec3(.03); }
  else if (GLASS == 2 && vColor.b > vColor.r) rRoom = vColor.rgb * 1.1; // a light board, not a window
  else { rRoom = room(vP, wn, GLASS == 2 ? 1. : 0., vec3(1., .8, .56)) * mix(vec3(1.), tint, .6) * .62;
    vec3 pane = vec3(floor(dot(vP, wT) / 2.), floor(vP.y / 3.7), 1.); rBump = (wT * (hash(pane) - .5) + wB * (hash(pane + 7.) - .5)) * .06 + wB * .42; } // each pane sits a little differently, and the whole wall catches the town opposite
  diffuseColor.rgb = mix(vec3(.4, .47, .54), tint * .45, .4); rMetal = 1.; rGrain = .04;
#else
  #ifdef MADE
    int k = int(vMade + .5);
  #else
    int k = KIND;
  #endif
  rGrain = 1.; vec3 grain;
  #ifdef SITE
    vec2 q = (vP.xz - siteAt.xy) / siteAt.z; vec3 m; // paved, planted, painted
    if (max(abs(q.x), abs(q.y)) < .5) m = texture2D(site, vec2(q.x + .5, .5 - q.y)).rgb;
    else { vec2 b = abs(fract((vP.xz - siteAt.xy - siteAt.z * .5) / vec2(130., 95.)) - .5) * vec2(130., 95.); float side = min(65. - b.x, 47.5 - b.y); float w = fwidth(side) * .7; vec2 id = floor((vP.xz - siteAt.xy - siteAt.z * .5) / vec2(130., 95.)); float g = step(.45, hash(vec3(id, 5.)));
      m.x = smoothstep(9. - w, 9. + w, side) * (1. - smoothstep(12.5 - w, 12.5 + w, side) * g); m.y = smoothstep(12.5 - w, 12.5 + w, side) * g; m.z = (1. - smoothstep(.12, .12 + w, abs(side - .3))) * step(.5, fract((vP.x + vP.z) / 9.)) * clamp(.4 / max(w, .4), 0., 1.) * .7; }
    float a = clamp(1. - m.x - m.y, 0., 1.); rGrain = 1.;
    vec3 ca = vec3(.082, .083, .088) * stuff(7, vP, a), cp = vec3(.27, .25, .225) * stuff(2, vP * .7, m.x), cg = vec3(.075, .105, .032) * stuff(8, vP, m.y);
    { vec2 j = abs(fract(vP.xz / 7.) - .5) * 7., w = fwidth(vP.xz); float line = max(smoothstep(.09 + w.x, .09, j.x) * min(1., .18 / w.x), smoothstep(.09 + w.y, .09, j.y) * min(1., .18 / w.y)); cp *= 1. - .4 * line; vec2 slab = floor(vP.xz / 7. + .5); cp *= .88 + .24 * hash(vec3(slab, 2.)); }
    grain = ca * a + cp * m.x + cg * m.y; grain = mix(grain, vec3(.5) * (.7 + .3 * grain.r / max(ca.r, .01)), m.z * a * (.3 + .45 * stain(vP.xz / 11.))); k = 7; diffuseColor.rgb = grain * mix(1., stain(vP.xz / 83.) * .55 + stain(vP.zx / 23.) * .45, .55); { float wet = max(abs(q.x), abs(q.y)) < .5 ? smoothstep(.3, .7, min(m.x, m.z)) : 0.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018, .05, .062), wet); rGrain = mix(rGrain, .12, wet); }
  #else
    grain = stuff(k, vP, 1.); if (k == 5) grain = mix(vec3(dot(grain, vec3(.333))), grain, 1.3);
    diffuseColor.rgb *= grain * weather(k, vP, abs(wn.y) < .75);
    #ifndef WEAK
    if (k == 3) { vec3 o = texture(tN, vec3(flat2(vP, 5.3), 1.)).rgb; rBump += (wT * (o.x - .5) + wB * (o.y - .5)) * .12; }
    #endif
    #ifdef TOWN
      vec2 away = normalize(cameraPosition.xz + .001); 
      #ifndef HOME
        if (dot(vP.xz, away) > 150.) discard; // never stand between you and the arena
      #endif
      if (k == 11) { vec2 c = vec2(dot(vP, wT) / 3.3, vP.y / 3.6), f = fract(c), e = fwidth(c); float in_ = smoothstep(.2 - e.x, .2 + e.x, f.x) * smoothstep(.84 + e.x, .84 - e.x, f.x) * smoothstep(.26 - e.y, .26 + e.y, f.y) * smoothstep(.84 + e.y, .84 - e.y, f.y); in_ = mix(in_, .33, clamp(max(e.x, e.y) * 1.4 - .5, 0., 1.)); if (hash(vColor.rgb * 41.) > .6) in_ = max(in_, smoothstep(.3 - e.y, .3 + e.y, f.y) * smoothstep(.82 + e.y, .82 - e.y, f.y) * .8); float w = hash(vec3(floor(c), 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07, .09, .115) * (.5 + w), in_); rGrain = mix(rGrain, .1, in_); rBump *= 1. - in_; }
    #endif
  #endif
#endif`;

/** A material made of something real. kind: one of the names above, or left out when every face says so itself. glass: 1 for windows, 2 with the lights on. */
export function made({ kind, glass, site, town, home, ...o } = {}) {
  const m = glass ? new T.MeshStandardMaterial({ envMapIntensity: 2.3, side: T.DoubleSide, ...o }) : new T.MeshStandardMaterial({ side: T.DoubleSide, ...o });
  m.defines = { ...m.defines, ...(power.weak && { WEAK: 1 }), ...(glass ? { GLASS: glass } : kind === undefined ? { MADE: 1 } : { KIND: kind }), ...(site && { SITE: 1 }), ...(town && { TOWN: 1 }), ...(home && { HOME: 1 }) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, site && { site: { value: site.map }, siteAt: { value: site.at } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT).replace('#include <begin_vertex>', `#include <begin_vertex>
      vP = (modelMatrix * vec4(transformed, 1.)).xyz; vN = mat3(modelMatrix) * normal;
      #ifdef MADE
        vMade = made;
      #endif
      #ifdef HOME // a building between you and the arena folds away
        { vec2 to = normalize(cameraPosition.xz + .001); if (dot(home, to) > 8. && abs(dot(home, vec2(-to.y, to.x))) < 60. + dot(home, to) * .75) transformed = vec3(0., -900., 0.); }
      #endif`);
    const put = (at, code) => { s.fragmentShader = s.fragmentShader.replace(at, at + '\n' + code); };
    put('#include <common>', FRAG); put('#include <color_fragment>', COLOR);
    put('#include <roughnessmap_fragment>', 'roughnessFactor = clamp(rGrain, .03, 1.);'); put('#include <metalnessmap_fragment>', 'metalnessFactor = rMetal;');
    put('#include <normal_fragment_maps>', 'normal = normalize(normal + mat3(viewMatrix) * rBump);'); put('#include <emissivemap_fragment>', 'totalEmissiveRadiance += rRoom;');
  };
  return m;
}

const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const merge = (parts) => { const p = [], n = [], c = [], k = []; for (const [geo, color, kind] of parts) { const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, q = new T.Color(color); for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); c.push(q.r, q.g, q.b); k.push(typeof kind === 'function' ? kind(N.getY(i)) : kind); } }
  const b = new T.BufferGeometry(); for (const [name, a, w] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['made', k, 1]]) b.setAttribute(name, new T.Float32BufferAttribute(a, w)); return b; };

/** What an arena stands in: a paved square, lawns with trees, car parks, and streets of plain buildings fading into the haze. */
export function surroundings(to, { pts, cx, cz, front = 90, town: map_, grade = 0, hole }) {
  const g = new T.Group(); g.position.y = grade; to.add(g);
  const S = map_ ? 600 : 440, px = 2048, cv = document.createElement('canvas'); cv.width = cv.height = px; const x = cv.getContext('2d', { willReadFrequently: true }), k = px / S; x.fillStyle = map_ ? '#f00' : '#000'; x.fillRect(0, 0, px, px); x.translate(px / 2, px / 2); x.scale(k, k); if (map_) cx = cz = 0;
  const f = front * Math.PI / 180, ring = (w, color) => { x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a - cx, b - cz)); x.closePath(); x.lineJoin = 'round'; x.lineWidth = w * 2; x.strokeStyle = x.fillStyle = color; x.stroke(); x.fill(); };
  if (map_) { // the real streets, parks, car parks and water
    const line = (p, from = 0) => { x.beginPath(); for (let i = from; i < p.length; i += 2) x[i > from ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); }, area = (p, c) => { line(p); x.closePath(); x.fillStyle = c; x.fill(); };
    for (const p of map_.g) area(p, '#0f0');
    for (const p of map_.p) { area(p, '#000'); x.save(); x.clip(); x.fillStyle = '#00f'; const lo = [0, 1].map(i => Math.min(...p.filter((_, j) => j % 2 === i))), hi = [0, 1].map(i => Math.max(...p.filter((_, j) => j % 2 === i))); for (let v = lo[1] + 6; v < hi[1] + 6; v += 17.5) { for (let u = lo[0]; u < hi[0]; u += 2.75) x.fillRect(u - .07, v - 5.4, .14, 10.8); x.fillRect(lo[0], v - .07, hi[0] - lo[0], .14); } x.restore(); }
    x.lineCap = x.lineJoin = 'round'; for (const p of map_.r) { line(p, 1); x.lineWidth = p[0]; x.strokeStyle = '#000'; x.stroke(); }
    x.lineCap = 'butt'; x.setLineDash([3, 6]); for (const p of map_.r) if (p[0] > 8) { line(p, 1); x.lineWidth = .16; x.strokeStyle = '#00f'; x.stroke(); if (p[0] > 12) for (const d of [-3.4, 3.4]) { x.save(); x.lineWidth = .14; x.translate(d * .7, d * .7); line(p, 1); x.stroke(); x.restore(); } } x.setLineDash([]);
    for (const p of map_.s) area(p, '#f00'); for (const p of map_.w) area(p, '#f0f'); ring(5, '#f00'); for (const p of map_.b) { line(p, 1); x.closePath(); x.fillStyle = '#000'; x.fill(); }
  } else {
    x.fillStyle = '#00f'; for (let row = -200; row < 205; row += 17.5) { for (let i = -206; i <= 206; i += 2.75) x.fillRect(i - .07, row - 5.4, .14, 10.8); x.fillRect(-206, row - .07, 412, .14); } // bays for cars
    x.fillStyle = '#0f0'; for (let row = -191.2; row < 205; row += 52.5) for (let i = -206; i < 200; i += 68.7) x.fillRect(i, row - 1.6, 20, 3.2);
    x.fillStyle = '#000'; for (const i of [-138, 0, 138]) { x.fillRect(i - 5, -220, 10, 440); }
    x.strokeStyle = '#f00'; x.lineWidth = 7; x.strokeRect(-216.5, -216.5, 433, 433);
    ring(44, '#000'); ring(33, '#f00'); ring(29, '#0f0'); ring(17, '#f00'); // paving, a lawn all round, and paving again; then paths out from the doors
    x.strokeStyle = '#f00'; for (let i = 0; i < 12; i++) { const a = f + i * Math.PI / 6; x.lineWidth = i ? 7 : 46; const R = pts.reduce((m, [u, v]) => Math.max(m, (u - cx) * Math.cos(a) + (v - cz) * Math.sin(a)), 0) + 31; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * R, Math.sin(a) * R); x.stroke(); }
  }
  const map = new T.CanvasTexture(cv); map.anisotropy = 16; map.colorSpace = T.NoColorSpace;
  const sheet = new T.Shape([[-4500, -4500], [4500, -4500], [4500, 4500], [-4500, 4500]].map(q => new T.Vector2(...q))); if (hole) sheet.holes.push(new T.Path(hole.map(([a, b]) => new T.Vector2(a - cx, cz - b)))); // the bowl is dug into the ground
  const ground = new T.Mesh(new T.ShapeGeometry(sheet), made({ kind: ASPHALT, site: { map, at: new T.Vector3(cx, cz, S) } })); ground.material.map_ = map; ground.rotation.x = -Math.PI / 2; ground.position.set(cx, -.06, cz); ground.receiveShadow = true; g.add(ground);
  const at = (a, b) => { const u = Math.round((a - cx + S / 2) * k), v = Math.round((b - cz + S / 2) * k); if (u < 0 || v < 0 || u >= px || v >= px) return 'road'; const d = pixels[(v * px + u) * 4], e = pixels[(v * px + u) * 4 + 1]; return d > 128 ? pixels[(v * px + u) * 4 + 2] > 128 ? 'water' : 'paved' : e > 128 ? 'lawn' : 'road'; }, pixels = x.getImageData(0, 0, px, px).data;

  // Trees: a trunk and a crown of a few hundred leaves, lit as a round whole
  const r = rnd(77), leaves = [], trunk = new T.CylinderGeometry(.12, .2, 3.4, 6).translate(0, 1.7, 0), p = [], n = [], c = []; for (let i = 0; i < (small || power.weak ? 380 : 1000); i++) { const u = r() * 2 - 1, a = r() * 6.283, w = Math.sqrt(1 - u * u), R = .62 + .38 * Math.sqrt(r()), lump = 1 + .22 * Math.sin(a * 3 + u * 4) + .12 * Math.sin(a * 7), d = [w * Math.cos(a), u, w * Math.sin(a)], o = [d[0] * 2.7 * R * lump, 5.7 + d[1] * 2.9 * R * lump, d[2] * 2.7 * R * lump], e = [r() - .5, r() - .5, r() - .5], q = [r() - .5, r() - .5, r() - .5], s = small || power.weak ? 1 : .62; for (const [i1, j1] of [[-1, -1], [1, -1], [0, 1]]) { p.push(...[0, 1, 2].map(t => o[t] + (e[t] * i1 + q[t] * j1) * s)); n.push(d[0], d[1] + .35, d[2]); const l = (.5 + .5 * R) * (.62 + .38 * (u * .5 + .5)) * (.8 + r() * .4); c.push(.15 * l, .215 * l, .06 * l); } }
  const T1 = trunk.toNonIndexed(), P = T1.attributes.position, N = T1.attributes.normal; for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); c.push(.06, .045, .034); }
  const tree = new T.BufferGeometry(); for (const [name, a] of [['position', p], ['normal', n], ['color', c]]) tree.setAttribute(name, new T.Float32BufferAttribute(a, 3));
  for (let i = 0; i < 900 && leaves.length < 120; i++) { const u = cx + (r() - .5) * 424, v = cz + (r() - .5) * 424; if (at(u, v) !== 'lawn' || leaves.some(q => Math.hypot(q[0] - u, q[1] - v) < 9)) continue; const turn = Math.atan2(v - cz, u - cx) - f; if (Math.cos(turn) > .86 && Math.hypot(u - cx, v - cz) < 150) continue; leaves.push([u, v]); }
  if (map_) { // a row of trees along the pavements
    for (const p of map_.r) if (p[0] > 7) for (let i = 1; i + 3 < p.length; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = [(p[i + 3] - p[i + 1]) / L, -(p[i + 2] - p[i]) / L]; for (let d = 6; d < L - 5; d += 13) for (const s of [1, -1]) { const u = p[i] + (p[i + 2] - p[i]) * d / L + n[0] * s * (p[0] / 2 + 2.2), v = p[i + 1] + (p[i + 3] - p[i + 1]) * d / L + n[1] * s * (p[0] / 2 + 2.2); if (leaves.length > (small || power.weak ? 130 : 420) || r() < .35 || at(u, v) !== 'paved' || at(u + 3, v) === 'road' && at(u - 3, v) === 'road' || pts.some(q => Math.hypot(q[0] - u, q[1] - v) < 9) || leaves.some(q => Math.hypot(q[0] - u, q[1] - v) < 8)) continue; if (Math.cos(Math.atan2(v, u) - f) > .9 && Math.hypot(u, v) < 125) continue; leaves.push([u, v]); } }
  } else for (let i = 0; i < (small || power.weak ? 120 : 260); i++) { const a = r() * 6.283, d = 250 + r() * 420; leaves.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d]); }
  const crowns = new T.InstancedMesh(tree, new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide }), leaves.length), M = new T.Matrix4(), Q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  leaves.forEach(([u, v], i) => { const s = .8 + r() * .5; crowns.setMatrixAt(i, M.compose(new T.Vector3(u, 0, v), Q.setFromAxisAngle(up, r() * 7), new T.Vector3(s, s * (.9 + r() * .25), s))); crowns.setColorAt(i, new T.Color().setRGB(.85 + r() * .4, .85 + r() * .25, .8 + r() * .3)); }); crowns.castShadow = crowns.receiveShadow = true; crowns.frustumCulled = false; g.add(crowns);

  // Lamp posts in the car parks
  const post = merge([[new T.CylinderGeometry(.09, .14, 11, 6).translate(0, 5.5, 0), '#8c9094', PANEL], [new T.BoxGeometry(2.6, .14, .4).translate(0, 11, 0), '#6d7174', PANEL]]), spots = []; for (let u = -190; u <= 190; u += 47.5) for (let v = -165; v <= 200; v += 52.5) if (at(cx + u, cz + v) === 'road') spots.push([cx + u, cz + v]);
  const lamps = new T.InstancedMesh(post, new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .4 }), spots.length); spots.forEach(([u, v], i) => lamps.setMatrixAt(i, M.makeTranslation(u, 0, v))); lamps.castShadow = true; g.add(lamps);

  // The buildings really there, as OpenStreetMap has their outlines and heights; their fronts are plain
  const near = map_?.b.length ? blocks(map_.b) : null;
  // Further off: ordinary blocks, none of them a real one
  const wall = ['#b9ac98', '#a9826a', '#8f5e4b', '#c9c4ba', '#9fa5a8', '#8b8378', '#d2cabb', '#7d8a92', '#a39c92'], parts = []; for (let i = -8; i <= 8; i++) for (let j = -11; j <= 11; j++) { const X = cx + S / 2 + (i + .5) * 130 - 130 * 2, Z = cz + S / 2 + (j + .5) * 95 - 95 * 2, far = Math.hypot(X - cx, Z - cz); if (Math.abs(X - cx) < (map_ ? 350 : 285) && Math.abs(Z - cz) < (map_ ? 340 : 268) || far > 1150) continue;
    for (const [a, b] of [[-27, -17], [27, -17], [-27, 17], [27, 17]]) { if (r() < .22) continue; const w = 26 + r() * 20, d = 18 + r() * 11, h = 6 + r() * 14 + (r() < .13 ? 20 + r() * 42 : 0), col = wall[Math.floor(r() * wall.length)], u = X + a + (r() - .5) * 6, v = Z + b + (r() - .5) * 3; parts.push([new T.BoxGeometry(w, h, d).translate(u, h / 2, v), col, y => Math.abs(y) > .5 ? ROOF : CITY], [new T.BoxGeometry(w + .5, .9, d + .5).translate(u, h + .3, v), '#a7a49d', y => y > .5 ? ROOF : CAST], [new T.BoxGeometry(5 + r() * 5, 2.6, 4 + r() * 3).translate(u + (r() - .5) * w * .5, h + 1.9, v + (r() - .5) * d * .4), '#9b9d9e', PANEL]); } }
  const all = merge(parts); all.setAttribute('home', new T.Float32BufferAttribute(new Float32Array(all.attributes.position.count * 2).fill(1e5), 2)); // never folded away
  if (near) for (const [name, a] of Object.entries(all.attributes)) { const v = new Float32Array(a.array.length + near[name].length); v.set(a.array); v.set(near[name], a.array.length); all.setAttribute(name, new T.BufferAttribute(v, a.itemSize)); } // one drawing for all of them
  const town = new T.Mesh(all, made({ vertexColors: true, town: true, home: true })); town.frustumCulled = false; town.receiveShadow = true; g.add(town);
  return ground;
}
/** Neighbouring buildings from their outlines: [height, x, z, x, z, ...]. */
function blocks(list) {
  const tone = ['#b9ac98', '#a9826a', '#8f5e4b', '#c9c4ba', '#9fa5a8', '#8b8378', '#d2cabb', '#7d8a92', '#a39c92', '#6f7f8c'], r = rnd(9), p = [], n = [], c = [], m = [], h = [];
  for (const [H, ...q] of list) {
    const o = []; for (let i = 0; i < q.length; i += 2) o.push(new T.Vector2(q[i], q[i + 1])); if (T.ShapeUtils.isClockWise(o)) o.reverse(); const col = new T.Color(tone[Math.floor(r() * tone.length)]), mid = o.reduce((s, v) => [s[0] + v.x / o.length, s[1] + v.y / o.length], [0, 0]), top = new T.Color('#a7a49d'), y1 = H + r() * .8;
    const face = (P, N, k, C_) => { for (const v of P) { p.push(...v); n.push(...N); c.push(C_.r, C_.g, C_.b); m.push(k); h.push(...mid); } };
    o.forEach((a, i) => { const b = o[(i + 1) % o.length], L = a.distanceTo(b); if (L < .1) return; const A = [a.x, 0, a.y], B = [b.x, 0, b.y], D = [b.x, y1, b.y], E = [a.x, y1, a.y]; face([A, D, B, A, E, D], [(b.y - a.y) / L, 0, -(b.x - a.x) / L], CITY, col); });
    for (const t of T.ShapeUtils.triangulateShape(o, [])) face([...t].reverse().map(i => [o[i].x, y1, o[i].y]), [0, 1, 0], ROOF, top);
  }
  return { position: p, normal: n, color: c, made: m, home: h };
}

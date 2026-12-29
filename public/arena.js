// The NBA arenas in detail: the building outside (building) and everything inside except the stands and seats (interior).
import * as T from './vendor/three.module.min.js';
import { C, add, box, lam, glow, join, at, canvasTex, fit, outline, roofY, beams } from './scene.js';
import { LOOKS } from './looks.js';
import { made, surroundings, CAST, GRASS, ROOF, WOOD } from './real.js';

const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const shade = (c, k) => '#' + C(c).multiplyScalar(k).getHexString();
const inkOn = c => C(c).getHSL({}).l > .55 ? '#17111a' : '#fff';
const repeat = t => { t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
const std = (map, o = {}) => new T.MeshStandardMaterial({ map, roughness: .75, metalness: 0, side: T.DoubleSide, ...o });
const mesh = (g, pos, uv, mat) => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); b.computeVertexNormals(); const m = new T.Mesh(b, mat); g.add(m); return m; };
const inside = ([x, z], p) => { let c = false; p.forEach(([a, b], i) => { const [d, e] = p.at(i - 1); if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; }); return c; };

/** One 8 x 8 m tile of wall. Returns the picture and, for lit windows, a second picture of what glows after dark. */
function wallTile(kind, color) {
  const S = 512, m = S / 8, r = rnd(kind.length * 977 + 13), lit = document.createElement('canvas'); lit.width = lit.height = S; const l = lit.getContext('2d'); l.fillStyle = '#000'; l.fillRect(0, 0, S, S);
  const pane = (x, X, Y, w, h, warm = .55) => { const g = x.createLinearGradient(X, Y, X + w * .4, Y + h), k = .85 + r() * .12; g.addColorStop(0, shade(kind === 'glass' ? color : '#6f8c99', k * 1.15)); g.addColorStop(1, shade(kind === 'glass' ? color : '#6f8c99', k * .62)); x.fillStyle = g; x.fillRect(X, Y, w, h); const f = l.createLinearGradient(0, Y, 0, Y + h), v = warm * (.8 + r() * .2); f.addColorStop(0, `rgba(255,186,104,${v * .42})`); f.addColorStop(1, `rgba(255,196,120,${v * .66})`); l.fillStyle = f; l.fillRect(X, Y, w, h); };
  const map = repeat(canvasTex(S, S, x => {
    x.fillStyle = color; x.fillRect(0, 0, S, S);
    const bricks = () => { for (let j = 0; j < 32; j++) for (let i = -1; i < 16; i++) { x.fillStyle = shade(color, .82 + r() * .34); x.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14); } x.globalAlpha = .1; x.fillStyle = '#000'; x.fillRect(0, 0, S, 10); x.globalAlpha = 1; };
    const slabs = (w, h) => { for (let Y = 0; Y < S; Y += h) for (let X = 0; X < S; X += w) { x.fillStyle = shade(color, .93 + r() * .12); x.fillRect(X + 1.5, Y + 1.5, w - 3, h - 3); } };
    if (kind === 'glass') { for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) pane(x, i * 128, j * 256, 128, 256, 1.15); x.fillStyle = '#4a535b'; for (let i = 0; i <= 4; i++) x.fillRect(i * 128 - 3, 0, 6, S); for (let j = 0; j <= 2; j++) x.fillRect(0, j * 256 - 8, S, 16); x.fillStyle = '#c9d0d5'; for (let j = 0; j <= 2; j++) x.fillRect(0, j * 256 - 8, S, 4); for (const Y of [0, 256]) { l.fillStyle = '#000'; l.fillRect(0, Y, S, 9); l.fillRect(0, Y + 247, S, 9); } for (let i = 0; i <= 4; i++) l.fillRect(i * 128 - 3, 0, 6, S); }
    if (kind === 'brick') bricks();
    if (kind === 'precast') slabs(128, 128);
    if (kind === 'windows') { slabs(256, 64); for (const X of [48, 304]) { x.fillStyle = shade(color, .7); x.fillRect(X - 10, 60, 180, 392); for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) pane(x, X + i * 82, 70 + j * 76, 76, 70, .7); } }
    if (kind === 'arches') { /^#(a0|99)/.test(color) ? bricks() : slabs(128, 64); const arch = (c, k) => { c.beginPath(); c.arc(256, 210, 170 + k, Math.PI, 0); c.lineTo(426 + k, 500); c.lineTo(86 - k, 500); c.closePath(); };
      x.fillStyle = shade('#e3d5b8', .95); arch(x, 22); x.fill(); x.save(); arch(x, 0); x.clip(); l.save(); arch(l, 0); l.clip(); for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) pane(x, 86 + i * 68, 36 + j * 68, 68, 68, .75); x.fillStyle = '#3d4a4a'; for (let i = 1; i < 5; i++) x.fillRect(84 + i * 68, 0, 5, S); for (let j = 1; j < 7; j++) x.fillRect(0, 34 + j * 68, S, 5); x.restore(); l.restore(); }
    if (kind === 'metal') { for (let i = 0; i < 16; i++) { const g = x.createLinearGradient(i * 32, 0, i * 32 + 32, 0); g.addColorStop(0, shade(color, .72)); g.addColorStop(.15, shade(color, 1.12)); g.addColorStop(1, shade(color, .95)); x.fillStyle = g; x.fillRect(i * 32, 0, 32, S); } }
    if (kind === 'louvre') { for (let j = 0; j < 8; j++) { const g = x.createLinearGradient(0, j * 64, 0, j * 64 + 64); g.addColorStop(0, shade(color, 1.05)); g.addColorStop(.72, shade(color, .92)); g.addColorStop(.8, shade(color, .4)); g.addColorStop(1, shade(color, .5)); x.fillStyle = g; x.fillRect(0, j * 64, S, 64); if (r() < .8) { l.fillStyle = 'rgba(255,214,150,.35)'; l.fillRect(0, j * 64 + 50, S, 10); } } }
    if (kind === 'pilaster') { slabs(512, 128); for (let i = 0; i < 4; i++) { const g = x.createLinearGradient(i * 128, 0, i * 128 + 128, 0); g.addColorStop(0, shade(color, .5)); g.addColorStop(.18, shade(color, .62)); g.addColorStop(.22, shade(color, 1.15)); g.addColorStop(.85, shade(color, 1)); g.addColorStop(1, shade(color, .55)); x.fillStyle = g; x.fillRect(i * 128, 0, 128, S); } }
    if (kind === 'fins') { for (let i = 0; i < 4; i++) { pane(x, i * 128, 0, 128, S, .8); const g = x.createLinearGradient(i * 128, 0, i * 128 + 60, 0); g.addColorStop(0, shade(color, .8)); g.addColorStop(.5, '#fff'); g.addColorStop(1, shade(color, .62)); x.fillStyle = g; x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128 + 78, 0); x.lineTo(i * 128 + 40, S); x.lineTo(i * 128, S); x.fill(); l.fillStyle = '#000'; l.beginPath(); l.moveTo(i * 128, 0); l.lineTo(i * 128 + 78, 0); l.lineTo(i * 128 + 40, S); l.lineTo(i * 128, S); l.fill(); } }
    if (kind === 'rust') { x.fillStyle = '#2b1a10'; x.fillRect(0, 0, S, S); x.save(); x.scale(1.255, 2); for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) { const X = i * 102 + (j % 2) * 51, Y = j * 64; x.fillStyle = shade(color, .78 + r() * .42); x.beginPath(); x.moveTo(X + 6, Y + 10); x.lineTo(X + 78, Y + 3); x.lineTo(X + 98, Y + 30); x.lineTo(X + 92, Y + 58); x.lineTo(X + 18, Y + 61); x.lineTo(X + 2, Y + 36); x.fill(); if (r() < .35) { l.fillStyle = 'rgba(255,170,80,.35)'; l.fillRect((X + 94) * 1.255, Y * 2 + 16, 10, 96); } } x.restore(); }
    if (kind === 'diamond') { for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) for (const up of [0, 1]) { const X = i * 128 + (j % 2) * 64, Y = j * 128, k = r(); x.fillStyle = shade(color, k < .22 ? .5 : .84 + r() * .2); x.beginPath(); if (up) { x.moveTo(X + 64, Y); x.lineTo(X + 128, Y + 128); x.lineTo(X, Y + 128); } else { x.moveTo(X + 64, Y); x.lineTo(X + 192, Y); x.lineTo(X + 128, Y + 128); } x.closePath(); x.fill(); x.strokeStyle = '#8c979e'; x.lineWidth = 5; x.stroke(); if (k < .4) { l.fillStyle = k < .2 ? 'rgba(150,190,255,.55)' : 'rgba(255,225,190,.4)'; l.fill(new Path2D(up ? `M${X + 64} ${Y}L${X + 128} ${Y + 128}L${X} ${Y + 128}Z` : `M${X + 64} ${Y}L${X + 192} ${Y}L${X + 128} ${Y + 128}Z`)); } } }
    if (kind === 'leaf') { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = shade(color, .9 + r() * .13); x.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); } x.fillStyle = shade(color, .5); for (let i = 0; i < 700; i++) { const X = r() * S, Y = r() * S, d = Math.sin(X / 60) * Math.cos(Y / 75); if (d > -.2) { x.beginPath(); x.ellipse(X, Y, 3 + d * 5, 2 + d * 3, .7, 0, 7); x.fill(); } } }
  }));
  const e = new T.CanvasTexture(lit); e.colorSpace = T.SRGBColorSpace; repeat(e); return { map, glows: e };
}
const wallMat = (kind, color) => { const { map, glows } = wallTile(kind, color), shiny = /glass|metal|louvre|diamond/.test(kind); return std(map, { emissive: '#ffffff', emissiveMap: glows, emissiveIntensity: .95, roughness: kind === 'glass' ? .12 : shiny ? .42 : .85, metalness: kind === 'glass' ? .5 : kind === 'metal' ? .45 : 0 }); };
/** Lettering with nothing behind it. */
const words = (text, color, w, h, halo) => { const W = 1024, H = Math.max(64, Math.round(W * h / w)); return new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, toneMapped: false, alphaTest: .05, map: canvasTex(W, H, x => { x.textAlign = 'center'; fit(x, text, W - 60, H * .95); if (halo) { x.shadowColor = halo; x.shadowBlur = 18; } x.fillStyle = color; x.fillText(text, W / 2, H * .8); }) }); };

/** Smallest convex outline around some points, anticlockwise in x and z. */
const hull = pts => { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = q => { const o = []; for (const c of q) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (c[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (c[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(c); } o.pop(); return o; }; return [...half(p), ...half(p.reverse())]; };
const roofTile = color => { const r = rnd(99); return std(repeat(canvasTex(1024, 1024, (x, S) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = shade(color, .9 + r() * .14); x.fillRect(i * 64, j * 256, 64, 256); } x.fillStyle = shade(color, .62); for (let i = 0; i < 16; i++) x.fillRect(i * 64, 0, 5, S); for (let j = 0; j < 4; j++) x.fillRect(0, j * 256, S, 4); x.fillStyle = shade(color, 1.15); for (let i = 0; i < 16; i++) x.fillRect(i * 64 + 5, 0, 3, S); })), { roughness: .5, metalness: .15 }); };
// Arenas with a finely detailed outside, modelled in Higgsfield's 3D builder and packed by tools/arena-model.py.
// NYK: r, x, z: the drum it was built as; h: its top; middle: height of the roof in the centre.
// The others: front: the side the camera opens on, in degrees around the court; signs and screens: [side, height, width, height of the letters, colour, metres off the wall]; cap: how thick the wall is where the lid lifts off.
const MODELS = { NYK: { cap: 2.1, r: 66, x: .05, z: -.35, h: 40, middle: 36.8 },
  ATL: { front: 180, away: 1.05, cap: 1.3, signs: [[182, 30, 40, 4.6, '#c8102e', 1], [62, 17, 34, 4.4, '#c8102e'], [-30, 17, 34, 4.4, '#c8102e']] },
  BKN: { roof: GRASS, front: 200, away: 1.25, cap: 1.6, title: 74, signs: [[80, 23.6, 44, 4.6, '#ffffff', 2.2], [200, 23.5, 44, 4.6, '#ffffff', 2.2], [-60, 23.5, 44, 4.6, '#ffffff', 2.2]] },
  BOS: { front: 90, signs: [[90, 33.4, 34, 4.6, '#007a33'], [0, 33.4, 34, 4.6, '#007a33'], [-90, 33.4, 34, 4.6, '#007a33'], [180, 33.4, 34, 4.6, '#007a33']] },
  CHA: { front: 80, signs: [[52, 32, 34, 3.8, '#1d1160', 1], [0, 32, 34, 3.8, '#1d1160', 1], [180, 32, 34, 3.8, '#1d1160', 1]] },
  CHI: { front: 90, signs: [[90, 37.6, 36, 4.2, '#ce1141', 1.9], [0, 37.6, 36, 4.2, '#ce1141', 1.9], [-90, 37.6, 36, 4.2, '#ce1141', 1.9]] },
  CLE: { front: 180, signs: [[180, 34.4, 40, 4.2, '#6f263d', 1], [60, 26, 34, 4.2, '#6f263d', 1.7], [-90, 26, 34, 4.2, '#6f263d', 1.7]] },
  DAL: { front: 90, signs: [[62, 41, 34, 4, '#ffffff', 1.8], [-62, 41, 34, 4, '#ffffff', 1.8], [0, 48.5, 34, 4, '#ffffff', 1.8]] },
  DEN: { front: 90, title: 50, signs: [[52, 34, 34, 4.2, '#0e2240', 1], [0, 36, 40, 4.6, '#0e2240', 1], [180, 36, 40, 4.6, '#0e2240', 1], [128, 34, 34, 4.2, '#0e2240', 1]] },
  DET: { front: 80, signs: [[80, 31.8, 46, 4.6, '#ffffff', 1.4], [0, 31.8, 40, 4.2, '#ffffff', 1.4], [180, 31.8, 40, 4.2, '#ffffff', 1.4]] },
  GSW: { front: 90, cap: 1.5, signs: [[55, 34, 36, 5, '#1d428a', 1.4], [0, 34, 36, 5, '#1d428a', 1.4], [200, 34, 36, 5, '#1d428a', 1.4]], screens: [[92, 21, 32, 14, 3.4]] },
  HOU: { front: 75, signs: [[42, 32.4, 36, 4.6, '#ce1141', 1], [108, 32.4, 36, 4.6, '#ce1141', 1], [180, 32.4, 36, 4.6, '#ce1141', 1]] },
  IND: { front: 180, away: 1.1, title: 50, signs: [[90, 34.4, 40, 4.4, '#ffffff', 1.9], [-90, 34.4, 40, 4.4, '#ffffff', 1.9], [180, 52.5, 30, 3.6, '#ffffff', 1.9]] },
  LAC: { front: 90, cap: 2.4, title: 70, signs: [[90, 20, 40, 5.4, '#c8102e', 2.6], [0, 20, 34, 4.6, '#c8102e', 2.6], [180, 20, 34, 4.6, '#c8102e', 2.6]] },
  LAL: { front: 95, cap: 1.9, title: 70, signs: [[60, 39, 44, 5, '#552583', 1.2], [135, 39, 44, 5, '#552583', 1.2], [0, 46, 44, 5, '#552583', 1.2]], screens: [[52, 13, 24, 6.6, 1.2], [140, 13, 24, 6.6, 1.2]] },
  MEM: { front: 85, title: 50, signs: [[50, 35.4, 34, 4.4, '#12173f', 1.2], [120, 35.4, 34, 4.4, '#12173f', 1.2], [180, 35.4, 34, 4.4, '#12173f', 1.2]] },
  MIA: { front: 90, away: 1.12, cap: 2.4, signs: [[90, 21.5, 40, 5.6, '#98002e', 2.7], [0, 21.5, 36, 5, '#98002e', 2.7], [180, 21.5, 36, 5, '#98002e', 2.7]], screens: [[50, 21, 26, 13, 2.8]] },
  MIL: { front: 0, title: 70, signs: [[90, 27, 44, 5.4, '#eee1c6', 1.4], [-20, 30, 44, 5, '#ffffff', 2.4], [180, 22, 44, 5.4, '#eee1c6', 1.4]] },
  MIN: { front: 90, signs: [[48, 21, 34, 5, '#0c2340', 1.75], [0, 23.5, 34, 4.4, '#0c2340', 1.2], [180, 21, 40, 5, '#0c2340', 1.75]], screens: [[116, 18.5, 26, 12, 1.4]] },
  NOP: { front: 90, cap: 2, signs: [[90, 25, 44, 5.6, '#ffffff', 1.3], [0, 25, 34, 4.6, '#ffffff', 1.3], [180, 25, 34, 4.6, '#ffffff', 1.3], [-90, 25, 44, 5.6, '#ffffff', 1.3]] },
  OKC: { front: 80, title: 70, signs: [[104, 36.4, 40, 4.8, '#007ac1', 1.1], [20, 36.4, 40, 4.8, '#007ac1', 1.1], [180, 36.4, 40, 4.8, '#007ac1', 1.1], [-90, 36.4, 40, 4.8, '#007ac1', 1.1]] },
  ORL: { front: 90, title: 66, signs: [[92, 32.3, 40, 4.6, '#0077c0', 1], [0, 32.3, 36, 4.4, '#0077c0', 1], [180, 32.3, 36, 4.4, '#0077c0', 1]] },
  PHI: { front: 90, signs: [[90, 39.2, 48, 5, '#ffffff', 1], [0, 39.2, 44, 4.6, '#ffffff', 1], [180, 39.2, 44, 4.6, '#ffffff', 1]], screens: [[90, 21, 24, 10, 1.9]] },
  PHX: { front: 95, away: 1.12, title: 66, signs: [[52, 30, 44, 4, '#1d1160', 1], [150, 30, 44, 4, '#1d1160', 1], [0, 33, 44, 4.6, '#1d1160', 1]] },
  POR: { front: 80, cap: 3, title: 50, signs: [[75, 34, 40, 4, '#c8102e', 3.2], [0, 34, 36, 4, '#c8102e', 3.2], [180, 34, 36, 4, '#c8102e', 3.2]] },
  SAC: { front: 8, title: 66, signs: [[8, 34, 44, 5, '#5a2d81', 1.9], [90, 25, 34, 5, '#5a2d81', 1.9], [225, 25, 44, 5.4, '#5a2d81', 1.9]] },
  SAS: { front: 90, title: 50, signs: [[90, 32, 44, 5.4, '#ffffff', 1], [-90, 32, 44, 5.4, '#ffffff', 1], [0, 32, 40, 5, '#ffffff', 1]] },
  TOR: { front: 90, away: 1.08, title: 50, signs: [[92, 38.6, 40, 4.6, '#ce1141', 1.2], [0, 42, 36, 4.6, '#ce1141', 1.2], [180, 42, 36, 4.6, '#ce1141', 1.2]] },
  UTA: { front: 90, cap: 2.2, title: 60, signs: [[90, 31.1, 30, 3.4, '#4e008e', 2.7], [0, 31.1, 20, 3.2, '#4e008e', 2.7], [180, 31.1, 20, 3.2, '#4e008e', 2.7]] },
  WAS: { front: 75, title: 50, signs: [[95, 37, 44, 4.6, '#002b5c', 1], [0, 39, 44, 4.6, '#002b5c', 1], [180, 39, 44, 4.6, '#002b5c', 1]], screens: [[122, 25.5, 24, 9, 1.8]] },
}, ready = {};
/** Where the outside was a little too tight for the real shape of the stands: how much wider it is drawn, and how far it is moved (metres) so that no wall cuts through a seat. */
const FIT = { BOS: [1, 0, -4], CLE: [1.08, -7, 7], DAL: [1.1, 0, -1], IND: [1.02, 0, 0], MIA: [1.11, 1, 0], MIL: [1.06, 1, 0], MIN: [1.04, -2, 1], NYK: [1.05, 0, 0], OKC: [1, 7, 0], SAC: [1, 5, 1], TOR: [1.02, 3, -2], WAS: [1.06, 0, 0] };
/** Which way the camera looks when the outside is shown: the side with the main entrance. */
export const frontOf = at => MODELS[at]?.front;
/** Fetches an arena's detailed outside, if it has one. Without it (slow line, old browser) the simpler building is drawn. */
export function fetchModel(at) {
  if (!MODELS[at] || ready[at]) return Promise.resolve();
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
  return (async () => {
    const res = await fetch(new URL(`./models/${at}.bin`, import.meta.url), { signal: stop.signal }); if (!res.ok) throw new Error('No model');
    const data = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(data).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, n))); let o = 4 + n;
    const linear = Uint16Array.from({ length: 256 }, (_, i) => { const c = i / 255; return Math.round(65535 * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)); });
    ready[at] = { step: head.step, parts: head.parts.map(p => { const pos = new Int16Array(data, o, p.points * 4); o += p.points * 8; const kind = Uint8Array.from({ length: p.points }, (_, i) => pos[i * 4 + 3]), color = Uint16Array.from(new Uint8Array(data, o, p.points * 4), c => linear[c]); o += p.points * 4; const index = new Uint16Array(data, o, p.corners); o += p.corners * 2 + (p.corners % 2) * 2; return { ...p, pos, made: kind, color, index }; }) };
  })().catch(() => {}).finally(() => clearTimeout(t));
}
function detailed(g, model, spec, e, o) {
  const [wider, dx, dz] = FIT[e.at] || [1, 0, 0];
  const mats = { solid: made({ vertexColors: true }), roof: made({ kind: spec.roof ?? ROOF, vertexColors: true }), glass: made({ glass: 1, vertexColors: true }), light: made({ glass: 2, vertexColors: true }) };
  for (const p of model.parts) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(p.pos, 4)); b.setAttribute('color', new T.BufferAttribute(p.color, 4, true)); b.setAttribute('made', new T.BufferAttribute(p.made, 1)); b.setIndex(new T.BufferAttribute(p.index, 1)); b.computeVertexNormals(); const m = new T.Mesh(b, mats[p.kind]); m.scale.set(wider / model.step, 1 / model.step, wider / model.step); m.position.set(dx, 0, dz); m.castShadow = m.receiveShadow = p.kind === 'solid' || p.kind === 'roof'; (p.group === 'lid' ? g.full : g.walls).add(m); }
  if (!spec.r) return dressed(g, spec, e, o);
  const r = spec.r * wider, x = spec.x * wider + dx, z = spec.z * wider + dz;
  add(g.edge, new T.RingGeometry(r - 1.4, r + 1.55, 96), lam('#d8ccb8', { side: T.DoubleSide }), x, 28.78, z, m => { m.rotation.x = -Math.PI / 2; m.receiveShadow = true; }); // caps the wall where the lid lifts off
  // The name round the rim and over both avenues, and the big screens above the doors
  const ink = '#2b2a33', w = 36, h = 2.8; for (const a of [Math.PI / 2, 0, -Math.PI / 2, Math.PI]) { const turn = w / (r + 2.1); add(g.full, new T.CylinderGeometry(r + 2.1, r + 2.1, h, 32, 1, true, Math.PI / 2 - a - turn / 2, turn), words(e.place, ink, w, h), x, 38.4, z); }
  add(g.full, new T.PlaneGeometry(44, 8), words(e.place, C(e.home).getHSL({}).l > .6 ? '#17111a' : e.home, 44, 8), x, spec.middle, z, m => { m.rotation.x = -Math.PI / 2; m.renderOrder = 2; });
  for (const s of [1, -1]) { const face = m => { m.rotation.y = s * Math.PI / 2; };
    add(g.walls, new T.PlaneGeometry(30, 2.1), words(e.place, '#ffffff', 30, 2.1), x + s * (r + 9.86), 8.2, z, face);
    box(g.walls, 25, 12, 1.2, lam('#111318'), x + s * (r + 2.2), 17.5, z, face); add(g.walls, new T.PlaneGeometry(24, 11), new T.MeshBasicMaterial({ toneMapped: false, map: poster(e, 24 / 11) }), x + s * (r + 2.86), 17.5, z, face); }
}
/** Signs and screens bent along the wall, the name on the roof, and the top of the wall where the lid lifts off. */
function dressed(g, spec, e, { body: { line, run }, bowl, cx, cz, roofAt, slab, hall, light }) {
  const n = line.length, all = run[n], nor = line.map((_, i) => { const a = line.at(i - 1), b = line[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; });
  const along = (s, off) => { s = ((s % all) + all) % all; let i = 0; while (i < n - 1 && run[i + 1] <= s) i++; const t = (s - run[i]) / (run[i + 1] - run[i] || 1), a = line[i], b = line[(i + 1) % n], N = nor[i], M = nor[(i + 1) % n]; return [a[0] + (b[0] - a[0]) * t + (N[0] + (M[0] - N[0]) * t) * off, a[1] + (b[1] - a[1]) * t + (N[1] + (M[1] - N[1]) * t) * off]; };
  const bend = (deg, y, w, h, off, mat) => { const d = [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)]; let mid = 0, best = -2; line.forEach((q, i) => { const L = Math.hypot(q[0] - cx, q[1] - cz), k = ((q[0] - cx) * d[0] + (q[1] - cz) * d[1]) / L; if (k > best) { best = k; mid = run[i]; } });
    const m = Math.max(1, Math.round(w / 2)), p = [], uv = []; for (let i = 0; i < m; i++) { const [a, b] = [i / m, (i + 1) / m], A = along(mid + w * (.5 - a), off), B = along(mid + w * (.5 - b), off), lo = y - h / 2, hi = y + h / 2; p.push(A[0], lo, A[1], B[0], lo, B[1], B[0], hi, B[1], A[0], lo, A[1], B[0], hi, B[1], A[0], hi, A[1]); uv.push(a, 0, b, 0, b, 1, a, 0, b, 1, a, 1); }
    mesh(y + h / 2 > bowl + .4 ? g.full : g.walls, p, uv, mat).renderOrder = 1; };
  for (const [deg, y, w, h, color, off = 1.5, text = e.place] of spec.signs || []) bend(deg, y, w, h, off, words(text, color, w, h));
  for (const [deg, y, w, h, off = 1.5] of spec.screens || []) { bend(deg, y, w + 1.2, h + 1.2, off, lam('#111318', { side: T.DoubleSide })); bend(deg, y, w, h, off + .15, new T.MeshBasicMaterial({ toneMapped: false, map: poster(e, w / h) })); }
  const W = spec.title || 58, D = W / 5.75, name = add(g.full, new T.PlaneGeometry(W, D, 24, 4), words(e.place, light ? (C(e.home).getHSL({}).l > .6 ? '#17111a' : e.home) : '#ffffff', W, D), 0, 0, 0, m => { m.renderOrder = 2; }), q = name.geometry.attributes.position;
  for (let i = 0; i < q.count; i++) { const f = (spec.front ?? 90) * Math.PI / 180, u = q.getX(i), w = q.getY(i), x = cx + u * Math.sin(f) - w * Math.cos(f), z = cz - u * Math.cos(f) - w * Math.sin(f); q.setXYZ(i, x, roofAt(x, z) + .7, z); }
  const cap = spec.cap || 1.6, size = d => hall.map(([x, z]) => { const L = Math.hypot(x - cx, z - cz); return [cx + (x - cx) * (1 + d / L), cz + (z - cz) * (1 + d / L)]; }); slab(g.edge, size(cap), bowl + .08, lam('#d8ccb8', { side: T.DoubleSide }), size(-1.2));
}
/** The plan of a building: its footprint (pts), the main hall (hall, centred on cx, cz), the back of the stands (rim), the height of the bowl and of the eaves (H). */
export function plan(v, b, e) {
  const look = LOOKS[e.at], round = MODELS[e.at]?.r && ready[e.at], spec = MODELS[e.at], [wider, dx, dz] = FIT[e.at] || [1, 0, 0], pts = []; for (let i = 0; i < b.p.length; i += 2) pts.push([b.p[i] * wider + dx, b.p[i + 1] * wider + dz]);
  if (pts.reduce((s, [x, z], i) => { const [a, c] = pts.at(i - 1); return s + a * z - x * c; }, 0) < 0) pts.reverse();
  const rim = outline(v, 1.5), last = v.tiers.at(-1), bowl = last.y0 + last.rows * last.rise + 1.6, H = round ? spec.h : Math.max(b.h * .85, roofY(v) + 1);
  // The hall: an oval inside the footprint, or the footprint itself without its small notches
  const h0 = hull(pts), lo = [0, 1].map(k => Math.min(...h0.map(q => q[k]))), hi = [0, 1].map(k => Math.max(...h0.map(q => q[k]))), cx = (lo[0] + hi[0]) / 2, cz = (lo[1] + hi[1]) / 2;
  let hall = h0; if (look.hall) { const [n, round] = look.hall; let a = (hi[0] - lo[0]) / 2 * .97, c = (hi[1] - lo[1]) / 2 * .97; if (round) a = c = Math.min(a, c); hall = Array.from({ length: 96 }, (_, i) => { const t = i / 96 * Math.PI * 2, C1 = Math.cos(t), S1 = Math.sin(t); return [cx + a * Math.sign(C1) * Math.abs(C1) ** (2 / n), cz + c * Math.sign(S1) * Math.abs(S1) ** (2 / n)]; }); }
  if (round) hall = Array.from({ length: 96 }, (_, i) => [spec.x * wider + dx + (spec.r * wider - .6) * Math.cos(i / 48 * Math.PI), spec.z * wider + dz + (spec.r * wider - .6) * Math.sin(i / 48 * Math.PI)]);
  else for (let k = 0; k < 12 && rim.some(q => !inside(q, hall)); k++) hall = hall.map(([x, z]) => [cx + (x - cx) * 1.02, cz + (z - cz) * 1.02]);
  return { pts, rim, hall, bowl, H, cx, cz };
}
/** The arena from outside. A podium on the building's true footprint, the hall above it, and a lid (g.full) that comes off to show the seats. */
export function building(g, v, b, e) {
  const look = LOOKS[e.at], spec = MODELS[e.at], model = ready[e.at], { pts, rim, hall, bowl, H, cx, cz } = plan(v, b, e);
  const X = Math.max(...hall.map(q => Math.abs(q[0] - cx))), Z = Math.max(...hall.map(q => Math.abs(q[1] - cz))); g.size = Math.hypot(X, Z) * .9 * (model && spec.away || 1);
  const divide = p => { const line = [], run = [0]; p.forEach((a, i) => { const c = p.at(i - 1), L = Math.hypot(a[0] - c[0], a[1] - c[1]), n = Math.max(1, Math.round(L / 4)); for (let k = 0; k < n; k++) line.push([c[0] + (a[0] - c[0]) * k / n, c[1] + (a[1] - c[1]) * k / n]); }); line.forEach((a, i) => { const n = line[(i + 1) % line.length]; run.push(run[i] + Math.hypot(n[0] - a[0], n[1] - a[1])); }); return { line, run }; };
  const body = divide(hall), foot = divide(pts), [shape, tint, rise0] = look.roof, rise = rise0 * (/dome|barrel/.test(shape) ? 1.35 : 1);
  const lift = (x, z, k) => { const u = (x - cx) / X, w = (z - cz) / Z; switch (shape) { case 'dome': case 'diamond': return rise * (1 - k * k); case 'pyramid': return rise * (1 - k); case 'barrel': return rise * Math.max(0, 1 - w * w); case 'slope': return rise * (u + 1) / 2; case 'wave': return rise * (.5 + .5 * Math.sin(u * 3.4 + 1)); case 'swoosh': return rise * (.15 + .85 * ((1 - w) / 2) ** 2); case 'cable': return -rise * (1 - k * k); } return 0; };
  const roofAt = (x, z) => H + lift(x, z, Math.min(1, Math.hypot((x - cx) / X, (z - cz) / Z)));
  const walls = g.walls = new T.Group(), full = g.full = new T.Group(); g.add(walls, full); g.near = new T.Group();
  g.ground = surroundings(g, { pts, cx, cz, front: spec?.front });
  const f = y => (typeof y === 'function' ? y : () => y), strip = (to, { line, run }, y0, y1, mat, off = 0) => { y0 = f(y0); y1 = f(y1); const p = [], uv = []; const out = a => { const d = Math.hypot(a[0] - cx, a[1] - cz) || 1; return [a[0] + (a[0] - cx) / d * off, a[1] + (a[1] - cz) / d * off]; };
    line.forEach((a, i) => { const c = line[(i + 1) % line.length], A = y1(a), D = y1(c), a0 = out(a), c0 = out(c), u0 = run[i] / 8, u1 = run[i + 1] / 8, l0 = y0(a), l1 = y0(c); if (A - l0 < .01 && D - l1 < .01) return; p.push(a0[0], l0, a0[1], c0[0], D, c0[1], c0[0], l1, c0[1], a0[0], l0, a0[1], a0[0], A, a0[1], c0[0], D, c0[1]); uv.push(u0, l0 / 8, u1, D / 8, u1, l1 / 8, u0, l0 / 8, u0, A / 8, u1, D / 8); });
    if (p.length) { const m = mesh(to, p, uv, mat); m.castShadow = m.receiveShadow = true; } };
  const slab = (to, p, y, mat, hole) => { const sh = new T.Shape(p.map(([x, z]) => new T.Vector2(x, -z))); if (hole) sh.holes.push(new T.Path(hole.map(([x, z]) => new T.Vector2(x, -z)))); add(to, new T.ShapeGeometry(sh), mat, 0, y, 0, m => { m.rotation.x = -Math.PI / 2; m.receiveShadow = true; }); };
  const deck = made({ kind: ROOF, color: '#a9a7a2' });
  slab(walls, hall, bowl - .15, deck, rim); g.edge = new T.Group(); g.add(g.edge); strip(g.edge, body, bowl - .5, bowl + .9, lam('#d9d9de', { side: T.DoubleSide }), model ? (spec.cap || 1.6) + .05 : 1.7); strip(walls, divide(rim), 0, bowl, lam('#3b3943', { side: T.DoubleSide }));
  if (model) return detailed(g, model, spec, e, { body, bowl, cx, cz, roofAt, slab, hall, light: C(tint).getHSL({}).l > .5 });
  // Walls: bands from the ground up, wavy where the real ones swoop. Whatever is above the top row belongs to the lid.
  const crest = q => H + Math.max(0, lift(q[0], q[1], 1)), swoop = look.swoop || 0, wave = (q, k) => swoop * Math.sin(Math.atan2(q[1] - cz, q[0] - cx) * 2 + k * 1.9 + .6), mats = look.walls.map(([kind, color]) => wallMat(kind, color)), pod = Math.min(9, H * .28);
  let from = () => 0; look.walls.forEach(([, , share], i) => { const end = i === look.walls.length - 1, to = end ? crest : q => H * share + wave(q, i), y0 = from, step = i * .5 * (swoop ? 1.6 : 1);
    strip(walls, body, q => Math.min(bowl, y0(q)), q => Math.min(bowl, to(q)), mats[i], step); strip(full, body, q => Math.max(bowl, y0(q)), q => Math.max(bowl, to(q)), mats[i], step);
    if (!end) { const trim = lam(shade(look.walls[i + 1][1], .7), { side: T.DoubleSide }); strip(walls, body, q => Math.min(bowl, to(q) - .3), q => Math.min(bowl, to(q) + .3), trim, step + .7); } from = to; });
  strip(walls, foot, 0, pod, mats[0], .3); strip(walls, foot, pod, pod + .7, lam(shade(look.walls.at(-1)[1], .85), { side: T.DoubleSide }), .7); slab(walls, pts, pod + .1, lam('#8a8791'), rim.every(q => inside(q, pts)) ? rim : rim.map(([x, z]) => [x * .93, z * .93]));
  // Roof: rings of the outline drawn in towards the middle, raised by the roof's own shape
  const ks = [1, .92, .8, .66, .5, .34, .18, .001], p = [], uv = [], q = (a, k) => { const x = cx + (a[0] - cx) * k, z = cz + (a[1] - cz) * k; return [x, H + lift(x, z, k), z]; };
  for (let r = 0; r + 1 < ks.length; r++) body.line.forEach((a, i) => { const c = body.line[(i + 1) % body.line.length], A = q(a, ks[r]), B = q(c, ks[r]), D = q(c, ks[r + 1]), E = q(a, ks[r + 1]); for (const t of [A, D, B, A, E, D]) { p.push(...t); uv.push(t[0] / (shape === 'diamond' ? 12 : 40), t[2] / (shape === 'diamond' ? 12 : 40)); } });
  mesh(full, p, uv, shape === 'diamond' ? wallMat('diamond', tint) : roofTile(tint)).receiveShadow = true; const edgeUp = look.walls.length * .5 + .8;
  strip(full, body, a => crest(a) - .9, a => crest(a) + .9, lam(shade(tint, .95), { side: T.DoubleSide }), edgeUp); strip(full, body, a => crest(a) - 1.3, a => crest(a) - .95, glow(C(e.home).getHSL({}).l < .04 ? '#ffffff' : e.home, { side: T.DoubleSide }), edgeUp + .05);
  if (shape !== 'diamond') { const R = rnd(e.at.charCodeAt(0) * 91 + e.at.charCodeAt(1) * 7 + e.at.charCodeAt(2)), unit = lam('#b4b8bd'), dark = lam('#5f646b'); for (let i = 0; i < 18; i++) { const a = R() * 7, k = .45 + R() * .35, x = cx + Math.cos(a) * X * k, z = cz + Math.sin(a) * Z * k; if (Math.abs(z - cz) < 9 && Math.abs(x - cx) < 36) continue; if (!inside([cx + (x - cx) * 1.25, cz + (z - cz) * 1.25], hall)) continue; const w = 3 + R() * 5, d = 3 + R() * 2; box(full, w, 2.2, d, unit, x, roofAt(x, z) + .9, z, m => { m.castShadow = true; }); box(full, w * .7, .3, d * .7, dark, x, roofAt(x, z) + 2.1, z); } }
  add(full, new T.PlaneGeometry(66, 11.5), words(e.place, C(tint).getHSL({}).l > .55 ? (C(e.home).getHSL({}).l > .6 ? '#17111a' : e.home) : '#fff', 66, 11.5), cx, Math.max(...[-33, 0, 33].map(d => roofAt(cx + d, cz)), shape === 'cable' ? H - .5 : 0) + 1, cz, m => { m.rotation.x = -Math.PI / 2; m.renderOrder = 2; });
  // Which stretch of wall looks most this way
  const sides = body.line.map((a, i) => { const c = body.line.at(i - 1), L = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1; return { L, nx: (a[1] - c[1]) / L, nz: -(a[0] - c[0]) / L, m: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2] }; });
  const facing = (nx, nz) => { const best = Math.max(...sides.map(s => s.nx * nx + s.nz * nz)), near = sides.filter(s => s.nx * nx + s.nz * nz > best - .004), mid = near[Math.floor(near.length / 2)], flat = near.filter(s => Math.abs(s.nx * mid.nx + s.nz * mid.nz - 1) < 1e-4); return { ...mid, L: flat.reduce((n, s) => n + s.L, 0) }; };
  const put = (s, w, h, mat, y, off = 1.1, to = walls) => add(to, new T.PlaneGeometry(w, h), mat, s.m[0] + s.nx * off, y, s.m[1] + s.nz * off, m => { m.rotation.y = Math.atan2(s.nx, s.nz); });
  const front = facing(.2, 1), side = facing(1, .1), back = facing(-.2, -1), other = facing(-1, 0), curved = s => (s.L > 24 ? 1.6 : 4.2) + look.walls.length * .5 + swoop * .4, signY = Math.min(bowl - 3.4, H * .8), behind = look.walls.find(w => H * w[2] > signY), light = behind[0] !== 'glass' && C(behind[1]).getHSL({}).l > .5, ink = light ? (C(e.home).getHSL({}).l > .5 ? '#1b1620' : e.home) : '#ffffff';
  for (const s of [front, side, back, other]) { const w = s.L > 24 ? Math.min(46, s.L * .8) : 34; put(s, w, w * .16, words(e.place, ink, w, w * .16, light ? '#ffffff' : e.home), signY, curved(s)); }
  for (const s of [front, side, back]) { const door = new T.Group(); let d = 0; for (let k = 0; k < 90; k++) if (inside([s.m[0] + s.nx * k, s.m[1] + s.nz * k], pts)) d = k + 1; door.position.set(s.m[0] + s.nx * d, 0, s.m[1] + s.nz * d); door.rotation.y = Math.atan2(s.nx, s.nz); walls.add(door);
    box(door, 26, .5, 8, lam('#2b2d35'), 0, 5.8, 3.8, m => { m.castShadow = true; }); box(door, 25, .06, 7.4, glow('#ffe3b3'), 0, 5.5, 3.8); box(door, 24, 5.2, .5, lam('#ffdca8', { emissive: '#ffb95e', emissiveIntensity: .9 }), 0, 2.7, .6); for (let i = -5; i <= 5; i++) box(door, .18, 5.2, .3, lam('#24262c'), i * 2.4, 2.7, 1); box(door, 26.2, .5, .2, glow(C(e.home).getHSL({}).l < .04 ? '#fff' : e.home), 0, 5.8, 7.85); }
  for (const part of look.more) {
    const [kind, text] = part.split(':');
    if (kind === 'screen') { const W = 22, h = Math.min(11, bowl * .4), y = Math.max(h / 2 + 7.5, signY - 4 - h / 2), off = curved(front) + .2; box(walls, W + 1, h + 1, 1.2, lam('#111318'), front.m[0] + front.nx * off, y, front.m[1] + front.nz * off, m => { m.rotation.y = Math.atan2(front.nx, front.nz); }); put(front, W, h, new T.MeshBasicMaterial({ toneMapped: false, map: poster(e, W / h) }), y, off + .7); }
    if (kind === 'letters') { const w = Math.min(100, front.L * .85), h = bowl * .52; for (const [c, o] of [['#59616a', 3.6], ['#7d868e', 4], ['#eef1f3', 4.4]]) put(front, w, h, words(text, c, w, h), h * .62, o); }
    if (kind === 'tower') { const x = front.m[0] + front.nx * 9 - 34, z = front.m[1] + front.nz * 9, h = H * 1.9; box(walls, 7, h, 7, wallMat('metal', '#cfd5d9'), x, h / 2, z, m => { m.castShadow = true; }); box(walls, 4, h * .62, 7.3, lam('#a9dcff', { emissive: '#3f9fe0' }), x, h * .62, z); add(walls, new T.ConeGeometry(1.1, 18, 8), lam('#e4e8ea'), x, h + 9, z); }
    if (kind === 'cables') { const rib = lam('#dccbb0'); body.line.forEach((q, i) => { if (i % 2) return; const a = Math.atan2(q[1] - cz, q[0] - cx); for (const [to, y0, y1] of [[walls, 0, bowl], [full, bowl, H + 1.2]]) box(to, 1.7, y1 - y0, .8, rib, q[0] + Math.cos(a) * 1.4, (y0 + y1) / 2, q[1] + Math.sin(a) * 1.4, m => { m.rotation.y = -a; m.castShadow = true; }); }); }
    if (kind === 'canopy') { const o = front, turn = Math.atan2(o.nx, o.nz), rust = wallTile('rust', look.walls[1][1]).map; rust.repeat.set(.125, .125); const c = new T.Group(); c.position.set(o.m[0] + o.nx * 16, H * .34, o.m[1] + o.nz * 16); c.rotation.y = turn; walls.add(c);
      const sh = new T.Shape(); sh.absellipse(0, 0, 34, 23, 0, Math.PI * 2); const h = new T.Path(); h.absellipse(0, -5, 15, 9.5, 0, Math.PI * 2, true); sh.holes.push(h); add(c, new T.ExtrudeGeometry(sh, { depth: 5, bevelEnabled: false, curveSegments: 48 }), [std(rust), std(rust)], 0, 0, 0, m => { m.rotation.x = -Math.PI / 2; m.castShadow = true; });
      add(c, new T.CylinderGeometry(1, 1, 3.4, 64, 1, true), new T.MeshBasicMaterial({ side: T.BackSide, toneMapped: false, map: ribbonTex(e, 2) }), 0, 2.5, 5, m => { m.scale.set(14.8, 1, 9.3); }); }
  }
}
/** A game-night picture for the big outdoor screens. */
const poster = (e, k) => canvasTex(1024, Math.round(1024 / k), (x, W, H) => { const [h, a] = e.names; let g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, e.home); g.addColorStop(.5, shade(e.home, .35)); g.addColorStop(.51, shade(e.away, .35)); g.addColorStop(1, e.away); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = .12; x.fillStyle = '#fff'; for (let i = -4; i < 14; i++) { x.beginPath(); x.moveTo(i * 90, H); x.lineTo(i * 90 + 40, H); x.lineTo(i * 90 + 300, 0); x.lineTo(i * 90 + 260, 0); x.fill(); } x.globalAlpha = 1; x.textAlign = 'center'; x.fillStyle = '#fff'; fit(x, a, W * .42, H * .3); x.fillText(a, W * .26, H * .48); fit(x, h, W * .42, H * .3); x.fillText(h, W * .74, H * .48); fit(x, 'AT', 120, H * .14); x.fillText('AT', W / 2, H * .46); fit(x, 'GAME DAY', W * .6, H * .16); x.fillText('GAME DAY', W / 2, H * .8); });

/** Moving light boards: team name, arena name, stripes. n: how many times it repeats. */
export function ribbonTex(e, n = 1) {
  const t = repeat(canvasTex(2048, 64, (x, W, H) => { const main = C(e.home).getHSL({}).l < .04 ? shade(e.trim, .8) : e.home; x.fillStyle = shade(main, .8); x.fillRect(0, 0, W, H); x.fillStyle = shade(main, 1.35); for (let i = 0; i < 64; i++) { x.beginPath(); x.moveTo(i * 32, H); x.lineTo(i * 32 + 12, H); x.lineTo(i * 32 + 36, 0); x.lineTo(i * 32 + 24, 0); x.fill(); }
    const part = [[e.names[0], 0], [e.place, 1], [`${e.names[1]} at ${e.names[0]}`, 2], ['LET’S GO ' + e.names[0], 3]]; x.textAlign = 'center'; for (const [s, i] of part) { x.fillStyle = shade(main, .55); x.fillRect(i * 512 + 40, 0, 432, H); x.fillStyle = inkOn(shade(main, .55)); fit(x, s.toUpperCase(), 410, 52); x.fillText(s.toUpperCase(), i * 512 + 256, 50); } })); t.repeat.x = n; return t;
}
export const suiteTex = () => { const r = rnd(41); return repeat(canvasTex(1024, 128, (x, W, H) => { x.fillStyle = '#0d0b0c'; x.fillRect(0, 0, W, H); for (let i = 0; i < 8; i++) { const X = i * 128, on = r(), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, on < .8 ? '#ffe2b0' : '#8d7a62'); g.addColorStop(.5, on < .8 ? '#c98f4e' : '#5b4a3a'); g.addColorStop(1, '#3a281b'); x.fillStyle = g; x.fillRect(X + 5, 8, 118, 104); x.fillStyle = '#2a1c14'; x.fillRect(X + 12, 84, 60, 20); x.fillStyle = on > .4 ? '#7ab6e6' : '#d86a4a'; x.fillRect(X + 78, 34, 34, 20); x.fillStyle = '#fff3d8'; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(X + 28 + k * 34, 16, 4, 0, 7); x.fill(); } x.fillStyle = 'rgba(190,220,235,.12)'; x.beginPath(); x.moveTo(X + 20, 112); x.lineTo(X + 60, 8); x.lineTo(X + 84, 8); x.lineTo(X + 44, 112); x.fill(); } })); };

/** The court, to NBA measurements, with this team's paint, apron and lettering. */
function court(g, e, look) {
  const W = 33.5, D = 18.6, k = 72, S = [W * k, D * k], paint = C(e.home).getHSL({}).l < .008 ? '#26262b' : e.home, r = rnd(e.at.charCodeAt(0) * 31 + e.at.charCodeAt(2));
  const tex = canvasTex(Math.round(S[0]), Math.round(S[1]), x => {
    x.scale(k, k); x.translate(W / 2, D / 2); x.fillStyle = look.wood; x.fillRect(-W / 2, -D / 2, W, D);
    if (look.floor === 'parquet') { const s = 1.52; for (let i = -12; i < 12; i++) for (let j = -7; j < 7; j++) for (let n = 0; n < 8; n++) { x.fillStyle = shade(look.wood, .8 + r() * .36); (i + j) % 2 ? x.fillRect(i * s, j * s + n * s / 8, s - .01, s / 8 - .008) : x.fillRect(i * s + n * s / 8, j * s, s / 8 - .008, s - .01); } }
    else for (let j = 0; j < D / .11; j++) for (let X = -W / 2 - r() * 2; X < W / 2;) { const L = .9 + r() * 1.9; x.fillStyle = shade(look.wood, .9 + r() * .17); x.fillRect(X, -D / 2 + j * .11, L - .008, .104); X += L; }
    x.fillStyle = paint; x.fillRect(-W / 2, -D / 2, W, 1.55); x.fillRect(-W / 2, D / 2 - 1.55, W, 1.55); x.fillRect(-W / 2, -D / 2, 2.3, D); x.fillRect(W / 2 - 2.3, -D / 2, 2.3, D);
    const l = 14.33, w = 7.62, ink = inkOn(paint), text = (s, X, Y, max, size, turn, col) => { x.save(); x.translate(X, Y); x.rotate(turn); x.scale(.01, .01); x.textAlign = 'center'; x.fillStyle = col; fit(x, s, max * 100, size * 100); x.fillText(s, 0, size * 35); x.restore(); };
    text(e.names[0].toUpperCase(), 0 - l - 1.2, 0, 11, 1.7, -Math.PI / 2, ink); text(e.names[0].toUpperCase(), l + 1.2, 0, 11, 1.7, Math.PI / 2, ink); for (const X of [-7.5, 7.5]) { text(e.place, X, D / 2 - .8, 8, .95, 0, ink); text(e.place, X, -D / 2 + .8, 8, .95, Math.PI, ink); }
    x.globalAlpha = .16; x.fillStyle = paint; for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 12.73, 0, 7.24, 0, 7); x.fill(); } x.globalAlpha = 1;
    x.lineWidth = .052; const ln = (...p) => { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); }, arc = (X, Y, R, a, b) => { x.beginPath(); x.arc(X, Y, R, a, b); x.stroke(); };
    for (const s of [-1, 1]) { x.fillStyle = paint; x.fillRect(s > 0 ? l - 5.79 : -l, -2.44, 5.79, 4.88); }
    x.strokeStyle = '#fff'; x.fillStyle = paint; x.beginPath(); x.arc(0, 0, 3.4, 0, 7); x.fill(); x.strokeStyle = e.trim; x.lineWidth = .22; arc(0, 0, 3.2, 0, 7); x.strokeStyle = '#fff'; x.lineWidth = .052; text(e.names[0].toUpperCase(), 0, .0, 5.9, 2.1, 0, ink);
    x.strokeRect(-l, -w, 2 * l, 2 * w); ln(0, -w, 0, -3.4); ln(0, 3.4, 0, w);
    for (const s of [-1, 1]) { const b = s * (l - 1.6), fl = s * (l - 5.79), m = s > 0 ? Math.PI : 0, a = Math.asin(6.71 / 7.24); x.strokeRect(s > 0 ? l - 5.79 : -l, -2.44, 5.79, 4.88); arc(fl, 0, 1.83, 0, 7); arc(b, 0, 1.22, m - 1.57, m + 1.57); arc(b, 0, 7.24, m - a, m + a); const cx = b - s * Math.cos(a) * 7.24; ln(s * l, 6.71, cx, 6.71); ln(s * l, -6.71, cx, -6.71); }
    const sh = x.createRadialGradient(0, 0, 2, 0, 0, 18); sh.addColorStop(0, 'rgba(255,255,255,.12)'); sh.addColorStop(1, 'rgba(0,0,0,.2)'); x.fillStyle = sh; x.fillRect(-W / 2, -D / 2, W, D);
  });
  tex.anisotropy = 16; add(g, new T.PlaneGeometry(W, D), made({ kind: WOOD, map: tex }), 0, .03, 0, m => { m.rotation.x = -Math.PI / 2; });
  const pad = lam(paint === '#26262b' ? e.trim : paint), dark = lam('#1b1b20'), white = lam('#fff', { transparent: true, opacity: .32, side: T.DoubleSide }), net = glow('#fff', { wireframe: true, transparent: true, opacity: .65 });
  for (const s of [-1, 1]) {
    box(g, 1.7, 1.1, 1.3, pad, 17.6 * s, .6, 0); box(g, .34, 3.1, .34, pad, 17 * s, 1.7, 0, m => { m.rotation.z = .28 * s; }); box(g, 3.6, .2, .24, dark, 14.9 * s, 3.32, 0); box(g, 3.4, .1, .12, dark, 15.1 * s, 2.7, 0, m => { m.rotation.z = -.3 * s; });
    box(g, .04, 1.07, 1.83, white, 13.12 * s, 3.43, 0); for (const [h, z, y, d] of [[.06, 0, 3.96, 1.86], [.1, 0, 2.9, 1.86]]) box(g, .07, h, d, h > .08 ? pad : lam('#fff'), 13.12 * s, y, z); for (const z of [-.92, .92]) box(g, .07, 1.07, .05, lam('#fff'), 13.12 * s, 3.43, z);
    for (const [h, z, y, d] of [[.05, 0, 3.05, .6], [.05, 0, 3.5, .6], [.45, -.3, 3.28, .05], [.45, .3, 3.28, .05]]) box(g, .06, h, d, glow('#fff'), 13.08 * s, y, z);
    add(g, new T.TorusGeometry(.228, .018, 8, 28), lam('#f4511e', { emissive: '#7a1f05' }), 12.73 * s, 3.05, 0, m => { m.rotation.x = Math.PI / 2; }); add(g, new T.CylinderGeometry(.228, .14, .45, 14, 4, true), net, 12.73 * s, 2.82, 0);
    box(g, .7, .32, .12, dark, 13.3 * s, 4.25, 0); box(g, .05, .26, .62, glow('#ff3b2f'), 13.05 * s, 4.25, 0); // shot clock
    const led = new T.MeshBasicMaterial({ map: ribbonTex(e, .5), toneMapped: false }); for (const z of [-5.6, 5.6]) { add(g, new T.PlaneGeometry(6, .8), led, 17.35 * s, .45, z, m => { m.rotation.y = -s * Math.PI / 2; }); box(g, .3, .84, 6.05, dark, 17.55 * s, .43, z); }
  }
  add(g, new T.IcosahedronGeometry(.121, 3), lam('#d2622a'), 0, .16, 0);
}

function boards(g, v, e, look) {
  const [kind, w, h] = look.board, R = roofY(v), [home, away] = e.names, dark = lam('#101116');
  const face = (W, H, wide) => canvasTex(W, H, x => {
    const cell = (X, cw) => { const g1 = x.createLinearGradient(X, 0, X + cw, H); g1.addColorStop(0, shade(e.home, 1.1)); g1.addColorStop(.49, shade(e.home, .3)); g1.addColorStop(.51, shade(e.away, .3)); g1.addColorStop(1, shade(e.away, 1.1)); x.fillStyle = g1; x.fillRect(X, 0, cw, H);
      x.save(); x.beginPath(); x.rect(X, 0, cw, H); x.clip(); x.globalAlpha = .1; x.fillStyle = '#fff'; for (let i = -3; i < 12; i++) { x.beginPath(); x.moveTo(X + i * cw / 8, H); x.lineTo(X + i * cw / 8 + 16, H); x.lineTo(X + i * cw / 8 + H * .5 + 16, 0); x.lineTo(X + i * cw / 8 + H * .5, 0); x.fill(); } x.restore(); x.globalAlpha = 1;
      x.textAlign = 'center'; for (const [n, c, bg] of [[home, .25, e.home], [away, .75, e.away]]) { x.fillStyle = '#fff'; fit(x, n.toUpperCase(), cw * .42, H * .2); x.fillText(n.toUpperCase(), X + cw * c, H * .25); fit(x, '0', cw * .3, H * .46); x.fillText('0', X + cw * c, H * .66); }
      x.fillStyle = 'rgba(5,5,10,.88)'; x.fillRect(X, H * .74, cw, H * .26); x.fillStyle = '#ffd257'; fit(x, '1ST   12:00', cw * .6, H * .2); x.fillText('1ST   12:00', X + cw / 2, H * .94); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(X, 0, 5, H); };
    const n = wide || 1; for (let i = 0; i < n; i++) cell(i * W / n, W / n); });
  const lit = map => new T.MeshBasicMaterial({ map, toneMapped: false, side: T.DoubleSide }), y = Math.min(R - h / 2 - 2.5, 11.5 + h / 2), hang = (r, from, n = 4) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; box(g, .1, R - from, .1, dark, x, (R + from) / 2, z); } };
  if (kind === 'halo') { const a = w / 2, b = a * .83, Y = R - h / 2 - 1.5; for (const [k, back] of [[1, true], [1.035, false]]) { const m = add(g, new T.CylinderGeometry(1, 1, h, 96, 1, true), new T.MeshBasicMaterial({ toneMapped: false, side: back ? T.BackSide : T.FrontSide, map: repeat(face(4096, 420, 6)) }), 0, Y, 0); m.scale.set(a * k, 1, b * k); if (back) { m.material.map.repeat.x = -1; } } for (const s of [-1, 1]) add(g, new T.TorusGeometry(1, .012, 6, 96), dark, 0, Y + s * h / 2, 0, m => { m.rotation.x = Math.PI / 2; m.scale.set(a * 1.02, b * 1.02, 30); }); hang(a * .9, Y + h / 2, 12); return; }
  if (kind === 'ring') { const m = add(g, new T.CylinderGeometry(w / 2 + .6, w / 2 - .4, h * .74, 64, 1, true), new T.MeshBasicMaterial({ toneMapped: false, map: face(4096, 520, 5) }), 0, y, 0); add(g, new T.CylinderGeometry(w / 2 - .5, w / 2 - .5, h * .7, 48), dark, 0, y, 0); }
  else { const F = lit(face(1024, Math.round(1024 * h * .72 / w))); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; add(g, new T.PlaneGeometry(w, h * .72), F, Math.sin(a) * (w / 2 + h * .045), y, Math.cos(a) * (w / 2 + h * .045), m => { m.rotation.order = 'YXZ'; m.rotation.set(.1, a, 0); }); } box(g, w - .5, h * .74, w - .5, dark, 0, y, 0); }
  const band = r => new T.MeshBasicMaterial({ toneMapped: false, side: T.DoubleSide, map: ribbonTex(e, r) });
  add(g, new T.CylinderGeometry(w * .62, w * .62, h * .15, 64, 1, true), band(2), 0, y + h * .5, 0); add(g, new T.CylinderGeometry(w * .42, w * .38, h * .13, 48, 1, true), band(1), 0, y - h * .47, 0); add(g, new T.CylinderGeometry(w * .6, w * .6, h * .12, 48), dark, 0, y + h * .5, 0); add(g, new T.CylinderGeometry(w * .37, w * .37, h * .12, 32), dark, 0, y - h * .47, 0); hang(w * .4, y + h * .57);
}

/** Roof steel, lights, banners, scoreboard and court. Everything overhead goes in g.shell, which the open model hides. */
export function interior(g, v, e) {
  const look = LOOKS[e.at], up = g.shell, R = roofY(v), edge = outline(v), X = Math.max(...edge.map(q => q[0])), Z = Math.max(...edge.map(q => q[1]));
  box(g, 64, .02, 42, lam('#3d3936'), 0, 0, 0); court(g, e, look);
  const p = [], uv = [], ks = [1, .8, .6, .4, .2, .001], y = k => R + 7 * (1 - k * k); for (let r = 0; r + 1 < ks.length; r++) edge.forEach((a, i) => { const c = edge[(i + 1) % edge.length]; for (const [q, k] of [[a, ks[r]], [c, ks[r]], [c, ks[r + 1]], [a, ks[r]], [c, ks[r + 1]], [a, ks[r + 1]]]) { p.push(q[0] * k, y(k), q[1] * k); uv.push(q[0] * k / 8, q[1] * k / 8); } });
  mesh(up, p, uv, std(wallTile('metal', '#34343c').map, { roughness: .9 }));
  const steel = [], bar = (w, h, d, x, yy, z) => steel.push([at(new T.BoxGeometry(w, h, d), x, yy, z), '#6b6d78']), reach = x => Z * Math.sqrt(Math.max(0, 1 - Math.abs(x / X) ** 2.6));
  for (let x = -X + 7; x < X - 5; x += 8) { const L = 2 * reach(x) - 2; if (L < 12) continue; bar(.3, .3, L, x, R + .6, 0); bar(.26, .26, L, x, R - 1.9, 0); for (let z = -L / 2 + 2; z < L / 2 - 2; z += 4) steel.push([new T.BoxGeometry(.14, 3.4, .14).rotateX((Math.round(z / 4) % 2 ? 1 : -1) * .95).translate(x, R - .65, z + 1), '#565862']); }
  for (const z of [-21, -10.5, 10.5, 21]) { bar(X * 1.5, .22, .22, 0, R - 1.9, z); if (Math.abs(z) > 20) { bar(X * 1.4, .12, 1.4, 0, R - 2.6, z); bar(X * 1.4, .06, .06, 0, R - 1.5, z + .7); } }
  add(up, join(steel), new T.MeshLambertMaterial({ vertexColors: true }));
  // Court lights along the catwalks, and speaker stacks
  const lamps = [], black = []; for (const s of [-1, 1]) for (let i = -9; i <= 9; i++) { lamps.push([new T.BoxGeometry(1.1, .12, .9).rotateX(s * .6).translate(i * 3, R - 2.9, s * 20.3), '#ffffff']); black.push([new T.BoxGeometry(1.25, .5, 1).rotateX(s * .6).translate(i * 3, R - 2.6, s * 20.6), '#15151a']); }
  for (const [x, z] of [[-24, 0], [24, 0], [-13, 15], [13, 15], [-13, -15], [13, -15]]) for (let i = 0; i < 6; i++) black.push([new T.BoxGeometry(1.3, .5, 1.3).translate(x * (1 - i * .008), R - 4 - i * .52, z * (1 - i * .008)), '#1b1b22']);
  add(up, join(lamps), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); add(up, join(black), new T.MeshLambertMaterial({ vertexColors: true }));
  const cone = []; for (const s of [-1, 1]) for (const x of [-18, 0, 18]) cone.push(['#fff3dc', [x, R - 3, s * 20], [x * .5, .1, -s * 2], 5]); beams(up, cone, .022);
  // Championship banners at one end, the flag at the other
  const flag = canvasTex(380, 200, (x, W, H) => { for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#fff' : '#b22234'; x.fillRect(0, i * H / 13, W, H / 13 + 1); } x.fillStyle = '#3c3b6e'; x.fillRect(0, 0, W * .4, H * 7 / 13); x.fillStyle = '#fff'; for (let j = 0; j < 9; j++) for (let i = 0; i < (j % 2 ? 5 : 6); i++) { x.beginPath(); x.arc(13 + i * 25 + (j % 2) * 12, 9 + j * 11, 3, 0, 7); x.fill(); } });
  const leafFlag = canvasTex(400, 200, (x, W, H) => { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#d80621'; x.fillRect(0, 0, 100, H); x.fillRect(300, 0, 100, H); x.beginPath(); [[200, 35], [212, 62], [226, 54], [221, 92], [240, 74], [244, 86], [266, 82], [257, 104], [268, 110], [236, 138], [240, 150], [204, 145], [204, 175], [196, 175], [196, 145], [160, 150], [164, 138], [132, 110], [143, 104], [134, 82], [156, 86], [160, 74], [179, 92], [174, 54], [188, 62]].forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.fill(); });
  const cloth = (map, w, h, x, yy, z) => { for (const s of [-1, 1]) add(up, new T.PlaneGeometry(w, h), lam('#fff', { map, emissive: '#fff', emissiveMap: map, emissiveIntensity: .45 }), x + s * .03, yy, z, m => { m.rotation.y = s * Math.PI / 2; }); };
  const main = C(e.home).getHSL({}).l < .04 ? '#26262b' : e.home;
  look.titles.forEach((year, i) => { const per = 9, row = Math.floor(i / per), n = Math.min(per, look.titles.length - row * per), z = (i % per - (n - 1) / 2) * 2.9;
    cloth(canvasTex(200, 320, (x, W, H) => { const light = e.at === 'BOS'; x.fillStyle = light ? '#f4f4ee' : main; x.fillRect(0, 0, W, H); x.strokeStyle = light ? main : e.trim; x.lineWidth = 12; x.strokeRect(10, 10, W - 20, H - 20); x.textAlign = 'center'; x.fillStyle = light ? main : inkOn(main); fit(x, 'NBA', 150, 64); x.fillText('NBA', W / 2, 90); fit(x, 'CHAMPIONS', 160, 44); x.fillText('CHAMPIONS', W / 2, 142); fit(x, String(year), 160, 96); x.fillText(String(year), W / 2, 250); }), 2.4, 3.84, -21 - row * 4, R - 5.2, z); });
  cloth(flag, 7, 3.7, 24, R - 7.6, e.at === 'TOR' ? 4.4 : 0); if (e.at === 'TOR') cloth(leafFlag, 7, 3.5, 24, R - 7.6, -4.4);
  boards(up, v, e, look);
}

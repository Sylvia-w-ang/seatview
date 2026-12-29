// The view from a seat: builds each venue in three.js from the same geometry as the seat map.
import { made, measure, power, real, small, CAST } from './real.js';
import * as T from './vendor/three.module.min.js';
import { BUILDINGS } from './buildings.js';
import { rowIn, slice, heightOf } from './venues.js';
import { building, interior, ribbonTex, suiteTex, frontOf } from './arena.js';

export const C = c => new T.Color(c);
let lifelike = false; // the arenas are lit by a real sky; the older venues are not
export const lam = (color, o = {}) => lifelike && !power.weak ? new T.MeshStandardMaterial({ color, roughness: .7, ...o }) : new T.MeshLambertMaterial({ color, ...o });
export const glow = (color, o = {}) => new T.MeshBasicMaterial({ color, ...o });

export function add(g, geo, mat, x = 0, y = 0, z = 0, f) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); f?.(m); g.add(m); return m; }
export const box = (g, w, h, d, mat, x, y, z, f) => add(g, new T.BoxGeometry(w, h, d), mat, x, y, z, f);

/** Join simple geometries, giving each a vertex colour. */
export function join(parts) {
  const pos = [], nor = [], col = [];
  for (const [geo, color] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, c = C(color);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return out;
}
export const at = (geo, x, y, z) => geo.translate(x, y, z);

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const fit = (x, text, max, size, weight = 800) => {
  do x.font = `${weight} ${size}px "Big Shoulders Display", Impact, sans-serif`; while (x.measureText(text).width > max && (size -= 4) > 10);
};

const LOOK = {
  hockey: { sky: '#15161c', hemi: 2.1, sun: 1.5, stand: '#4a4b55', seat: '#7d1522', wall: '#22232b' },
  basketball: { sky: '#08080b', hemi: .75, sun: .35, stand: '#6a6a72', seat: '#8a5410', wall: '#2a2a31' },
  'arena-concert': { sky: '#0d0714', hemi: .75, sun: .7, stand: '#3d3548', seat: '#51426a', wall: '#1a1124', tint: 1 },
  soccer: { sky: '#9cc9ea', hemi: 2.4, sun: 2.4, stand: '#a9abb0', seat: '#2450b8', wall: '#8b9099' },
  'stadium-concert': { sky: '#4b2b57', hemi: 1.1, sun: .8, stand: '#5a4a60', seat: '#7a4a52', wall: '#3c2a45', tint: 1 },
  theatre: { sky: '#160b08', hemi: 2, sun: 1.5, stand: '#5a3528', seat: '#9c1f28', wall: '#6b4430', tint: 1 },
};

/** Seats in the team's main colour, kept dark enough for a lit arena and never pure black. */
const seatColor = e => { const c = C(e.home), h = c.getHSL({}); return c.setHSL(h.h, Math.min(h.s, .75), Math.max(.13, Math.min(.27, h.l))); };
/** How many rows a section has: usually what its level has. */
const rowsOf = (t, c) => c.rows ?? t.rows;
/** Where to bend a section when drawing it, as shares of its length. */
const even = Array.from({ length: 7 }, (_, i) => i / 6), knots = (c, d) => c.knots ? c.knots(d) : c.curve ? even : [0, 1];
/** A level's sections and gaps, clockwise. */
const round = t => [...t.chunks].sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
/** Concrete steps, front walls and an outer wall, following every section's real curve. */
function stands(v, L, accent, shell, e) {
  const nba = e?.trim;
  const g = new T.Group(), dark = [], pos = [], wall = [], upper = [], glass = [], suites = [], fronts = new Map(v.tiers.map(t => [t, [[], []]]));
  const quad = (out, a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  const strip = (out, c, d0, y0, d1, y1) => {
    const A = knots(c, d0), B = knots(c, d1), p = (t, d, y) => { const [x, z] = c.pos(t, d); return [x, y, z]; };
    for (let i = 0; i + 1 < A.length; i++) quad(out, p(A[i], d0, y0), p(A[i + 1], d0, y0), p(B[i + 1], d1, y1), p(B[i], d1, y1));
  };
  const last = v.tiers.at(-1), end = { back: last.d0 + (Math.max(last.rows, ...last.chunks.map(c => c.wall || 0)) - .5) * last.depth, top: last.y0 + last.rows * last.rise }, outermost = t => t === last || (t.over && t.base === last);
  const wallAt = c => last.d0 + ((c.wall ?? last.rows) - .5) * last.depth; // some stretches of the outside wall stand closer in
  const outside_ = (c, back = end.back) => {
    strip(wall, c, back, 0, back, end.top + 1.2);
    if (v.key !== 'stadium') strip(upper, c, back, end.top + 1.2, back, end.top + 9);
    if (v.key !== 'theatre') { strip(glass, c, back + .12, 2.5, back + .12, 7); strip(glass, c, back + .12, end.top - 5, back + .12, end.top - 3.5); }
  };
  /** The wall behind a level, open in front of the suites people can sit in. */
  const behind = (t, c, back, y0, y1) => {
    const own = t.over ? t.base : t; let y = y0; if (back > own.d0 + (own.rows - .5) * own.depth - .1) for (const b of (own.boxes || []).slice().sort((a, b) => a.y0 - b.y0)) { strip(wall, c, back, y, back, b.y0 + .35); y = b.y0 + 2.7; }
    strip(wall, c, back, y, back, y1);
  };
  for (const { tier: t, chunk: c } of v.sections) {
    if (c.place === 'floor' || t.suite) continue;
    const front = t.d0 - t.depth / 2, n = rowsOf(t, c), from = c.skip || 0; if (!n) continue;
    for (let r = from; r < n; r++) {
      const y = heightOf(t, r), d = front + r * t.depth, q = rowIn(t, c, r); if (!q) continue;
      strip(pos, q, d, y, d + t.depth, y);
      if (t.rise) strip(pos, q, d + t.depth, y, d + t.depth, heightOf(t, r + 1));
    }
    if (t.patches?.includes(c)) continue; // stands inside another section
    const base = t.base_ || 0, edge = front + base * t.depth, low = heightOf(t, base); // where the level usually begins; rows in front of that stand on the floor
    if (from) { const d = front + from * t.depth; if (from > base) strip(pos, c, edge, low, d, low); strip(wall, c, d, from > base ? low : 0, d, heightOf(t, from)); }
    for (const q of c.doors || []) if (!q.patch) { // a tunnel: its floor, and the dark doorway at its back
      const a = Math.max(q.rows[0], from), b = q.rows[1]; if (b <= a) continue; const hole = slice(c, q.end ? L => L - q.w : () => 0, q.end ? L => L : () => q.w), y = heightOf(t, a), d0 = front + a * t.depth, d1 = front + Math.min(b, n) * t.depth, top = heightOf(t, Math.min(b, n));
      strip(pos, hole, d0, y, d1, y); strip(dark, hole, d1 - .02, y, d1 - .02, top);
    }
    const back = front + n * t.depth, top = t.y0 + n * t.rise, next = c.next || t.next;
    if (t.bridge) { strip(wall, c, front, t.y0 - .7, back, t.y0 - .7); strip(wall, c, back, t.y0 - .7, back, top + 1); }
    if (low >= .5 && from >= base) {
      const hang = low > 4 ? 1 : low;
      strip(fronts.get(t)[0], c, edge, low - hang, edge, low + (base && t === v.tiers.find(q => !q.court) ? 0 : .7));
      if (t.y0 > 4 && !nba) strip(fronts.get(t)[1], c, front - .06, t.y0 - .75, front - .06, t.y0 - .15);
    }
    if (outermost(t) && !c.next) { const w = t === last ? wallAt(c) : end.back; if (back < w - .1) strip(pos, c, back, top, w, top); outside_(c, w); }
    else if (v.key !== 'theatre' && low >= .5 && next) { // concourse and suites behind this level
      const full = nba ? Math.max(back, next.over ? next.d0 - next.depth / 2 : next.d0 - next.depth / 2 - (next.d0 - (t.over ? t.base : t).d0 - (t.over ? t.base : t).rows * t.depth)) : back; // behind a shorter section the floor goes on, as high as its last row, to where the wall is
      if (full > back + .05) strip(pos, c, back, top - t.rise, full, top - t.rise);
      behind(t, c, full, top - t.rise, next.y0 + (nba ? -.05 : .2)); if (next.d0 - next.depth / 2 > full + .05) strip(pos, c, full, next.y0 - .05, next.d0 - next.depth / 2, next.y0 - .05);
      if (!nba) for (let i = 0; i < t.suites; i++) { const y = next.y0 - .9 - (t.suites - i) * 3.3; strip(suites, c, back - .06, y + 1, back - .06, y + 2.9); }
    }
  }
  for (const { tier: t, chunk: c } of v.gaps || []) { // a stretch of this level without seats: a deck, open to the court
    if (c.next || t.suite) continue; // another level stands there
    const front = t.d0 + ((t.base_ || 0) - .5) * t.depth, back = t.d0 + (t.rows - .5) * t.depth, next = t.next, y0 = heightOf(t, t.base_ || 0);
    strip(pos, c, front, y0, back, y0); strip(fronts.get(t)[0], c, front, y0 - 1, front, y0 + .9);
    if (next) { behind(t, c, back, y0, next.y0 + .2); strip(pos, c, back, next.y0 - .05, next.d0 - next.depth / 2, next.y0 - .05); }
    else outside_(c);
  }
  if (nba) for (const t of v.tiers.slice(1)) { // side walls, wherever a row stops and what is beside it doesn't go on
    if (t.suite) continue;
    const list = round(t), alone = t.over || t.court, edgeOf = (c, r, k) => c?.name ? rowIn(t, c, r)?.cut?.[k] ?? (rowIn(t, c, r) ? 0 : null) : null;
    list.forEach((c, i) => { for (const [o, k] of [[list[i - 1] || (alone ? null : list.at(-1)), 0], [list[i + 1] || (alone ? null : list[0]), 1]]) for (let r = 0; r < rowsOf(t, c); r++) {
      const mine = edgeOf(c, r, k); const theirs = edgeOf(o, r, 1 - k); if (mine === null || theirs !== null && Math.abs(mine + theirs) < .01) continue; if (mine && c.doors.some(q => q.patch && !!q.end === !!k && r >= q.rows[0] && r < q.rows[1])) continue;
      const q = rowIn(t, c, r), d = t.d0 + (r - .5) * t.depth, y = heightOf(t, r), [x, z] = q.pos(k, d), [X, Z] = q.pos(k, d + t.depth), low = r < (t.base_ || 0) ? 0 : heightOf(t, t.base_ || 0) - (alone && t.y0 ? 1 : .05); quad(wall, [x, low, z], [X, low, Z], [X, y, Z], [x, y, z]); } });
    if (t === last) list.forEach((c, i) => { const o = list[i + 1] || list[0], a = wallAt(c), b = wallAt(o); if (Math.abs(a - b) > .1) { const [x, z] = c.pos(1, a), [X, Z] = c.pos(1, b), y = end.top + 1.2; quad(wall, [x, 0, z], [X, 0, Z], [X, y, Z], [x, y, z]); quad(upper, [x, y, z], [X, y, Z], [X, y + 7.8, Z], [x, y + 7.8, z]); } });
  }
  const mesh = (arr, mat, to = g) => {
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); b.computeVertexNormals();
    to.add(new T.Mesh(b, mat));
  };
  g.standMat = nba ? made({ kind: CAST, color: L.stand }) : lam(L.stand, { side: T.DoubleSide }); g.wallMat = nba ? made({ kind: CAST, color: L.wall }) : lam(L.wall, { side: T.DoubleSide });
  mesh(pos, g.standMat); mesh(wall, g.wallMat); if (dark.length) mesh(dark, lam('#141217', { side: T.DoubleSide }));
  if (upper.length) mesh(upper, g.wallMat, shell);
  if (glass.length && !nba) mesh(glass, lam('#7fb0c4', { side: T.DoubleSide, emissive: '#1d3f4d' }));
  if (suites.length) mesh(suites, lam('#d9b98a', { side: T.DoubleSide, emissive: '#5c4320' }));
  const trim = v.key === 'theatre' ? lam('#c79a4b', { side: T.DoubleSide }) : glow(accent, { side: T.DoubleSide });
  if (nba) details(g, v, e, shell);
  g.fronts = v.tiers.map(t => { const o = new T.Group(), [a, b] = fronts.get(t); if (a.length) mesh(a, g.wallMat, o); if (b.length) mesh(b, trim, o); o.tier = t; g.add(o); return o; });
  return g;
}

/** Light boards, rails, suites, stairs and section numbers for an NBA arena. */
function details(g, v, e, shell) {
  const band = (list, d, y0, y1, scale, off = 0) => { // a strip along these sections, with u in metres / scale
    const p = [], uv = []; let u = 0; for (const c of list) { const D = typeof d === 'function' ? d(c) : d, L = c.len(D), K = knots(c, D); for (let i = 0; i + 1 < K.length; i++) { const a = c.pos(K[i], D), b = c.pos(K[i + 1], D), u0 = (u + L * K[i]) / scale + off, u1 = (u + L * K[i + 1]) / scale + off; p.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]); uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1); } u += L; }
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); b.computeVertexNormals(); return b; };
  g.ribbons = []; const rib = ribbonTex(e), suite = suiteTex(), stairs = [], lines = [], signs = [];
  const gold = lam('#fff', { map: suite, emissive: '#fff', emissiveMap: suite, emissiveIntensity: .75, side: T.DoubleSide }), led = new T.MeshBasicMaterial({ map: rib, side: T.DoubleSide, toneMapped: false }), rail = lam('#c9ccd2', { side: T.DoubleSide });
  g.ribbons.push(rib);
  const black = lam('#121216', { side: T.DoubleSide }), carpet = lam('#3a3640', { side: T.DoubleSide });
  v.tiers.forEach(t => { if (t.court && !t.bridge) return;
    const list = round(t).filter(c => rowsOf(t, c)), front = t.d0 - t.depth / 2, back = front + t.rows * t.depth, top = t.y0 + t.rows * t.rise, next = t.next, o = (geo, mat) => g.add(new T.Mesh(geo, mat));
    if (t.suite) { // a floor, a back wall with its lights on, and walls between them
      const flat = [], rear = t.d0 + 2.3; for (const c of list) { const A = knots(c, front), B = knots(c, rear); for (const [y, up] of [[t.y0, 0], [t.y0 + t.rise, 1]]) for (let i = 0; i + 1 < A.length; i++) { const d = up ? front + t.depth : front, K = up ? knots(c, d) : A, P = [c.pos(K[i], d), c.pos(K[i + 1], d), c.pos(B[i + 1], rear), c.pos(B[i], rear)].map(q => [q[0], y - .01, q[1]]); flat.push(...P[0], ...P[1], ...P[2], ...P[0], ...P[2], ...P[3]); }
        if (c.name) for (const k of [0, 1]) { const [x, z] = c.pos(k, front), [X, Z] = c.pos(k, rear), a = t.y0, b = t.y0 + 2.7; flat.push(x, a, z, X, a, Z, X, b, Z, x, a, z, X, b, Z, x, b, z); } }
      const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(flat, 3)); f.computeVertexNormals(); o(f, carpet);
      o(band(list, rear, t.y0, t.y0 + 2.7, 32), gold); o(band(list, front - .1, t.y0 + .05, t.y0 + .35, 4), black); return; }
    const y0 = heightOf(t, t.base_ || 0), lip = front + (t.base_ || 0) * t.depth; if (y0 > 3) { o(band(list, lip - .08, y0 - .95, y0 + .05, 32), led); if (!t.bridge) o(band(list, lip - .04, y0 + .7, y0 + .73, 4), rail); }
    if (next && !t.over) for (let i = 0; i < t.suites; i++) { const y = next.y0 - .95 - (t.suites - i) * 3.3, open = list.filter(c => !c.next); if (t.boxes?.some(b => b.floor === i) || !open.length) continue; o(band(open, back - .06, y + .85, y + 3, 32), gold); o(band(open, back - .12, y + .55, y + .85, 4), black); }
    if (t === v.tiers.at(-1)) shell.add(new T.Mesh(band(round(t), c => t.d0 + ((c.wall ?? t.rows) - .5) * t.depth - .08, top + 5.4, top + 6.5, 32, .3), led)); // the board along the top of the bowl
  });
  for (const s of v.sections) { const { tier: t, chunk: c } = s; if (t.court && !t.bridge && t.rise < .15 || t.suite) continue; const front = t.d0 - t.depth / 2, n = rowsOf(t, c);
    for (let r = c.skip || 0; r < n; r++) if (rowIn(t, c, r) && !rowIn(t, c, r).cut?.[0]) for (const half of [0, 1]) { const d = front + (r + half * .5) * t.depth, [x, z] = c.pos(0, d), [X, Z] = c.pos(0, d + 1); const y = heightOf(t, r), up = heightOf(t, r + 1) - y; stairs.push([x, y + half * up / 2, z, Math.atan2(X - x, Z - z), half ? up / 2 : .02, t.depth / 2]); }
    if (t.court && !t.bridge) continue; const w = 2.2, d = front + n * t.depth - .12, [x, z] = c.pos(.5, d), yaw = c.face ? c.face(.5, d) : 0; signs.push([s.id, x, t.y0 + n * t.rise + (t === v.tiers.at(-1) ? .75 : .45), z, yaw, w]); }
  const step = new T.InstancedMesh(at(new T.BoxGeometry(1.05, 1, 1), 0, .5, .5), lam('#8b8b94'), stairs.length), nose = new T.InstancedMesh(at(new T.BoxGeometry(1.05, .03, .06), 0, 0, .03), glow('#ffe9ad'), stairs.length), q = new T.Quaternion(), m = new T.Matrix4();
  stairs.forEach(([x, y, z, a, h, d], i) => { q.setFromAxisAngle(UP, a); step.setMatrixAt(i, m.compose(new T.Vector3(x, y, z), q, new T.Vector3(1, h, d))); nose.setMatrixAt(i, m.compose(new T.Vector3(x, y + h + .01, z), q, new T.Vector3(1, 1, 1))); }); g.add(step, nose);
  // Section numbers, all from one picture
  const cols = 10, rows = Math.ceil(signs.length / cols), tex = canvasTex(1280, rows * 64, x => { x.textAlign = 'center'; signs.forEach(([id], i) => { const X = i % cols * 128, Y = Math.floor(i / cols) * 64; x.fillStyle = '#0e0e13'; x.fillRect(X, Y, 128, 64); x.fillStyle = '#fff'; fit(x, id, 112, 56); x.fillText(id, X + 64, Y + 51); }); }), p = [], uv = [];
  signs.forEach(([, x, y, z, a, w], i) => { const c = Math.cos(a), s = Math.sin(a), h = w / 4, L = [x + c * w / 2, z - s * w / 2], R = [x - c * w / 2, z + s * w / 2], u = i % cols / cols, V = 1 - (Math.floor(i / cols) + 1) / rows; p.push(L[0], y - h, L[1], R[0], y - h, R[1], R[0], y + h, R[1], L[0], y - h, L[1], R[0], y + h, R[1], L[0], y + h, L[1]); const u1 = u + 1 / cols, V1 = V + 1 / rows; uv.push(u, V, u1, V, u1, V1, u, V, u1, V1, u, V1); });
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.add(new T.Mesh(b, new T.MeshBasicMaterial({ map: tex, toneMapped: false })));
}
const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0);
function place(mesh, i, s) { mesh.setMatrixAt(i, M.compose(P.set(s.x, s.y, s.z), Q.setFromAxisAngle(UP, s.yaw), S)); }
function surface(g, w, d, margin, scale, draw) {
  const W = w + margin * 2, D = d + margin * 2;
  const tex = canvasTex(Math.round(W * scale), Math.round(D * scale), x => { x.scale(scale, scale); x.translate(W / 2, D / 2); draw(x, W, D); });
  return add(g, new T.PlaneGeometry(W, D), lam('#fff', { map: tex }), 0, .02, 0, m => { m.rotation.x = -Math.PI / 2; });
}
const stroke = (x, color, w) => { x.strokeStyle = color; x.lineWidth = w; };
const L_ = (x, a, b, c, d) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
const O_ = (x, a, b, r, s = 0, e = 7) => { x.beginPath(); x.arc(a, b, r, s, Math.min(e, s + Math.PI * 2)); x.stroke(); };

export const roofY = v => outer(v).top + 8.1;
function scoreboard(g, e, y = 27) {
  const [h, a] = e.names || e.title.split(' vs ');
  const face = canvasTex(640, 400, (x, w, H) => {
    x.fillStyle = '#0c0c12'; x.fillRect(0, 0, w, H);
    x.fillStyle = e.home; x.fillRect(0, 0, w / 2, 250); x.fillStyle = e.away; x.fillRect(w / 2, 0, w / 2, 250);
    x.textAlign = 'center';
    for (const [n, cx, bg] of [[h, w / 4, e.home], [a, w * .75, e.away]]) {
      x.fillStyle = C(bg).getHSL({}).l > .5 ? '#111' : '#fff';
      fit(x, n, w / 2 - 30, 80); x.fillText(n, cx, 100); fit(x, '0', 200, 130); x.fillText('0', cx, 225);
    }
    x.fillStyle = '#fff'; fit(x, '1st  12:00', w - 40, 110); x.fillText('1st  12:00', w / 2, 360);
  });
  const m = glow('#fff', { map: face }), dark = lam('#15151b');
  box(g, 7, 4.4, 7, [m, m, dark, dark, m, m], 0, 15.5, 0);
  for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) box(g, .08, y - 18.5, .08, dark, x, 17.7 + (y - 18.5) / 2, z);
}
const outer = v => { const t = v.tiers.at(-1); return { back: t.d0 + (t.rows - .5) * t.depth, top: t.y0 + t.rows * t.rise + 1.2 }; };
/** The outline of the building, `off` metres outside its back wall, as [x, z] points in order. */
export function outline(v, off = 0) {
  const t = v.tiers.at(-1), out = [];
  for (const c of round(t)) { const d = t.d0 + ((c.wall ?? t.rows) - .5) * t.depth + off, K = knots(c, d); for (const k of c.knots ? K : K.slice(0, -1)) { const p = c.pos(k, d), q = out.at(-1); if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > .05) out.push(p); } }
  if (Math.hypot(out[0][0] - out.at(-1)[0], out[0][1] - out.at(-1)[1]) < .05) out.pop();
  return out;
}
/** A closed skin between rings of points: rings is a list of [points, y]. */
function skin(g, rings, mat) {
  const p = [];
  for (let r = 0; r + 1 < rings.length; r++) { const [A, y0] = rings[r], [B, y1] = rings[r + 1];
    A.forEach((a, i) => { const j = (i + 1) % A.length, b = A[j], c = B[j], d = B[i]; p.push(a[0], y0, a[1], b[0], y0, b[1], c[0], y1, c[1], a[0], y0, a[1], c[0], y1, c[1], d[0], y1, d[1]); }); }
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.computeVertexNormals(); g.add(new T.Mesh(b, mat));
}
/** Arena roof: a shallow dome over the bowl, with trusses inside. */
function roof(g, v, L, y) {
  const { back } = outer(v), edge = outline(v), R = v.r + back, cx = v.hx - v.r;
  const dome = (off, mat) => skin(g, [1, .85, .65, .4, .15, .001].map(k => [edge.map(([x, z]) => [x * k, z * k]), y + off + 7 * (1 - k * k)]), mat);
  dome(0, glow(C(L.wall).multiplyScalar(.45), { side: T.DoubleSide })); dome(.5, lam('#d9d6de', { side: T.DoubleSide }));
  skin(g, [[edge, y - 1.5], [outline(v, 1.2), y - 1], [outline(v, 1.2), y + .3], [edge, y + .5]], lam('#c3bfca', { side: T.DoubleSide }));
  const steel = lam(C(L.wall).multiplyScalar(1.6));
  for (let x = -v.hx - back + 6; x < v.hx + back; x += 9) {
    const o = Math.abs(x) - cx, len = 2 * (v.hz - v.r + (o > 0 ? Math.sqrt(Math.max(0, R * R - o * o)) : R)) - .5;
    box(g, .35, .35, len, steel, x, y - 1.2, 0); box(g, .2, .2, len, steel, x, y - 2.6, 0);
  }
}
/** Stadium roof: a canopy over the upper stand, open above the pitch. */
function canopy(g, v) {
  const { top } = outer(v), white = lam('#eef0f3', { side: T.DoubleSide });
  skin(g, [[outline(v, 1.5), top + 3], [outline(v, -5), top + 6], [outline(v, -13), top + 7.5]], white);
  skin(g, [[outline(v, -13), top + 7.5], [outline(v, -13), top + 6.7]], glow('#fffbe8', { side: T.DoubleSide }));
  outline(v, 1).forEach(([x, z], i) => { if (i % 3 === 0) box(g, .4, 4, .4, white, x, top + 1.4, z); });
}
/** What you see from outside: plaza, facade fins, entrances, name signs and trees. */
function outside(g, v, name, accent) {
  const { back, top } = outer(v), W = v.hx + back, D = v.hz + back, paving = lam('#fff'), M4 = new T.Matrix4(), q = new T.Quaternion();
  add(g, new T.CylinderGeometry(W * 1.45, W * 1.45, .6, 72), paving, 0, -.42, 0); g.ground = paving;
  if (v.key === 'theatre') return;
  const at_ = [], n = v.key === 'stadium' ? 4 : 5;
  for (const c of round(v.tiers.at(-1))) for (let i = 0; i < n; i++) { const t = (i + .5) / n, a = c.pos(t, back), b = c.pos(t, back + 1); at_.push([a, Math.atan2(b[0] - a[0], b[1] - a[1])]); }
  const fins = new T.InstancedMesh(new T.BoxGeometry(.45, top, 1.5), lam('#f3f1f5'), at_.length), one = new T.Vector3(1, 1, 1);
  at_.forEach(([[x, z], yaw], i) => { q.setFromAxisAngle(UP, yaw); fins.setMatrixAt(i, M4.compose(new T.Vector3(x + Math.sin(yaw) * .95, top / 2, z + Math.cos(yaw) * .95), q, one)); }); g.add(fins);
  const sign = canvasTex(1024, 160, (x, w, h) => { x.fillStyle = accent; x.fillRect(0, 0, w, h); x.fillStyle = C(accent).getHSL({}).l > .55 ? '#17111a' : '#fff'; x.textAlign = 'center'; fit(x, name, w - 80, 130); x.fillText(name, w / 2, h * .8); });
  if (v.key === 'arena') add(g.roofSign = new T.Group(), new T.PlaneGeometry(46, 46 * 160 / 1024), glow('#fff', { map: sign }), 0, roofY(v) + 8.2, 0, m => { m.rotation.x = -Math.PI / 2; });
  const sw = v.key === 'stadium' ? 34 : 22;
  for (const s of [-1, 1]) {
    add(g, new T.PlaneGeometry(sw, sw * 160 / 1024), glow('#fff', { map: sign }), 0, top * .56, s * (D + 1.75), m => { if (s < 0) m.rotation.y = Math.PI; });
    box(g, 16, .5, 7, lam('#f3f1f5'), 0, 4.6, s * (D + 4)); box(g, 14, 4.3, 3, lam('#4b7486', { emissive: '#16323d' }), 0, 2.2, s * (D + 2)); for (const x of [-7, 7]) box(g, .5, 4.5, .5, lam('#c9c5ce'), x, 2.2, s * (D + 7));
    box(g, 7, .5, 14, lam('#f3f1f5'), s * (W + 4), 4.6, 0); box(g, 3, 4.3, 12, lam('#4b7486', { emissive: '#16323d' }), s * (W + 2), 2.2, 0);
  }
  const N = 64, leaf = new T.InstancedMesh(join([[at(new T.CylinderGeometry(.25, .35, 2.4, 5), 0, 1.2, 0), '#7a5a43'], [at(new T.IcosahedronGeometry(2, 1), 0, 4, 0), '#5f9a5a']]), new T.MeshLambertMaterial({ vertexColors: true }), N);
  for (let i = 0; i < N; i++) { const a = (i + .5) / N * Math.PI * 2, k = 1.36, x = Math.cos(a) * W * k, z = Math.sin(a) * W * k, sz = .85 + (i * 37 % 10) * .05; leaf.setMatrixAt(i, M4.compose(new T.Vector3(x, -.1, z), q.identity(), one.clone().multiplyScalar(sz))); }
  g.add(leaf);
}

const BUILD = {
  hockey(g, v, e, L) {
    surface(g, 60, 26, 0, 24, x => {
      x.fillStyle = '#8d8794'; x.fillRect(-30, -13, 60, 26); x.beginPath(); x.roundRect(-30, -13, 60, 26, 8.5); x.fillStyle = '#eef6fb'; x.fill(); x.clip();
      stroke(x, '#c8202f', .3); L_(x, 0, -13, 0, 13); stroke(x, '#1c4fae', .3); L_(x, -7.5, -13, -7.5, 13); L_(x, 7.5, -13, 7.5, 13);
      x.fillStyle = e.home; x.beginPath(); x.arc(0, 0, 3.2, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.textAlign = 'center'; fit(x, 'K', 5, 5); x.font = '800 5px "Big Shoulders Display", Impact'; x.fillText('K', 0, 1.8);
      stroke(x, '#1c4fae', .08); O_(x, 0, 0, 4.5); stroke(x, '#c8202f', .08);
      for (const s of [-1, 1]) {
        L_(x, 26 * s, -13, 26 * s, 13); for (const z of [-7, 7]) { O_(x, 20 * s, z, 4.5); x.fillStyle = '#c8202f'; for (const q of [20, 6]) { x.beginPath(); x.arc(q * s, z, .3, 0, 7); x.fill(); } }
        x.fillStyle = '#a9d3ee'; x.beginPath(); x.arc(26 * s, 0, 1.8, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); x.fill(); x.stroke();
      }
    });
    const strip = (y0, y1, off, mat) => {
      const pts = [], R = 8.5 + off;
      for (const [cx, cz, a] of [[21.5, 4.5, 0], [-21.5, 4.5, 1], [-21.5, -4.5, 2], [21.5, -4.5, 3]])
        for (let i = 0; i <= 8; i++) { const t = (a + i / 8) * Math.PI / 2; pts.push([cx + R * Math.cos(t), cz + R * Math.sin(t)]); }
      const p = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; p.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]); });
      const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.computeVertexNormals(); g.add(new T.Mesh(b, mat));
    };
    strip(0, 1.05, .05, lam('#f7f8fa', { side: T.DoubleSide })); strip(0, .2, .02, lam('#f0c62c', { side: T.DoubleSide })); strip(1.05, 1.13, .05, lam(e.home, { side: T.DoubleSide }));
    strip(1.13, 2.9, .05, lam('#cfe6f2', { transparent: true, opacity: .1, side: T.DoubleSide, depthWrite: false }));
    for (const s of [-1, 1]) {
      const red = lam('#d3202f');
      for (const z of [-.92, .92]) box(g, .07, 1.22, .07, red, 26 * s, .61, z);
      box(g, .07, .07, 1.9, red, 26 * s, 1.22, 0); box(g, .9, 1.1, 1.7, lam('#fff', { transparent: true, opacity: .35 }), 26.5 * s, .55, 0);
    }
    add(g, new T.CylinderGeometry(.09, .09, .05, 12), lam('#111'), 0, .06, 0);
    roof(g.shell, v, L, roofY(v)); scoreboard(g.shell, e, roofY(v));
  },
  basketball(g, v, e) { interior(g, v, e); },
  soccer(g, v, e) {
    canopy(g.shell, v);
    box(g, 118, .02, 80, lam('#4f8a3c'), 0, 0, 0);
    surface(g, 105, 68, 2, 14, (x, W, D) => {
      for (let i = 0; i < 20; i++) { x.fillStyle = i % 2 ? '#4a9a3a' : '#57a844'; x.fillRect(-W / 2 + i * W / 20, -D / 2, W / 20 + .1, D); }
      stroke(x, '#fff', .16); x.strokeRect(-52.5, -34, 105, 68); L_(x, 0, -34, 0, 34); O_(x, 0, 0, 9.15);
      for (const s of [-1, 1]) {
        const r = (w, h) => x.strokeRect(s > 0 ? 52.5 - w : -52.5, -h / 2, w, h); r(16.5, 40.3); r(5.5, 18.3);
        const m = s > 0 ? Math.PI : 0; O_(x, 41.5 * s, 0, 9.15, m - .93, m + .93); x.fillStyle = '#fff'; x.beginPath(); x.arc(41.5 * s, 0, .25, 0, 7); x.fill();
      }
    });
    const w = lam('#fff');
    for (const s of [-1, 1]) {
      for (const z of [-3.66, 3.66]) box(g, .13, 2.44, .13, w, 52.5 * s, 1.22, z); box(g, .13, .13, 7.4, w, 52.5 * s, 2.44, 0);
      add(g, new T.BoxGeometry(2, 2.4, 7.3, 6, 7, 20), glow('#fff', { wireframe: true, transparent: true, opacity: .25 }), 53.5 * s, 1.2, 0);
    }
    add(g, new T.IcosahedronGeometry(.16, 2), w, 0, .16, 0);
    const ad = [e.title.split(' vs ')[0], 'Meridian Park'];
    ad.forEach((t, i) => { for (const s of [-1, 1]) {
      const tex = canvasTex(1024, 32, (x, W, H) => { x.fillStyle = i ? '#fff' : e.home; x.fillRect(0, 0, W, H); x.fillStyle = i ? '#15223f' : '#fff'; x.textAlign = 'center'; x.font = '800 24px "Big Shoulders Display", Impact'; for (let k = 0; k < 4; k++) x.fillText(t, 128 + k * 256, 25); });
      add(g, new T.PlaneGeometry(50, .95), glow('#fff', { map: tex }), i ? 26 : -26, .5, 36.5 * s, m => { if (s > 0) m.rotation.y = Math.PI; }); box(g, 50, .95, .08, lam('#3a3f4a'), i ? 26 : -26, .5, 36.56 * s);
    } });
    for (const x of [-1, 1]) for (const z of [-1, 1]) { box(g, 1, 46, 1, lam('#9aa0a8'), 88 * x, 23, 66 * z); box(g, 9, 5, .6, glow('#fffbe8'), 88 * x, 46, 65 * z, m => { m.rotation.y = x * z * .9; }); }
  },
  'arena-concert'(g, v, e, L) { deck(g, 60, 26, '#241c30'); roof(g.shell, v, L, roofY(v)); concert(g, v, e, { x: v.stageFront, w: 20, depth: 11, h: 1.8, screen: [15, 8], side: [5, 7], rig: 14 }); },
  'stadium-concert'(g, v, e) { deck(g, 116, 78, '#5b5148'); canopy(g.shell, v); concert(g, v, e, { x: v.stageFront, w: 36, depth: 17, h: 2.4, screen: [24, 12], side: [11, 14], rig: 21 }); },
  theatre(g, v, e) {
    const wall = lam('#7a4a34', { side: T.DoubleSide }), red = lam('#8e1822', { side: T.DoubleSide }), gold = lam('#c79a4b');
    box(g, 46, .02, 60, lam('#3a1a18'), 12, -.02, 0);
    box(g.shell, .4, 21, 60, wall, 34, 10, 0); box(g.shell, 46, .4, 60, lam('#5b3626'), 12, 20, 0);
    for (const s of [-1, 1]) { box(g.shell, 46, 21, .4, wall, 12, 10, 27 * s); for (let x = 3; x < 32; x += 6) { box(g.shell, .7, 19, .5, gold, x, 9.5, 26.6 * s); box(g.shell, .3, .9, .5, glow('#ffe1a6'), x + 3, 7, 26.6 * s); } }
    // Proscenium: a wall with a 21 m opening
    for (const s of [-1, 1]) { box(g, .5, 20, 17, wall, -.4, 10, 19.2 * s); box(g, .8, 11, .7, gold, -.2, 5.5, 10.8 * s); }
    box(g, .5, 9, 22, wall, -.4, 15.5, 0); box(g, .8, .7, 22.3, gold, -.2, 11, 0);
    box(g, 11, 1.1, 22, lam('#a06b3c'), -5.5, .55, 0); box(g, .1, 1.1, 22, lam('#3b2015'), .06, .55, 0);
    const fold = (w, h, x, y, z, ry) => { const p = new T.PlaneGeometry(w, h, Math.ceil(w * 6), 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 7) * .16); p.computeVertexNormals(); add(g, p, red, x, y, z, m => { m.rotation.y = ry; }); };
    fold(22, 10, -10.6, 6.1, 0, Math.PI / 2); fold(3, 10, -.9, 6.1, 9.3, Math.PI / 2); fold(3, 10, -.9, 6.1, -9.3, Math.PI / 2); fold(22, 1.8, -.8, 10.2, 0, Math.PI / 2);
    // Trio: piano, double bass, drums
    const black = lam('#16161b'), Y = 1.1;
    add(g, new T.CylinderGeometry(1, 1, .35, 20), black, -5, Y + .95, 4.2, m => { m.scale.set(1, 1, 1.3); }); box(g, 1.7, .35, .8, black, -5, Y + .95, 5.5);
    box(g, 1.3, .06, .25, lam('#f5f0e4'), -5, Y + 1.15, 5.85); add(g, new T.CylinderGeometry(.98, .98, .04, 20, 1), lam('#26262d'), -5.6, Y + 1.9, 4.2, m => { m.scale.z = 1.3; m.rotation.z = -.95; });
    for (const [x, z] of [[-5.6, 3.6], [-4.4, 3.6], [-5, 5.6]]) box(g, .09, .8, .09, black, x, Y + .4, z);
    box(g, .9, .5, .4, black, -5, Y + .25, 6.6);
    const wood = lam('#8a4a20'); add(g, new T.SphereGeometry(.42, 14, 10), wood, -4.9, Y + .55, .2, m => m.scale.set(.45, 1.1, 1)); add(g, new T.SphereGeometry(.32, 14, 10), wood, -4.9, Y + 1.15, .2, m => m.scale.set(.45, 1, 1)); box(g, .06, .95, .07, black, -4.9, Y + 1.8, .2);
    drums(g, -5.6, Y, -4.4, e.away, .9);
    beams(g.shell, [['#ffd9a0', [-1.5, 10.5, 5], [-5, Y, 4.6], 1.9], ['#ffd9a0', [-1.5, 10.5, 0], [-5.2, Y, .2], 1.5], ['#ffb070', [-1.5, 10.5, -5], [-5.5, Y, -4.4], 1.8]], .1);
  },
};
function drums(g, x, y, z, color, s = 1) {
  const o = new T.Group(); o.position.set(x, y, z); o.scale.setScalar(s); g.add(o);
  const c = lam(color), w = lam('#f4f1ea'), cy = lam('#d9a83c');
  add(o, new T.CylinderGeometry(.32, .32, .45, 20), c, .35, .34, 0, m => { m.rotation.z = Math.PI / 2; }); add(o, new T.CylinderGeometry(.29, .29, .47, 20), w, .36, .34, 0, m => { m.rotation.z = Math.PI / 2; });
  for (const [a, h, b, r] of [[.25, .85, .25, .17], [.25, .85, -.25, .17], [-.1, .45, .65, .22], [-.1, .6, -.6, .18]]) add(o, new T.CylinderGeometry(r, r, .28, 14), c, a, h, b);
  for (const [a, h, b] of [[.2, 1.35, .8], [.2, 1.3, -.85], [-.1, 1, -1]]) { add(o, new T.CylinderGeometry(.28, .28, .015, 18), cy, a, h, b, m => { m.rotation.z = -.2; }); box(o, .03, h, .03, lam('#888'), a, h / 2, b); }
  add(o, new T.CylinderGeometry(.18, .18, .1, 14), lam('#30303a'), -.6, .5, -.1); box(o, .05, .5, .05, lam('#888'), -.6, .25, -.1);
}
export function beams(g, list, opacity) {
  for (const [color, a, b, r] of list) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), len = A.distanceTo(B), geo = new T.CylinderGeometry(.12, r, len, 20, 1, true);
    add(g, geo, glow(color, { transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 0, 0, 0, m => {
      m.position.copy(A).lerp(B, .5); m.quaternion.setFromUnitVectors(UP, A.clone().sub(B).normalize()); m.beam = { A, B, len, opacity }; });
    add(g, new T.SphereGeometry(.22, 8, 6), glow(C(color).lerp(C('#fff'), .6)), ...a);
  }
}
/** A covered floor, in small tiles: one huge rectangle loses depth accuracy close up and cuts through the chairs. */
function deck(g, w, d, color) { add(g, new T.PlaneGeometry(w, d, Math.ceil(w / 3), Math.ceil(d / 3)), lam(color), 0, .02, 0, o => { o.rotation.x = -Math.PI / 2; }); }
function concert(g, v, e, o) {
  const k = o.w / 20, x0 = o.x, back = x0 - o.depth, steel = lam('#6d6878'), black = lam('#17131f');
  box(g, o.depth, o.h, o.w, black, x0 - o.depth / 2, o.h / 2, 0); box(g, o.depth, .05, o.w, lam('#4a4058'), x0 - o.depth / 2, o.h, 0);
  box(g, .06, .16, o.w, glow(e.home), x0 + .03, o.h - .12, 0);
  const art = (w, h, close) => canvasTex(w, h, (x, W, H) => {
    const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, e.away); gr.addColorStop(1, e.home); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.globalAlpha = .3; x.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(W / 2, H * 1.05, W * (.62 - i * .08), 0, 7); x.globalAlpha = .1; x.fill(); }
    x.globalAlpha = 1; x.textAlign = 'center'; x.fillStyle = '#fff'; fit(x, e.title, W * .88, H * .5); x.fillText(e.title, W / 2, H * .5);
  });
  const scr = (w, h, y, z, close) => { box(g, .3, h + .4, w + .4, black, back + .8, y, z); add(g, new T.PlaneGeometry(w, h), glow('#fff', { map: art(close ? 400 : 1024, Math.round((close ? 400 : 1024) * h / w), close) }), close ? x0 - 1.2 : back + 1, y, z, m => { m.rotation.y = Math.PI / 2; }); };
  scr(o.screen[0], o.screen[1], o.h + 1.2 * k + o.screen[1] / 2, 0);
  for (const s of [-1, 1]) {
    const z = s * (o.w / 2 + o.side[0] / 2 + .6); box(g, .5, o.side[1] + .4, o.side[0] + .4, black, x0 - 1.6, o.h + 1 + o.side[1] / 2, z);
    add(g, new T.PlaneGeometry(...o.side), glow('#fff', { map: art(400, Math.round(400 * o.side[1] / o.side[0]), true) }), x0 - 1.3, o.h + 1 + o.side[1] / 2, z, m => { m.rotation.y = Math.PI / 2; });
    for (const x of [x0 - .6, back + .5]) box(g, .5, o.rig, .5, steel, x, o.rig / 2, s * o.w / 2);
    for (let i = 0; i < 7; i++) box(g, .7, .55, 1.1, black, x0 + .2 - i * i * .03, o.rig - 1.4 - i * .6, s * (o.w / 2 - .9)); // speakers
    box(g.shell, o.depth, .4, .4, steel, x0 - o.depth / 2, o.rig, s * o.w / 2);
  }
  box(g.shell, .5, .5, o.w, steel, x0 - .6, o.rig, 0); box(g.shell, .5, .5, o.w, steel, back + 2.5, o.rig, 0);
  const cx = x0 - 3 * k, Y = o.h, cols = [e.home, e.away, '#fff'];
  box(g, .04, 1.5, .04, steel, x0 - 1.35, Y + .75, 0);
  for (const s of [-1, 1]) { box(g, .08, .45, .34, lam(s > 0 ? '#d8402f' : '#e9d9b0'), cx + .3, Y + .4, s * 4 * k, m => { m.rotation.z = .2; }); box(g, .05, .75, .07, lam('#5a3a22'), cx + .2, Y + .95, s * 4 * k, m => { m.rotation.z = .2; }); for (let i = 0; i < 2; i++) box(g, .5, 1.2, .8, black, back + 3, Y + .6, s * (3.4 * k + i)); }
  box(g, 2.6, .6, 3, black, back + 4, Y + .3, 0); drums(g, back + 4, Y + .6, 0, e.home, 1.1);
  const list = []; for (let i = 0; i < 8; i++) { const z = (i - 3.5) * o.w / 8; list.push([cols[i % 2], [x0 - .6, o.rig - .4, z], [i % 3 ? x0 + (i % 3) * 7 * k : x0 - 2.5 * k, i % 3 ? 3.5 : Y, z * (i % 3 ? 1.5 : .5)], (i % 3 ? 1.6 : 1) * k]); }
  beams(g.shell, [...list, ['#fff', [x0 + 6 * k, o.rig, 0], [x0 - 1.8, Y, 0], 1.3]], .13);
}

const FLAT = v => (v.key === 'theatre' ? [12, 5, 0] : [0, 3, 0]);

/**
 * One canvas, two ways to look: 'model' turns the whole venue in your hands, and every seat on it can be clicked;
 * 'seat' puts you in a seat. In the model, `focus` is the block of seats the camera has moved in on, if any.
 * onPick(seat) and onHover(seat or null) report the seat under the pointer, onFocus(section or null) a zoom in or out.
 */
export class SeatView {
  constructor(canvas) {
    this.canvas = canvas;
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.cam = new T.PerspectiveCamera(62, 1, .08, 500);
    this.mode = this.look_ = 'model'; this.roof = false; this.info = null; this.aim = { x: 0, y: 0 }; this.lean = { x: 0, y: 0 }; this.tilted = { yaw: 0, pitch: 0 }; this.intro = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.ray = new T.Raycaster(); this.home();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement);
    canvas.addEventListener('pointerdown', e => { if (this.opening && this.roof) { e.stopImmediatePropagation(); this.setRoof(false); this.onRoof?.(); } }); // a press skips the opening, and does nothing else
    this.controls();
  }
  /** Put both cameras back to where they start. */
  /** Where the camera stands before anyone turns it: the main entrance with the roof on, the long side of the court with it off. */
  side() { const f = this.roof ? frontOf(this.event.at) : undefined; return f === undefined ? .62 : (90 - f) * Math.PI / 180 + .42; }
  home() { this.panX = this.panY = 0; this.yaw = this.pitch = 0; this.fov = 62; const hall = this.v?.key === 'theatre'; this.turn = hall ? 1.15 : .62; this.auto = true; if (this.nba) this.turn = this.side(); this.tilt = hall ? .85 : .66; this.reach = 1; }
  load(event, v, venueName) {
    if (this.event === event) return;
    this.dispose(); this.event = event; this.v = v; this.seat = null; this.hoverSeat = this.focus = null; this.mode = this.look_ = 'model'; this.roof = false; this.nba = !!BUILDINGS[event.at]; this.home();
    lifelike = this.nba = !!BUILDINGS[event.at]; const L = this.L = { ...LOOK[event.stage], ...(event.trim && { seat: seatColor(event) }) }, sc = this.scene = new T.Scene(), shell = this.shell = sc.shell = new T.Group(); sc.add(shell);
    this.nba = !!BUILDINGS[event.at]; if (this.nba && measure(this.r)) this.sharp ??= .75; this.prices = false; this.r.toneMapping = this.nba ? T.ACESFilmicToneMapping : T.NoToneMapping; this.r.toneMappingExposure = 1.05; this.r.shadowMap.enabled = this.nba; this.r.shadowMap.autoUpdate = false; this.r.shadowMap.type = T.PCFSoftShadowMap;
    // Light for the event, and plain daylight for the model
    const own = this.own = new T.Group(), day = this.day = new T.Group(); sc.add(own, day);
    own.add(new T.HemisphereLight('#ffffff', C(L.stand), L.hemi));
    const sun = new T.DirectionalLight(L.tint ? C(event.home).lerp(C('#fff'), .45) : '#fff6e8', L.sun);
    sun.position.set(...(L.tint ? [-60, 45, 10] : [30, 80, 45])); own.add(sun);
    if (L.tint) { const f = new T.DirectionalLight('#fff', .9); f.position.set(50, 40, 0); own.add(f); }
    day.add(new T.HemisphereLight('#ffffff', '#b9a9c2', 1.6)); const s1 = new T.DirectionalLight('#fff4e6', 1.6); s1.position.set(50, 90, 70); day.add(s1);
    if (this.nba) { // evening sun outside; inside, the court under its lights and the stands falling into shade
      day.children[0].color.set('#d3daff'); day.children[0].groundColor.set('#5b4a5e'); day.children[0].intensity = 1.15; s1.color.set('#fff0dc'); s1.intensity = 2.6; const f = frontOf(event.at) ?? 90, sunny = (f - 47) * Math.PI / 180; s1.position.set(155 * Math.cos(sunny), 112, 155 * Math.sin(sunny)); /* the sun stands on the side you see first */ s1.castShadow = true; Object.assign(s1.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 20, far: 420 }); s1.shadow.mapSize.set(2048, 2048); s1.shadow.bias = -.0008; s1.shadow.normalBias = .6;
      const pm = new T.PMREMGenerator(this.r); if (real.ready) this.env = pm.fromEquirectangular(real.light); else {      const dusk = canvasTex(256, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4a4b86'); g.addColorStop(.3, '#a57ca6'); g.addColorStop(.47, '#ffd9ae'); g.addColorStop(.52, '#8a7484'); g.addColorStop(1, '#4b4656'); x.fillStyle = g; x.fillRect(0, 0, w, h); }); dusk.mapping = T.EquirectangularReflectionMapping; this.env = pm.fromEquirectangular(dusk); dusk.dispose(); } sc.environment = this.env.texture; pm.dispose(); // what the glass reflects
      if (real.ready) { day.children[0].intensity = 0; s1.color.set('#ffefd8'); s1.intensity = 7.2; sc.backgroundRotation.y = .595 * 2 * Math.PI - Math.PI - sunny; sc.fog = new T.FogExp2(real.haze, 0); s1.shadow.mapSize.setScalar(small || power.weak ? 2048 : 4096); s1.shadow.normalBias = .25; }
      const spot = this.spot = new T.SpotLight('#fff4e2', 3.2, 0, .62, .55, 0); spot.position.set(0, 34, 0); sc.add(spot, spot.target); const fill = this.fill = new T.PointLight('#ffe9cf', 26, 0, .9); fill.position.set(0, 10, 0); sc.add(fill);
    }
    this.built = stands(v, L, event.home, shell, event); sc.add(this.built);
    BUILD[event.stage](sc, v, event, L); this.site = new T.Group(); (this.nba ? building(this.site, v, BUILDINGS[event.at], event) : outside(this.site, v, venueName, event.home)); sc.add(this.site); if (this.site.roofSign) shell.add(this.site.roofSign);
    const chair = join([[at(new T.BoxGeometry(.46, .08, .42), 0, .42, 0), '#fff'], [at(new T.BoxGeometry(.46, .44, .07), 0, .66, .24), '#e4e4e4'], ...(this.nba ? [[at(new T.BoxGeometry(.36, .1, .06), 0, .92, .25), '#cfcfcf']] : [])]);
    const all = [...v.seats, ...(v.closedSeats || [])];
    const seats = this.seats = new T.InstancedMesh(chair, lam('#fff', { vertexColors: true }), all.length); all.forEach((s, i) => { place(seats, i, s); seats.setColorAt(i, C('#fff')); }); sc.add(seats);
    // Invisible sloping sheets just over each block of seats, to find what the pointer is on. Never drawn.
    this.slabs = [];
    const size = { arena: 5, stadium: 7, theatre: 2.6 }[v.key];
    for (const s of v.open) {
      const { tier: t, chunk: c } = s, from = c.skip || 0, n = rowsOf(t, c), p = [], stops = [from, ...(from < (t.base_ || 0) && n > t.base_ ? [t.base_] : []), n];
      for (let j = 0; j + 1 < stops.length; j++) { const a = t.d0 + (stops[j] - .5) * t.depth, b = t.d0 + (stops[j + 1] - .5) * t.depth, y0 = heightOf(t, stops[j]) + .3, y1 = heightOf(t, stops[j + 1]) + .3, cut = Math.min(.2, .5 / c.len(b)), T_ = t => cut + t * (1 - 2 * cut), A = knots(c, a), B = knots(c, b - .4);
        for (let i = 0; i + 1 < A.length; i++) { const P0 = c.pos(T_(A[i]), a), P1 = c.pos(T_(A[i + 1]), a), P2 = c.pos(T_(B[i + 1]), b - .4), P3 = c.pos(T_(B[i]), b - .4); p.push(P0[0], y0, P0[1], P1[0], y0, P1[1], P2[0], y1, P2[1], P0[0], y0, P0[1], P2[0], y1, P2[1], P3[0], y1, P3[1]); } }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide })); m.sec = s; this.slabs.push(m);
    }
    // Pins and row letters are drawn on top of everything, in their own scene
    this.over = new T.Scene(); this.pins = new T.Group(); this.over.add(this.pins); this.hoverPin = this.makePin('#ffb199'); this.hoverPin.visible = false; this.over.add(this.hoverPin);
    if (this.nba) { // a fuller chair, for the few hundred seats around you
      const soft = (w, h, d, r) => { const s = new T.Shape(), a = w / 2 - r, q = h / 2 - r; s.absarc(a, q, r, 0, Math.PI / 2); s.absarc(-a, q, r, Math.PI / 2, Math.PI); s.absarc(-a, -q, r, Math.PI, Math.PI * 1.5); s.absarc(a, -q, r, Math.PI * 1.5, Math.PI * 2); const e = Math.min(d * .3, .025), g = new T.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 2, curveSegments: 4 }); return g.translate(0, 0, -(d / 2 - e)); }; // moulded, not sawn
      const c = [[soft(.44, .42, .1, .07).rotateX(Math.PI / 2 - .06).translate(0, .43, -.01), '#ffffff'], [soft(.44, .4, .08, .07).rotateX(.1).translate(0, .64, .23), '#f2f2f2'], [soft(.4, .2, .07, .07).rotateX(.14).translate(0, .86, .26), '#e2e2e2'], [new T.BoxGeometry(.3, .06, .05).rotateX(.14).translate(0, .96, .27), '#d2d2d2'], [soft(.41, .5, .02, .06).rotateX(.1).translate(0, .66, .275), '#55555c'], [at(new T.BoxGeometry(.05, .42, .06), 0, .2, .1), '#77777f']];
      for (const x of [-.24, .24]) c.push([at(soft(.05, .35, .04, .02).rotateX(Math.PI / 2), x, .63, .04), '#26262b'], [at(new T.BoxGeometry(.035, .24, .05), x, .51, .16), '#33333a']); c.push([at(new T.CylinderGeometry(.045, .038, .07, 10, 1, true), .24, .6, .33), '#26262b']);
      this.close = new T.InstancedMesh(join(c), new T.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), 500); this.close.count = 0; this.close.frustumCulled = false; sc.add(this.close); this.swapped = [];
    }
    this.lifted = 1; this.dress(); clearTimeout(this.opening);
    if (this.nba && !this.calm.matches) { this.roof = true; this.turn = this.side(); this.lifted = 0; this.dress(); const wait = this.opening = setTimeout(() => {}, 6e4); // the clock starts once the building is on the screen
      requestAnimationFrame(() => requestAnimationFrame(() => { if (this.opening === wait) { clearTimeout(wait); this.opening = setTimeout(() => { if (this.roof && this.mode === 'model') { this.setRoof(false); this.onRoof?.(); } }, 1800); } })); } // see the arena first, then the roof lifts off
  }
  /** Swap the simple chairs near you for detailed ones, and back. */
  upClose(on) {
    if (!this.close) return; const zero = new T.Matrix4().makeScale(0, 0, 0), all = this.v.seats; for (const i of this.swapped) place(this.seats, i, all[i]); this.swapped = []; const s = this.seat;
    if (on && s) { const near = all.filter(x => Math.abs(x.x - s.x) < 9 && Math.abs(x.z - s.z) < 9 && Math.abs(x.y - s.y) < 6 && x !== s).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z)).slice(0, 500), c = C(this.L.seat); near.forEach((x, k) => { place(this.close, k, x); this.close.setColorAt(k, c); this.seats.setMatrixAt(x.i, zero); this.swapped.push(x.i); }); this.seats.setMatrixAt(s.i, zero); this.swapped.push(s.i); this.close.count = near.length; this.close.instanceMatrix.needsUpdate = true; if (this.close.instanceColor) this.close.instanceColor.needsUpdate = true; } else this.close.count = 0;
    this.seats.instanceMatrix.needsUpdate = true;
  }
  makePin(color) {
    const pin = new T.Group(), m = glow(color, { depthTest: false, transparent: true });
    add(pin, new T.ConeGeometry(.8, 3, 14), m, 0, 1.5, 0, o => { o.rotation.x = Math.PI; }); add(pin, new T.SphereGeometry(1.15, 16, 12), m, 0, 3.6, 0); return pin;
  }
  /** Show what each mode needs: a cutaway, price-coloured model, or the event as it looks on the night. */
  dress() {
    const m = this.look_ === 'model', L = this.L, i = this.info, sc = this.scene; if (!sc) return;
    this.own.visible = !m; this.day.visible = m; this.shell.visible = !m || this.roof; if (this.rows) this.rows.visible = m && !this.roof;
    if (this.nba) { this.site.full.visible = m && (this.roof || this.lifted < 1); sc.environmentIntensity = m ? (real.ready ? .62 : .6) : real.ready ? .42 : .12; const open_ = this.site.full.visible; this.spot.intensity = m ? (real.ready ? 0 : .9) : real.ready ? 2.7 : 3.2; this.fill.intensity = m ? (real.ready ? 0 : 8) : 26; this.r.toneMappingExposure = m ? (real.ready ? .74 : open_ ? 1.25 : 1) : real.ready ? 1.3 : 1.05; if (sc.fog) sc.fog.density = m ? .00085 : 0; this.site.edge.visible = !this.site.full.visible; this.site.visible = m; this.shell.visible = !m; this.built.visible = this.seats.visible = !m || !this.roof || this.lifted > 0; this.upClose(!m); this.r.shadowMap.needsUpdate = true; }
    this.pins.visible = m && !this.roof; if (!m) this.hoverPin.visible = false;
    // The theatre's balconies overhang: slice off whatever is above the rows being chosen from
    const slice = m && this.focus && this.v.key === 'theatre', t = this.focus?.tier;
    this.slice = slice ? [new T.Plane(new T.Vector3(0, -1, 0), t.y0 + (t.rows - 1) * t.rise + 1.02)] : [];
    for (const f of this.built.fronts) f.visible = !slice || f.tier.y0 <= t.y0;
    sc.background = this.nba ? (m ? this.sky ||= real.sky || canvasTex(8, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2b2350'); g.addColorStop(.45, '#8a4f7d'); g.addColorStop(.8, '#e79a78'); g.addColorStop(1, '#f3c79a'); x.fillStyle = g; x.fillRect(0, 0, w, h); }) : C(L.sky)) : C(m ? i?.back || '#efe4f3' : L.sky); if (!this.nba) sc.fog = !m && this.v.key === 'stadium' ? new T.Fog(L.sky, 120, 420) : null;
    if (this.nba) { this.built.standMat.color.set(L.stand); this.built.wallMat.color.set(m ? '#4a4852' : L.wall); return this.paint(); }
    this.built.standMat.color.set(m ? i?.concrete || '#d5ccda' : L.stand); this.built.wallMat.color.set(m ? i?.wall || '#bfb3c6' : L.wall); this.site.ground.color.set(m ? i?.ground || '#dccfe2' : C(L.stand));
    this.paint();
  }
  paint() {
    const m = this.look_ === 'model', i = this.info, s = this.seats, plain = C(this.L.seat);
    if (m && i) {
      const near = !!this.focus, bands = i.bands.map(C), sold = C(i.sold), hot = C('#ff5436'), warm = C('#ffb199'), free = C('#8a4bd6'), n = this.v.seats.length;
      this.v.seats.forEach((x, k) => s.setColorAt(k, i.mine.has(x.id) ? hot : x === this.hoverSeat ? warm : x.sec.price > i.max || i.taken.has(k) ? sold : this.nba && !this.prices ? plain : near && !this.nba ? free : bands[x.sec.band]));
      for (let k = n; k < s.count; k++) s.setColorAt(k, sold);
    } else for (let k = 0; k < s.count; k++) s.setColorAt(k, plain);
    s.instanceColor.needsUpdate = true;
  }
  /** Sales and colours for the model: { taken, mine, max, bands, sold, back, concrete, wall, ground } */
  setInfo(info) {
    this.info = info; this.pins.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.pins.clear();
    for (const id of info.mine) { const x = this.v.byId.get(id), p = this.makePin('#ff5436'); p.position.set(x.x, x.y + 1, x.z); this.pins.add(p); }
    if (this.look_ === 'model') { this.dress(); this.draw(); } }
  setRoof(on) {
    this.roof = on; clearTimeout(this.opening); this.opening = null; if (!this.nba) { this.dress(); return this.draw(); }
    cancelAnimationFrame(this.lifting); const from = this.lifted, to = on ? 0 : 1, t0 = performance.now(), full = this.site.full, turn = this.turn; if (this.auto) this.turn = this.side();
    const step = now => { const t = this.calm.matches ? 1 : Math.min(1, (now - t0) / 1300), k = t * t * (3 - 2 * t); this.lifted = from + (to - from) * k; full.position.y = this.lifted ** 2 * 150; if (t === 1) this.dress(); this.draw(); if (t < 1 && this.site?.full === full) this.lifting = requestAnimationFrame(step); };
    this.lifted = Math.max(.001, Math.min(.999, from)); this.dress(); this.lifting = requestAnimationFrame(step); if (this.mode === 'model' && !this.focus) this.fly_(Math.abs(this.turn - turn) > .2);
  }
  setPrices(on) { this.prices = on; this.paint(); this.draw(); }
  /** Where the camera belongs right now. */
  pose() {
    const o = new T.Object3D(), k = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    if (this.mode === 'model' || !this.seat) {
      if (this.focus) return this.closeUp(k);
      const { back } = outer(this.v), c = new T.Vector3(...FLAT(this.v)), size = this.v.key === 'theatre' ? 24 : this.v.hx + back, tilt = this.roof && this.nba ? this.tilt * .52 : this.tilt; if (this.nba) c.y = this.roof ? 14 : 8;
      const d = (this.roof && this.nba ? this.site.size * 2.15 : size * 2.45) / Math.min(1.15, k) * this.reach, e = new T.Vector3(Math.sin(this.turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(this.turn) * Math.cos(tilt)).multiplyScalar(d).add(c);
      const cam = new T.PerspectiveCamera(); cam.position.copy(e); cam.lookAt(c);
      return { p: e, q: cam.quaternion, fov: 46, near: Math.max(1, d * .05), far: this.nba ? 6000 : d * 4 + 300 };
    }
    const s = this.seat, fwd = .05, [fx, fy, fz] = this.v.focal;
    o.position.set(s.x - Math.sin(s.yaw) * fwd, s.y + 1.2, s.z - Math.cos(s.yaw) * fwd);
    const pitch = this.pitch + this.tilted.pitch - this.lean.y * .5 + this.intro * .16, yaw = this.yaw + this.tilted.yaw - this.lean.x * 1.1 + this.intro * .6;
    const dx = fx - o.position.x, dy = fy - o.position.y, dz = fz - o.position.z;
    o.rotation.set(Math.max(-1.4, Math.min(1.2, Math.atan2(dy, Math.hypot(dx, dz)) + pitch)), Math.atan2(-dx, -dz) + yaw, 0, 'YXZ');
    return { p: o.position, q: o.quaternion, fov: this.fov, near: .08, far: 500 };
  }
  /** In front of and above the focused section, square to its rows. */
  closeUp(k) {
    const s = this.focus, { tier: t, chunk: c } = s, R = rowsOf(t, c), F = c.skip || 0, H = (R - F) * t.depth, W = c.len(t.d0 + R * t.depth), lean = this.v.key === 'theatre' ? 1.12 : .9, tan = Math.tan(23 * Math.PI / 180);
    const d = (Math.max(W * .54 / (tan * k), H * .6 / tan) + H * .3) * this.reach, [mx, mz] = c.pos(.5, t.d0 + F * t.depth + H / 2), a = s.mid.yaw + Math.PI, hx = Math.sin(a), hz = Math.cos(a);
    this.panX = Math.max(-W / 2, Math.min(W / 2, this.panX)); this.panY = Math.max(-H / 2, Math.min(H / 2, this.panY)); this.dist = d;
    const at_ = new T.Vector3(mx + hz * this.panX - hx * this.panY, (heightOf(t, F) + heightOf(t, R)) / 2 + .5 + this.panY * t.rise / t.depth, mz - hx * this.panX - hz * this.panY);
    const cam = new T.PerspectiveCamera(); cam.position.set(hx * Math.cos(lean), Math.sin(lean), hz * Math.cos(lean)).multiplyScalar(d).add(at_); cam.lookAt(at_);
    return { p: cam.position, q: cam.quaternion, fov: 46, near: Math.max(.5, d * .15), far: this.nba ? 6000 : d * 4 + 300 };
  }
  /** Close in on a section to pick seats, or pass null for the whole venue. While in a seat, this only sets what the model shows next. */
  focusOn(sec) {
    if (this.focus !== sec) {
      this.focus = sec; this.hoverSeat = null; this.panX = this.panY = 0; this.reach = 1; this.roof = false;
      if (this.rows) { this.rows.traverse(o => { o.material?.map?.dispose(); o.material?.dispose(); }); this.over.remove(this.rows); this.rows = null; }
      if (sec) {
        this.rows = new T.Group(); this.over.add(this.rows);
        for (const row of sec.rows) for (const [e, n] of row.length > 1 ? [[row[0], row[1]], [row.at(-1), row.at(-2)]] : [[row[0], row[0]]]) {
          const tex = canvasTex(64, 64, x => { x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); x.fillStyle = '#210b26'; x.textAlign = 'center'; x.font = '700 38px Figtree, sans-serif'; x.fillText(e.id.split('-')[1], 32, 46); });
          const tag = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false })); tag.position.set(e.x + (e.x - n.x) * 1.2, e.y + .7, e.z + (e.z - n.z) * 1.2); tag.scale.setScalar(.55); this.rows.add(tag);
        }
      }
      this.dress();
    }
    if (this.mode === 'model') this.fly_();
  }
  /** Fly from the current view to where pose() now says to be. */
  fly_(round) {
    cancelAnimationFrame(this.fly); this.busy = null; this.onVeil?.(0);
    const sit = this.mode === 'seat' && this.look_ === 'model' && this.now && !this.calm.matches; this.intro = sit ? 1 : 0;
    const to = this.pose(), from = this.now, change = this.look_ !== this.mode, arrive = () => { if (this.look_ !== this.mode) { this.look_ = this.mode; this.dress(); } };
    if (!from || this.calm.matches) { arrive(); this.draw(); return this.live(); }
    const t0 = performance.now(), ms = sit ? 2400 : change ? 1300 : round ? 1500 : 800, lift = change ? 0 : Math.min(6, from.p.distanceTo(to.p) * .12), when = this.mode === 'seat' ? .72 : .2;
    // Going round the building instead of through it: the way there is an arc about the middle of the court
    const eye = p => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(p, new T.Vector3(0, 10, 0), UP)), arc = round && [from, to].map(({ p, q }) => ({ a: Math.atan2(p.x, p.z), r: Math.hypot(p.x, p.z), y: p.y, q: eye(p).invert().multiply(q) }));
    if (arc) { const d = arc[1].a - arc[0].a; arc[1].a -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; }
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), k = t * t * (3 - 2 * t);
      if (t >= when) arrive();
      this.busy = t < 1 ? { p: from.p.clone().lerp(to.p, k), q: from.q.clone().slerp(to.q, k), fov: from.fov + (to.fov - from.fov) * k, near: Math.min(from.near, to.near), far: Math.max(1200, from.far, to.far) } : null;
      if (this.busy && arc) { const [A, B] = arc, mix = n => A[n] + (B[n] - A[n]) * k; this.busy.p.set(Math.sin(mix('a')) * mix('r'), mix('y'), Math.cos(mix('a')) * mix('r')); this.busy.q.copy(eye(this.busy.p)).multiply(A.q.clone().slerp(B.q, k)); }
      else if (this.busy) this.busy.p.y += Math.sin(Math.PI * k) * lift;
      if (change) this.onVeil?.(Math.max(0, 1 - Math.abs(t - when) / .17)); // the lights dim while day turns to night
      this.render(); if (t < 1) this.fly = requestAnimationFrame(step); else this.live();
    };
    this.fly = requestAnimationFrame(step);
  }
  /** While someone sits in a seat: turn towards the action, follow the mouse gently, and let the stage lights move. */
  live() {
    cancelAnimationFrame(this.alive); if (this.calm.matches) return;
    const beams = [], concert = this.v.stageFront !== undefined && this.v.key !== 'theatre'; this.scene.traverse(o => { if (o.beam) beams.push(o); });
    const t0 = performance.now(), end = new T.Vector3(), dir = new T.Vector3(); let last = t0, slow = 0;
    const step = now => {
      if (this.mode !== 'seat' || !this.scene || this.busy) return;
      const dt = Math.min(.1, (now - last) / 1000), s = (now - t0) / 1000, f = 1 - Math.exp(-dt * 4), k = Math.min(1, s / 2.2); last = now;
      slow += (dt - slow) * .1; if (slow > .042 && s > .8 && (this.sharp || 2) > .7) { this.sharp = Math.min(2, devicePixelRatio, this.sharp || 2) * .75; slow = 0; this.resize(); } // slow device: draw fewer pixels
      if (this.intro) this.intro = k < 1 ? 1 - k * k * (3 - 2 * k) : 0;
      this.lean.x += (this.aim.x - this.lean.x) * f; this.lean.y += (this.aim.y - this.lean.y) * f;
      beams.forEach((m, i) => {
        const { A, B, len, opacity } = m.beam, w = Math.min(1, s / 2);
        if (concert) { end.set(B.x + Math.sin(s * .5 + i * 1.3) * 3 * w, B.y, B.z + Math.sin(s * .7 + i * .9) * 5 * w); dir.copy(end).sub(A).normalize(); m.position.copy(A).addScaledVector(dir, len / 2); m.quaternion.setFromUnitVectors(UP, dir.negate()); }
        m.material.opacity = opacity * (1 + (concert ? .5 : .15) * Math.sin(s * 1.1 + i * 2) * w);
      });
      for (const t of this.built?.ribbons || []) t.offset.x = s * .012;
      this.render(); this.alive = requestAnimationFrame(step);
    };
    this.alive = requestAnimationFrame(step);
  }
  /** Look around by moving the phone itself. Resolves to whether that works here; call it from a tap. */
  async followPhone(on) {
    if (this.onTilt) removeEventListener('deviceorientation', this.onTilt); this.onTilt = null; this.tilted = { yaw: 0, pitch: 0 };
    if (!on) return false;
    const D = window.DeviceOrientationEvent; if (!D) return false;
    if (D.requestPermission && await D.requestPermission().catch(() => 'denied') !== 'granted') return false;
    return new Promise(done => {
      let first = null; const rad = Math.PI / 180, q = new T.Quaternion(), e = new T.Euler(), z = new T.Vector3(0, 0, 1), flat = new T.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), f = new T.Vector3();
      this.onTilt = o => {
        if (o.beta === null || o.alpha === null) return;
        q.setFromEuler(e.set(o.beta * rad, o.alpha * rad, -o.gamma * rad, 'YXZ')).multiply(flat).multiply(new T.Quaternion().setFromAxisAngle(z, -(screen.orientation?.angle || 0) * rad));
        f.set(0, 0, -1).applyQuaternion(q); const yaw = Math.atan2(-f.x, -f.z), pitch = Math.asin(Math.max(-1, Math.min(1, f.y)));
        first ||= { yaw, pitch }; this.tilted = { yaw: yaw - first.yaw, pitch: pitch - first.pitch }; if (this.calm.matches) this.draw(); done(true);
      };
      addEventListener('deviceorientation', this.onTilt); setTimeout(() => done(false), 1200);
    });
  }
  /** Remember a seat as the one to look from. */
  mark(s) { this.seat = s; }
  /** Fly to a seat and face the action. */
  go(s) { this.mark(s); this.yaw = this.pitch = 0; this.aim = { x: 0, y: 0 }; this.lean = { x: 0, y: 0 }; this.fov = 62; this.mode = 'seat'; this.setHover(null); this.fly_(); }
  showModel() { if (this.mode === 'model') return; this.mode = 'model'; this.roof = false; this.lifted = 1; this.fly_(); }
  render() {
    this.canvas.style.touchAction = this.mode === 'model' && this.reach >= .9 ? 'pan-y' : 'none'; // swiping up or down scrolls the page, until zoomed in
    if (!this.scene || !this.w || !this.canvas.clientWidth) return; // nothing to draw while its page is hidden
    const a = this.now = this.busy || this.pose(), c = this.cam;
    c.position.copy(a.p); c.quaternion.copy(a.q); c.fov = a.fov; c.near = a.near; c.far = a.far; c.updateProjectionMatrix();
    for (const p of [...this.pins.children, this.hoverPin]) p.scale.setScalar(Math.max(.18, c.position.distanceTo(p.position) * .0085)); // the same size on screen at any distance
    this.r.clippingPlanes = this.slice || []; this.r.autoClear = true; this.r.render(this.scene, c);
    this.r.clippingPlanes = []; this.r.autoClear = false; this.r.render(this.over, c);
  }
  draw() { cancelAnimationFrame(this.q); this.q = requestAnimationFrame(() => this.render()); }
  resize() {
    const p = this.canvas.parentElement; this.w = p.clientWidth; if (!this.w) return;
    this.r.setPixelRatio(Math.min(this.sharp || 2, devicePixelRatio)); this.r.setSize(this.w, p.clientHeight, false);
    this.cam.aspect = this.w / p.clientHeight; this.render();
  }
  /** Zoom by a factor. Zooming in on the whole venue moves in on the seats at the pointer; zooming out from them goes back. */
  zoom(f, e) {
    if (this.mode === 'model') {
      const to = this.reach * f;
      if (!this.focus && to < .6 && f < 1 && !this.roof) { if (!this.busy) this.onFocus?.(((e && this.under(e)) || this.seat).sec); return; }
      if (this.focus && to > 1.5) { if (!this.busy) this.onFocus?.(null); return; }
      this.reach = Math.max(.25, Math.min(this.focus ? 1.5 : 1, to));
    } else this.fov = Math.max(14, Math.min(85, this.fov * f));
    this.draw();
  }
  look(dx, dy) {
    if (this.mode === 'model' && this.focus) { this.panX -= dx * this.dist; this.panY += dy * this.dist; }
    else if (this.mode === 'model') { this.auto = false; this.turn -= dx * 2.2; this.tilt = Math.max(.08, Math.min(1.5, this.tilt + dy * 2.2)); }
    else { this.yaw += dx; this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + dy)); }
    this.draw();
  }
  reset() { this.home(); this.draw(); }
  /** The seat under a pointer event, or the closest one a few pixels off it (more for a finger), or null. */
  under(e) {
    const hit = this.seatAt(e.clientX, e.clientY); if (hit) return hit;
    for (const r of e.pointerType === 'touch' ? [8, 16, 24] : [6, 12, 18]) for (let k = 0; k < 8; k++) {
      const s = this.seatAt(e.clientX + r * Math.cos(k * Math.PI / 4), e.clientY + r * Math.sin(k * Math.PI / 4)); if (s) return s;
    }
    return null;
  }
  seatAt(x, y) {
    if (this.mode !== 'model' || this.roof || this.busy || !this.scene) return null;
    const b = this.canvas.getBoundingClientRect(), ray = this.ray.ray, p = new T.Vector3();
    this.ray.setFromCamera(new T.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), this.cam);
    const nearest = (sec, limit) => { let best = null; for (const s of sec.seats) { const d = ray.distanceSqToPoint(p.set(s.x + Math.sin(s.yaw) * .1, s.y + .6, s.z + Math.cos(s.yaw) * .1)); if (d < limit) { limit = d; best = s; } } return best; };
    const top = this.slice?.length ? this.focus.tier.y0 : Infinity, own = this.focus && nearest(this.focus, .4); if (own) return own;
    const hit = this.ray.intersectObjects(this.slabs.filter(m => m.sec.tier.y0 <= top), false)[0]; if (!hit) return null;
    const n = hit.face.normal; if (ray.direction.dot(n) * Math.sign(n.y) >= 0) return null; // seen from below or behind: that's a wall
    return nearest(hit.object.sec, 1.5);
  }
  setHover(seat) {
    if (seat === this.hoverSeat) return; this.hoverSeat = seat;
    this.hoverPin.visible = !!seat && this.look_ === 'model'; if (seat) this.hoverPin.position.set(seat.x, seat.y + 1, seat.z);
    if (this.look_ === 'model') { this.paint(); this.draw(); } this.onHover?.(seat);
  }
  /** The seat next to s: along the row, on into the next block, or a row up or down. */
  beside(s, along, up) {
    if (this.v.clockwise) along = -along; // seats are numbered the other way round
    const rows = s.sec.rows; if (up) { const row = rows[s.r + up]; return row ? row[Math.max(0, Math.min(row.length - 1, Math.round(s.k + (row.length - rows[s.r].length) / 2)))] : s; }
    if (rows[s.r][s.k + along]) return rows[s.r][s.k + along];
    const ring = this.v.sections.filter(x => x.tier === s.sec.tier), i = ring.indexOf(s.sec) + along, next = ring[s.sec.chunk.place === 'fan' || s.sec.chunk.place === 'floor' ? i : (i + ring.length) % ring.length];
    const to = next && !next.closed ? next.rows[s.r]?.at(along > 0 ? 0 : -1) : null; return to && Math.hypot(to.x - s.x, to.z - s.z) < 12 ? to : s; // not across a gap
  }
  controls() {
    const c = this.canvas, pts = new Map(); let gap = 0, moved = 0;
    const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); if (!pts.size) moved = 0; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { gap = spread(); moved = 99; } });
    c.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse' && !e.buttons) pts.clear(); // a release we never heard about
      const p = pts.get(e.pointerId);
      if (!p && this.mode === 'seat') { if (e.pointerType === 'mouse' && !this.busy) { const b = c.getBoundingClientRect(); this.aim = { x: (e.clientX - b.left) / b.width - .5, y: (e.clientY - b.top) / b.height - .5 }; } return; }
      if (!p) { if (e.pointerType === 'mouse') { const s = this.under(e); this.setHover(s); c.style.cursor = s ? 'pointer' : ''; } return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 8) return;
      if (pts.size === 2) { const g = spread(); if (g > 0 && gap > 0) { const [a, b] = [...pts.values()]; this.zoom(gap / g, { clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }); } gap = g; }
      else { const k = this.cam.fov * Math.PI / 180 / c.clientHeight; this.look(dx * k, dy * k); }
    });
    c.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (moved < 8 && !pts.size) { const s = this.under(e); if (s) this.onPick?.(s); } });
    for (const lost of ['pointercancel', 'lostpointercapture']) c.addEventListener(lost, e => pts.delete(e.pointerId));
    c.addEventListener('webglcontextrestored', () => setTimeout(() => { this.paint(); this.draw(); }));
    c.addEventListener('pointerleave', () => { if (!pts.size) this.setHover(null); });
    c.addEventListener('wheel', e => {
      if (e.deltaY > 0 && !e.ctrlKey && this.mode === 'model' && !this.focus && !this.busy && this.reach >= 1) return; // fully zoomed out: let the page scroll
      e.preventDefault(); this.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0025), e);
    }, { passive: false });
    c.addEventListener('keydown', e => {
      const a = { ArrowLeft: [.1, 0], ArrowRight: [-.1, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key];
      if (this.mode === 'model' && this.focus && !this.busy) { // walk from seat to seat
        if (e.key === 'Escape') { e.preventDefault(); return this.onFocus?.(null); }
        const s = this.hoverSeat || (this.seat?.sec === this.focus ? this.seat : this.focus.mid);
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return this.onPick?.(s); }
        // Seen from the front, row A is nearest and seats run the other way
        const d = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
        if (d) { e.preventDefault(); const to = this.beside(s, ...d); if (to.sec !== this.focus) this.onFocus?.(to.sec); return this.setHover(to); }
      }
      if (this.mode === 'model' && !this.focus && e.key === 'Enter' && this.seat) { this.onFocus?.(this.seat.sec); this.setHover(this.seat); } else if (a) this.look(...a); else if (e.key === '+' || e.key === '=') this.zoom(.85); else if (e.key === '-') this.zoom(1.18); else if (e.key === 'Home') this.reset(); else return;
      e.preventDefault();
    });
  }
  dispose() {
    cancelAnimationFrame(this.fly); cancelAnimationFrame(this.q); cancelAnimationFrame(this.lifting); clearTimeout(this.opening); this.opening = null; this.busy = this.now = null;
    const drop = o => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.map_?.dispose(); m?.dispose?.(); } o.dispose?.(); };
    this.scene?.traverse(drop); this.over?.traverse(drop); this.slabs?.forEach(drop); this.rows = this.slice = null; this.env?.dispose(); this.env = this.sky = null; this.scene = null; this.event = null;
  }
}

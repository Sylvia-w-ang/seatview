// The view from a seat: builds each venue in three.js from the same geometry as the seat map.
import * as T from './vendor/three.module.min.js';

const C = c => new T.Color(c);
const lam = (color, o = {}) => new T.MeshLambertMaterial({ color, ...o });
const glow = (color, o = {}) => new T.MeshBasicMaterial({ color, ...o });

function add(g, geo, mat, x = 0, y = 0, z = 0, f) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); f?.(m); g.add(m); return m; }
const box = (g, w, h, d, mat, x, y, z, f) => add(g, new T.BoxGeometry(w, h, d), mat, x, y, z, f);

/** Join simple geometries, giving each a vertex colour. */
function join(parts) {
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
const at = (geo, x, y, z) => geo.translate(x, y, z);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const fit = (x, text, max, size, weight = 800) => {
  do x.font = `${weight} ${size}px "Big Shoulders Display", Impact, sans-serif`; while (x.measureText(text).width > max && (size -= 4) > 10);
};

const LOOK = {
  hockey: { sky: '#15161c', hemi: 2.1, sun: 1.5, stand: '#4a4b55', seat: '#7d1522', wall: '#22232b' },
  basketball: { sky: '#17130f', hemi: 1.9, sun: 1.5, stand: '#4d4741', seat: '#8a5410', wall: '#28221c' },
  'arena-concert': { sky: '#0d0714', hemi: .75, sun: .7, stand: '#3d3548', seat: '#51426a', wall: '#1a1124', tint: 1 },
  soccer: { sky: '#9cc9ea', hemi: 2.4, sun: 2.4, stand: '#a9abb0', seat: '#2450b8', wall: '#8b9099' },
  'stadium-concert': { sky: '#4b2b57', hemi: 1.1, sun: .8, stand: '#5a4a60', seat: '#7a4a52', wall: '#3c2a45', tint: 1 },
  theatre: { sky: '#160b08', hemi: 2, sun: 1.5, stand: '#5a3528', seat: '#9c1f28', wall: '#6b4430', tint: 1 },
};

/** Concrete steps, front walls and an outer wall, following every section's real curve. */
function stands(v, L, accent) {
  const g = new T.Group(), pos = [], ribbon = [], wall = [];
  const quad = (out, a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  const strip = (out, c, d0, y0, d1, y1) => {
    const n = c.curve ? 6 : 1;
    for (let i = 0; i < n; i++) {
      const p = (t, d, y) => { const [x, z] = c.pos(t, d); return [x, y, z]; };
      quad(out, p(i / n, d0, y0), p((i + 1) / n, d0, y0), p((i + 1) / n, d1, y1), p(i / n, d1, y1));
    }
  };
  for (const { tier: t, chunk: c } of v.sections) {
    if (c.place === 'floor') continue;
    const front = t.d0 - t.depth / 2;
    for (let r = 0; r < t.rows; r++) {
      const y = t.y0 + r * t.rise, d = front + r * t.depth;
      strip(pos, c, d, y, d + t.depth, y);
      if (t.rise) strip(pos, c, d + t.depth, y, d + t.depth, y + t.rise);
    }
    const back = front + t.rows * t.depth, top = t.y0 + t.rows * t.rise;
    if (t.y0 > .5) {
      const hang = t.y0 > 4 ? 1 : t.y0;
      strip(wall, c, front, t.y0 - hang, front, t.y0 + .7);
      if (t.y0 > 4) strip(ribbon, c, front - .06, t.y0 - .75, front - .06, t.y0 - .15);
    }
    if (t === v.tiers.at(-1)) strip(wall, c, back, 0, back, top + (v.key === 'stadium' ? 1.5 : 9));
    else if (v.key !== 'theatre' && t.y0 > .5) { // concourse behind the lower bowl
      const next = v.tiers.at(-1);
      strip(wall, c, back, top - t.rise, back, next.y0 + .2);
    }
  }
  const mesh = (arr, mat) => {
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); b.computeVertexNormals();
    g.add(new T.Mesh(b, mat));
  };
  mesh(pos, lam(L.stand, { side: T.DoubleSide })); mesh(wall, lam(L.wall, { side: T.DoubleSide }));
  if (ribbon.length) mesh(ribbon, v.key === 'theatre' ? lam('#c79a4b', { side: T.DoubleSide }) : glow(accent, { side: T.DoubleSide }));
  return g;
}

const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
function place(mesh, i, s, sy = 1, fwd = 0) {
  Q.setFromAxisAngle(UP, s.yaw);
  mesh.setMatrixAt(i, M.compose(P.set(s.x - Math.sin(s.yaw) * fwd, s.y, s.z - Math.cos(s.yaw) * fwd), Q, S.set(sy ? 1 : 0, sy, sy ? 1 : 0)));
}
function person(shirt, skin = '#c99272', hair) {
  return join([
    [at(new T.CylinderGeometry(.13, .2, .62, 6), 0, .72, 0), shirt],
    [at(new T.IcosahedronGeometry(.11, 1), 0, 1.17, 0), skin],
    ...(hair ? [[at(new T.IcosahedronGeometry(.119, 1).scale(1, .85, 1), 0, 1.205, .03), hair]] : [])]);
}
/** A standing player or musician, about 1.85 m. */
function figure(g, x, z, y, yaw, shirt, legs = '#1b1b20', scale = 1, arms = .35) {
  const parts = [
    [at(new T.CapsuleGeometry(.085, .7, 2, 6), -.12, .44, 0), legs], [at(new T.CapsuleGeometry(.085, .7, 2, 6), .12, .44, 0), legs],
    [at(new T.CapsuleGeometry(.2, .4, 3, 8), 0, 1.15, 0), shirt], [at(new T.IcosahedronGeometry(.13, 2), 0, 1.68, 0), '#c08a6a'],
    [at(new T.CapsuleGeometry(.06, .5, 2, 6).rotateZ(arms), .3, 1.15, 0), shirt], [at(new T.CapsuleGeometry(.06, .5, 2, 6).rotateX(.9), -.24, 1.2, -.18), shirt]];
  return add(g, join(parts), new T.MeshLambertMaterial({ vertexColors: true }), x, y, z, m => { m.rotation.y = yaw; m.scale.setScalar(scale); });
}

function surface(g, w, d, margin, scale, draw) {
  const W = w + margin * 2, D = d + margin * 2;
  const tex = canvasTex(Math.round(W * scale), Math.round(D * scale), x => { x.scale(scale, scale); x.translate(W / 2, D / 2); draw(x, W, D); });
  return add(g, new T.PlaneGeometry(W, D), lam('#fff', { map: tex }), 0, .02, 0, m => { m.rotation.x = -Math.PI / 2; });
}
const stroke = (x, color, w) => { x.strokeStyle = color; x.lineWidth = w; };
const L_ = (x, a, b, c, d) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
const O_ = (x, a, b, r, s = 0, e = 7) => { x.beginPath(); x.arc(a, b, r, s, Math.min(e, s + Math.PI * 2)); x.stroke(); };

function scoreboard(g, e) {
  const [h, a] = e.title.split(' vs ');
  const face = canvasTex(640, 400, (x, w, H) => {
    x.fillStyle = '#0c0c12'; x.fillRect(0, 0, w, H);
    x.fillStyle = e.home; x.fillRect(0, 0, w / 2, 250); x.fillStyle = e.away; x.fillRect(w / 2, 0, w / 2, 250);
    x.textAlign = 'center';
    for (const [n, cx, bg] of [[h, w / 4, e.home], [a, w * .75, e.away]]) {
      x.fillStyle = C(bg).getHSL({}).l > .5 ? '#111' : '#fff';
      fit(x, n, w / 2 - 30, 80); x.fillText(n, cx, 100); fit(x, '0', 200, 130); x.fillText('0', cx, 225);
    }
    x.fillStyle = '#fff'; fit(x, '1st  20:00', w - 40, 110); x.fillText('1st  20:00', w / 2, 360);
  });
  const m = glow('#fff', { map: face }), dark = lam('#15151b');
  box(g, 7, 4.4, 7, [m, m, dark, dark, m, m], 0, 15.5, 0);
  for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) box(g, .08, 9, .08, dark, x, 22, z);
}
function roof(g, v, L, y) {
  const d = v.tiers.at(-1).d0 + v.tiers.at(-1).rows * v.tiers.at(-1).depth, w = (v.hx + d) * 2, h = (v.hz + d) * 2;
  box(g, w, .3, h, glow(C(L.wall).multiplyScalar(.45)), 0, y, 0);
  const steel = lam(C(L.wall).multiplyScalar(1.6));
  for (let x = -w / 2 + 6; x < w / 2; x += 9) { box(g, .35, .35, h, steel, x, y - 1.2, 0); box(g, .2, .2, h, steel, x, y - 2.6, 0); }
  return steel;
}

const BUILD = {
  hockey(g, v, e, L) {
    surface(g, 60, 26, 0, 24, x => {
      x.beginPath(); x.roundRect(-30, -13, 60, 26, 8.5); x.fillStyle = '#eef6fb'; x.fill(); x.clip();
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
      figure(g, 25.2 * s, 0, 0, s * Math.PI / 2, s < 0 ? e.home : e.away, '#d8d3c6', .95);
    }
    [[0, -.8], [-2.5, -4], [-3, 4.5], [-9, -3], [-9.5, 3.5]].forEach(([x, z]) => {
      for (const [s, shirt, leg] of [[1, e.home, '#1c1c22'], [-1, e.away, '#15303f']]) {
        const X = x * s - (x ? 0 : .8 * s), Z = z * s, f = figure(g, X, Z, 0, -s * Math.PI / 2, shirt, leg, 1.03);
        f.rotation.z = 0; box(g, 1.4, .05, .07, lam('#d9b77a'), X + s * .9, .3, Z + .2, m => { m.rotation.z = -s * .4; });
      }
    });
    add(g, new T.CylinderGeometry(.09, .09, .05, 12), lam('#111'), 0, .06, 0);
    roof(g, v, L, 27); scoreboard(g, e);
  },
  basketball(g, v, e, L) {
    box(g, 60, .02, 26, lam('#3a342e'), 0, 0, 0);
    surface(g, 28, 15, 1.4, 40, (x, W, D) => {
      x.fillStyle = '#d29a5b'; x.fillRect(-W / 2, -D / 2, W, D);
      for (let i = -D / 2, k = 0; i < D / 2; i += .25, k++) { x.fillStyle = `rgba(90,45,10,${.05 + (k * 7 % 5) * .025})`; x.fillRect(-W / 2, i, W, .22); }
      stroke(x, e.away, 1.4); x.strokeRect(-W / 2 + .7, -D / 2 + .7, W - 1.4, D - 1.4);
      x.fillStyle = e.home; x.beginPath(); x.arc(0, 0, 1.8, 0, 7); x.fill();
      stroke(x, '#fff', .06); x.strokeRect(-14, -7.5, 28, 15); L_(x, 0, -7.5, 0, 7.5); O_(x, 0, 0, 1.8);
      for (const s of [-1, 1]) {
        x.fillStyle = e.away; x.fillRect(s > 0 ? 8.2 : -14, -2.45, 5.8, 4.9); x.strokeRect(s > 0 ? 8.2 : -14, -2.45, 5.8, 4.9); O_(x, 8.2 * s, 0, 1.8);
        const a = Math.acos(2.99 / 6.75) , cx = 12.42 * s, m = s > 0 ? Math.PI : 0, h = Math.asin(6.6 / 6.75);
        O_(x, cx, 0, 6.75, m - h, m + h); for (const z of [-6.6, 6.6]) L_(x, 14 * s, z, cx - s * 1.41, z);
      }
    });
    for (const s of [-1, 1]) {
      const st = lam('#23232a'); box(g, .3, 3.2, .3, st, 15.6 * s, 1.6, 0); box(g, 2.6, .18, .18, st, 14.2 * s, 3.2, 0);
      box(g, .05, 1.05, 1.8, lam('#eef4f7', { transparent: true, opacity: .55 }), 12.8 * s, 3.43, 0); box(g, .06, .45, .59, lam('#fff', { transparent: true, opacity: .8 }), 12.78 * s, 3.3, 0);
      add(g, new T.TorusGeometry(.23, .02, 6, 20), lam('#f05a1a'), 12.42 * s, 3.05, 0, m => { m.rotation.x = Math.PI / 2; });
      add(g, new T.CylinderGeometry(.23, .15, .42, 10, 3, true), glow('#fff', { wireframe: true, transparent: true, opacity: .6 }), 12.42 * s, 2.83, 0);
    }
    [[-1, 0], [-6, 4], [-5, -5], [-9, 1.8], [-10.5, -2]].forEach(([x, z], i) => {
      figure(g, x, z, 0, -Math.PI / 2, e.home, e.home, 1.08); figure(g, i ? x - 1.6 : 1, z + (i ? .4 : 0), 0, i ? -Math.PI / 2 : Math.PI / 2, e.away, e.away, 1.08);
    });
    add(g, new T.IcosahedronGeometry(.13, 2), lam('#d9642a'), 0, 2.7, 0);
    roof(g, v, L, 27); scoreboard(g, e);
  },
  soccer(g, v, e) {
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
      figure(g, 50.5 * s, 0, 0, s * Math.PI / 2, s < 0 ? '#e8622c' : '#2aa36b', '#222', 1.05);
    }
    [[-1, 0], [-9, -8], [-10, 9], [-14, 0], [-19, -20], [-20, 21], [-33, -18], [-36, -6], [-36, 6], [-33, 18]].forEach(([x, z]) => {
      figure(g, x, z, 0, -Math.PI / 2, e.home, '#fff', 1.05); figure(g, -x * .92 + 1, z * .9 + 1.5, 0, Math.PI / 2, e.away, '#1c2350', 1.05);
    });
    add(g, new T.IcosahedronGeometry(.16, 2), w, 0, .16, 0);
    const ad = [e.title.split(' vs ')[0], 'Meridian Park'];
    ad.forEach((t, i) => { for (const s of [-1, 1]) {
      const tex = canvasTex(1024, 32, (x, W, H) => { x.fillStyle = i ? '#fff' : e.home; x.fillRect(0, 0, W, H); x.fillStyle = i ? '#15223f' : '#fff'; x.textAlign = 'center'; x.font = '800 24px "Big Shoulders Display", Impact'; for (let k = 0; k < 4; k++) x.fillText(t, 128 + k * 256, 25); });
      add(g, new T.PlaneGeometry(50, .95), glow('#fff', { map: tex, side: T.DoubleSide }), i ? 26 : -26, .5, 36.5 * s, m => { if (s > 0) m.rotation.y = Math.PI; });
    } });
    for (const x of [-1, 1]) for (const z of [-1, 1]) { box(g, 1, 46, 1, lam('#9aa0a8'), 88 * x, 23, 66 * z); box(g, 9, 5, .6, glow('#fffbe8'), 88 * x, 46, 65 * z, m => { m.rotation.y = x * z * .9; }); }
  },
  'arena-concert'(g, v, e, L) { box(g, 60, .02, 26, lam('#241c30'), 0, 0, 0); roof(g, v, L, 27); concert(g, v, e, { x: v.stageFront, w: 20, depth: 11, h: 1.8, screen: [15, 8], side: [5, 7], rig: 14 }); },
  'stadium-concert'(g, v, e) { box(g, 116, .02, 78, lam('#5b5148'), 0, 0, 0); concert(g, v, e, { x: v.stageFront, w: 36, depth: 17, h: 2.4, screen: [24, 12], side: [11, 14], rig: 21 }); },
  theatre(g, v, e) {
    const wall = lam('#7a4a34', { side: T.DoubleSide }), red = lam('#8e1822', { side: T.DoubleSide }), gold = lam('#c79a4b');
    box(g, 46, .02, 60, lam('#3a1a18'), 12, -.02, 0);
    box(g, .4, 21, 60, wall, 34, 10, 0); box(g, 46, .4, 60, lam('#5b3626'), 12, 20, 0);
    for (const s of [-1, 1]) { box(g, 46, 21, .4, wall, 12, 10, 27 * s); for (let x = 3; x < 32; x += 6) { box(g, .7, 19, .5, gold, x, 9.5, 26.6 * s); box(g, .3, .9, .5, glow('#ffe1a6'), x + 3, 7, 26.6 * s); } }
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
    figure(g, -5, 6.6, Y - .3, 0, '#23304a'); figure(g, -5.4, .3, Y, -Math.PI / 2, '#2a2a33');
    const wood = lam('#8a4a20'); add(g, new T.SphereGeometry(.42, 14, 10), wood, -4.9, Y + .55, .2, m => m.scale.set(.45, 1.1, 1)); add(g, new T.SphereGeometry(.32, 14, 10), wood, -4.9, Y + 1.15, .2, m => m.scale.set(.45, 1, 1)); box(g, .06, .95, .07, black, -4.9, Y + 1.8, .2);
    drums(g, -5.6, Y, -4.4, e.away, .9);
    beams(g, [['#ffd9a0', [-1.5, 10.5, 5], [-5, Y, 4.6], 1.9], ['#ffd9a0', [-1.5, 10.5, 0], [-5.2, Y, .2], 1.5], ['#ffb070', [-1.5, 10.5, -5], [-5.5, Y, -4.4], 1.8]], .1);
  },
};
function drums(g, x, y, z, color, s = 1) {
  const o = new T.Group(); o.position.set(x, y, z); o.scale.setScalar(s); g.add(o);
  const c = lam(color), w = lam('#f4f1ea'), cy = lam('#d9a83c');
  add(o, new T.CylinderGeometry(.32, .32, .45, 20), c, .35, .34, 0, m => { m.rotation.z = Math.PI / 2; }); add(o, new T.CylinderGeometry(.29, .29, .47, 20), w, .36, .34, 0, m => { m.rotation.z = Math.PI / 2; });
  for (const [a, h, b, r] of [[.25, .85, .25, .17], [.25, .85, -.25, .17], [-.1, .45, .65, .22], [-.1, .6, -.6, .18]]) add(o, new T.CylinderGeometry(r, r, .28, 14), c, a, h, b);
  for (const [a, h, b] of [[.2, 1.35, .8], [.2, 1.3, -.85], [-.1, 1, -1]]) { add(o, new T.CylinderGeometry(.28, .28, .015, 18), cy, a, h, b, m => { m.rotation.z = -.2; }); box(o, .03, h, .03, lam('#888'), a, h / 2, b); }
  figure(o, -.6, 0, -.15, -Math.PI / 2, '#30303a');
}
function beams(g, list, opacity) {
  for (const [color, a, b, r] of list) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), len = A.distanceTo(B), geo = new T.CylinderGeometry(.12, r, len, 20, 1, true);
    add(g, geo, glow(color, { transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 0, 0, 0, m => {
      m.position.copy(A).lerp(B, .5); m.quaternion.setFromUnitVectors(UP, A.clone().sub(B).normalize()); });
    add(g, new T.SphereGeometry(.22, 8, 6), glow(C(color).lerp(C('#fff'), .6)), ...a);
  }
}
function concert(g, v, e, o) {
  const k = o.w / 20, x0 = o.x, back = x0 - o.depth, steel = lam('#6d6878'), black = lam('#17131f');
  box(g, o.depth, o.h, o.w, black, x0 - o.depth / 2, o.h / 2, 0); box(g, o.depth, .05, o.w, lam('#4a4058'), x0 - o.depth / 2, o.h, 0);
  box(g, .06, .16, o.w, glow(e.home), x0 + .03, o.h - .12, 0);
  const art = (w, h, close) => canvasTex(w, h, (x, W, H) => {
    const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, e.away); gr.addColorStop(1, e.home); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    if (close) { // the singer, as the side screens would show them
      x.fillStyle = '#1b0d22'; x.beginPath(); x.ellipse(W / 2, H * .42, W * .19, H * .15, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(W / 2, H * 1.02, W * .42, H * .42, 0, 0, 7); x.fill();
      x.lineWidth = W * .05; x.strokeStyle = '#1b0d22'; x.beginPath(); x.moveTo(W * .83, H * .95); x.lineTo(W * .66, H * .52); x.stroke();
    } else {
      x.globalAlpha = .3; x.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(W / 2, H * 1.05, W * (.62 - i * .08), 0, 7); x.globalAlpha = .1; x.fill(); }
      x.globalAlpha = 1; x.textAlign = 'center'; x.fillStyle = '#fff'; fit(x, e.title, W * .88, H * .5); x.fillText(e.title, W / 2, H * .5);
    }
  });
  const scr = (w, h, y, z, close) => { box(g, .3, h + .4, w + .4, black, back + .8, y, z); add(g, new T.PlaneGeometry(w, h), glow('#fff', { map: art(close ? 400 : 1024, Math.round((close ? 400 : 1024) * h / w), close) }), close ? x0 - 1.2 : back + 1, y, z, m => { m.rotation.y = Math.PI / 2; }); };
  scr(o.screen[0], o.screen[1], o.h + 1.2 * k + o.screen[1] / 2, 0);
  for (const s of [-1, 1]) {
    const z = s * (o.w / 2 + o.side[0] / 2 + .6); box(g, .5, o.side[1] + .4, o.side[0] + .4, black, x0 - 1.6, o.h + 1 + o.side[1] / 2, z);
    add(g, new T.PlaneGeometry(...o.side), glow('#fff', { map: art(400, Math.round(400 * o.side[1] / o.side[0]), true) }), x0 - 1.3, o.h + 1 + o.side[1] / 2, z, m => { m.rotation.y = Math.PI / 2; });
    for (const x of [x0 - .6, back + .5]) box(g, .5, o.rig, .5, steel, x, o.rig / 2, s * o.w / 2);
    for (let i = 0; i < 7; i++) box(g, .7, .55, 1.1, black, x0 + .2 - i * i * .03, o.rig - 1.4 - i * .6, s * (o.w / 2 - .9)); // speakers
    box(g, o.depth, .4, .4, steel, x0 - o.depth / 2, o.rig, s * o.w / 2);
  }
  box(g, .5, .5, o.w, steel, x0 - .6, o.rig, 0); box(g, .5, .5, o.w, steel, back + 2.5, o.rig, 0);
  const cx = x0 - 3 * k, Y = o.h, cols = [e.home, e.away, '#fff'];
  figure(g, x0 - 1.8, 0, Y, -Math.PI / 2, '#f4f0e6', '#2b1b33', 1.05, .5); box(g, .04, 1.5, .04, steel, x0 - 1.35, Y + .75, 0);
  figure(g, cx, 4 * k, Y, -Math.PI / 2 - .2, e.home, '#1c1c24'); figure(g, cx, -4 * k, Y, -Math.PI / 2 + .2, e.away, '#1c1c24');
  for (const s of [-1, 1]) { box(g, .08, .34, .95, lam(s > 0 ? '#d8402f' : '#e9d9b0'), cx + .32, Y + 1.05, s * 4 * k, m => { m.rotation.x = .35; }); for (let i = 0; i < 2; i++) box(g, .5, 1.2, .8, black, back + 3, Y + .6, s * (3.4 * k + i)); }
  box(g, 2.6, .6, 3, black, back + 4, Y + .3, 0); drums(g, back + 4, Y + .6, 0, e.home, 1.1);
  const list = []; for (let i = 0; i < 8; i++) { const z = (i - 3.5) * o.w / 8; list.push([cols[i % 2], [x0 - .6, o.rig - .4, z], [i % 3 ? x0 + (i % 3) * 7 * k : x0 - 2.5 * k, i % 3 ? 3.5 : Y, z * (i % 3 ? 1.5 : .5)], (i % 3 ? 1.6 : 1) * k]); }
  beams(g, [...list, ['#fff', [x0 + 6 * k, o.rig, 0], [x0 - 1.8, Y, 0], 1.3]], .13);
}

const SHIRTS = ['#3c4a6b', '#7a3340', '#e6e1d6', '#2c2c33', '#5b6b4a', '#b5804a', '#8d93a3', '#54406e'];

export class SeatView {
  constructor(canvas) {
    this.canvas = canvas;
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.cam = new T.PerspectiveCamera(62, 1, .08, 500); this.cam.rotation.order = 'YXZ';
    this.yaw = this.pitch = 0; this.crowd = 'seated'; this.pos = new T.Vector3(); this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement);
    this.controls();
  }
  load(event, v) {
    if (this.event === event) return;
    this.dispose(); this.event = event; this.v = v; this.seat = null;
    const L = LOOK[event.stage], sc = this.scene = new T.Scene(); sc.background = C(L.sky);
    if (v.key === 'stadium') sc.fog = new T.Fog(L.sky, 120, 420);
    sc.add(new T.HemisphereLight('#ffffff', C(L.stand), L.hemi));
    const sun = new T.DirectionalLight(L.tint ? C(event.home).lerp(C('#fff'), .45) : '#fff6e8', L.sun);
    sun.position.set(...(L.tint ? [-60, 45, 10] : [30, 80, 45])); sc.add(sun);
    if (L.tint) { const f = new T.DirectionalLight('#fff', .9); f.position.set(50, 40, 0); sc.add(f); }
    sc.add(stands(v, L, event.home)); BUILD[event.stage](sc, v, event, L);
    // Seats, then a nearly full house (92%) so the view shows real heads in the way.
    const chair = join([[at(new T.BoxGeometry(.46, .07, .42), 0, .42, 0), '#fff'], [at(new T.BoxGeometry(.46, .5, .06), 0, .68, .24), '#ddd']]);
    const all = [...v.seats, ...(v.closedSeats || [])];
    const seats = new T.InstancedMesh(chair, lam(L.seat, { vertexColors: true }), all.length); all.forEach((s, i) => place(seats, i, s)); sc.add(seats);
    const people = this.people = new T.InstancedMesh(person('#fff', '#e8b896', '#3a2a22'), new T.MeshLambertMaterial({ vertexColors: true }), v.seats.length);
    const fans = L.tint ? SHIRTS : [...SHIRTS.slice(0, 5), event.home, event.home, event.home, event.away];
    v.seats.forEach((s, i) => people.setColorAt(i, C(fans[(i * 7919 + (i >> 3) * 31) % fans.length]).lerp(C('#fff'), .12)));
    this.here = i => v.seats[i] !== this.seat && (i * 2654435761 >>> 0) % 100 < 92;
    sc.add(people); this.fill();
  }
  fill() {
    const up = this.crowd === 'standing' ? 1.36 : 1;
    this.v.seats.forEach((s, i) => place(this.people, i, s, this.here(i) ? up : 0, up > 1 ? .2 : 0));
    this.people.instanceMatrix.needsUpdate = true; this.people.computeBoundingSphere();
    this.people.visible = this.crowd !== 'empty';
  }
  setCrowd(mode) { this.crowd = mode; if (this.v) { this.fill(); if (this.seat) this.go(this.seat, true); } }
  /** Fly to a seat and face the action. */
  go(s, keepLook) {
    const old = this.seat; this.seat = s;
    if (old !== s) {
      const up = this.crowd === 'standing' ? 1.36 : 1;
      for (const x of [old, s]) if (x) place(this.people, x.i, x, this.here(x.i) ? up : 0, up > 1 ? .2 : 0);
      this.people.instanceMatrix.needsUpdate = true;
    }
    const eye = this.crowd === 'standing' ? 1.62 : 1.2, fwd = this.crowd === 'standing' ? .2 : .05;
    const to = new T.Vector3(s.x - Math.sin(s.yaw) * fwd, s.y + eye, s.z - Math.cos(s.yaw) * fwd), from = this.pos.clone();
    if (!keepLook) { this.yaw = this.pitch = 0; this.cam.fov = 62; }
    cancelAnimationFrame(this.fly);
    if (!old || this.calm.matches || keepLook) { this.pos.copy(to); return this.draw(); }
    const t0 = performance.now(), lift = Math.min(6, from.distanceTo(to) * .12);
    const step = now => {
      const t = Math.min(1, (now - t0) / 800), k = t * t * (3 - 2 * t);
      this.pos.lerpVectors(from, to, k); this.pos.y += Math.sin(Math.PI * k) * lift; this.render();
      if (t < 1) this.fly = requestAnimationFrame(step);
    };
    this.fly = requestAnimationFrame(step);
  }
  render() {
    if (!this.scene || !this.seat || !this.w) return;
    const [fx, fy, fz] = this.v.focal, dx = fx - this.pos.x, dy = fy - this.pos.y, dz = fz - this.pos.z;
    this.cam.position.copy(this.pos);
    this.cam.rotation.set(Math.max(-1.4, Math.min(1.2, Math.atan2(dy, Math.hypot(dx, dz)) + this.pitch)), Math.atan2(-dx, -dz) + this.yaw, 0);
    this.cam.updateProjectionMatrix(); this.r.render(this.scene, this.cam);
  }
  draw() { cancelAnimationFrame(this.q); this.q = requestAnimationFrame(() => this.render()); }
  resize() {
    const p = this.canvas.parentElement; this.w = p.clientWidth; if (!this.w) return;
    this.r.setPixelRatio(Math.min(2, devicePixelRatio)); this.r.setSize(this.w, p.clientHeight, false);
    this.cam.aspect = this.w / p.clientHeight; this.render();
  }
  zoom(f) { this.cam.fov = Math.max(14, Math.min(85, this.cam.fov * f)); this.draw(); }
  look(dx, dy) { this.yaw += dx; this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + dy)); this.draw(); }
  reset() { this.yaw = this.pitch = 0; this.cam.fov = 62; this.draw(); }
  controls() {
    const c = this.canvas, pts = new Map(); let gap = 0;
    const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) gap = spread(); });
    c.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) { const g = spread(); if (g > 0 && gap > 0) this.zoom(gap / g); gap = g; }
      else { const k = this.cam.fov * Math.PI / 180 / c.clientHeight; this.look(dx * k, dy * k); }
    });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => pts.delete(e.pointerId));
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0025)); }, { passive: false });
    c.addEventListener('keydown', e => {
      const a = { ArrowLeft: [.1, 0], ArrowRight: [-.1, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key];
      if (a) this.look(...a); else if (e.key === '+' || e.key === '=') this.zoom(.85); else if (e.key === '-') this.zoom(1.18); else if (e.key === 'Home') this.reset(); else return;
      e.preventDefault();
    });
  }
  dispose() {
    cancelAnimationFrame(this.fly); cancelAnimationFrame(this.q);
    this.scene?.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose?.(); } o.dispose?.(); });
    this.scene = null; this.event = null;
  }
}

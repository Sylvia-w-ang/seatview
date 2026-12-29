// Venue geometry: the single source for the seat map, the 3D view, prices and the server's seat list.
// Units are metres. x runs along the playing surface, z across it, y is up. End stages sit at -x.
//
// A "chunk" is one section's footprint: pos(t, d) gives [x, z] at t (0..1 along a row) and d (distance back).

import { ARENAS } from './arenas.js';
import { PLANS } from './plans.js';

const PITCH = { arena: .58, stadium: .62, theatre: .56 };

const line = (p, q, n, place) => {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  return { place, len: () => len, curve: false,
    pos: (t, d) => [p[0] + (q[0] - p[0]) * t + n[0] * d, p[1] + (q[1] - p[1]) * t + n[1] * d] };
};
const arc = (c, r, a0, a1, place) => ({ place, curve: true, len: d => (r + d) * Math.abs(a1 - a0),
  pos: (t, d) => { const a = a0 + (a1 - a0) * t; return [c[0] + (r + d) * Math.cos(a), c[1] + (r + d) * Math.sin(a)]; } });

/** Sections around a rounded rectangle, in order round the bowl. */
function bowl(hx, hz, r, nSide, nEnd, nCorner) {
  const sx = hx - r, sz = hz - r, out = [], H = Math.PI / 2;
  const split = (n, f) => { for (let i = 0; i < n; i++) out.push(f(i / n, (i + 1) / n)); };
  const L = (a, b) => t => a + (b - a) * t;
  const side = (x0, x1, z, nz) => { const f = L(x0, x1); split(nSide, (s, e) => line([f(s), z], [f(e), z], [0, nz], 'side')); };
  const end = (z0, z1, x, nx) => { const f = L(z0, z1); split(nEnd, (s, e) => line([x, f(s)], [x, f(e)], [nx, 0], 'end')); };
  const corner = (cx, cz, a) => split(nCorner, (s, e) => arc([cx, cz], r, a - H * s, a - H * e, 'corner'));
  side(-sx, sx, hz, 1);   corner(sx, sz, H);
  end(sz, -sz, hx, 1);    corner(sx, -sz, 0);
  side(sx, -sx, -hz, -1); corner(-sx, -sz, -H);
  end(-sz, sz, -hx, -1);  corner(-sx, sz, 2 * H);
  return out;
}
const fan = (c, r, deg, n) => Array.from({ length: n }, (_, i) => {
  const A = deg * Math.PI / 180, w = 2 * A / n;
  return arc(c, r, A - w * i, A - w * (i + 1), 'fan');
});
/** Flat blocks on the floor, facing an end stage. */
const floor = (x, zs, w) => zs.map(z => line([x, z + w / 2], [x, z - w / 2], [1, 0], 'floor'));

/** How many seats fit in a row of a section, d metres back. */
const inRow = (c, d, pitch, aisle = .9) => Math.floor((c.len(d) - aisle) / pitch);
/**
 * A ring of sections clockwise round a rounded rectangle, as plans.js describes them. dm: the depth at which their widths are compared.
 * Sections are cut square to the rows. between: [from, to] as shares of the way round, to divide only that stretch.
 */
function ring({ hx, hz, r }, sections, mid, dm, ccw, between) {
  const sx = hx - r, sz = hz - r, H = Math.PI / 2;
  // Straight pieces: start, direction, normal. Corners: centre and starting angle.
  const parts = [{ p: [0, hz], u: [-1, 0], n: [0, 1], l: sx }, { c: [-sx, sz], a: H }, { p: [-hx, sz], u: [0, -1], n: [-1, 0], l: 2 * sz }, { c: [-sx, -sz], a: 2 * H },
    { p: [-sx, -hz], u: [1, 0], n: [0, -1], l: 2 * sx }, { c: [sx, -sz], a: 3 * H }, { p: [hx, -sz], u: [0, 1], n: [1, 0], l: 2 * sz }, { c: [sx, sz], a: 0 }, { p: [sx, hz], u: [-1, 0], n: [0, 1], l: sx }];
  const size = (k, d) => parts[k].c ? (r + d) * H : parts[k].l, total = parts.reduce((n, _, k) => n + size(k, dm), 0);
  const all = sections.map(n => { const [name, w] = n.split(':'); return { name, w: +w || 1 }; }); if (ccw) all.reverse();
  let sum = 0; for (const q of all) { q.a = sum; sum += q.w; q.b = sum; }
  const at = m => { const line = m.endsWith('|'), q = all.find(q => q.name === (line ? m.slice(0, -1) : m)); if (!q) throw new Error('No section ' + m); return line ? (ccw ? q.a : q.b) : (q.a + q.b) / 2; };
  let turn = x => between && between[0] + (between[1] - between[0]) * x / sum;
  if (!between) { // from what is in the middle of each side, to how far round everything else comes. A gap can span a whole side
    const marks = []; mid.forEach((m, i) => { let x = at(m); if (marks.length) while (x < marks.at(-1)[0] - 1e-6) x += sum; if (m[0] === '~' && mid.filter(q => q === m).length > 1) return; marks.push([x, i / 4]); });
    for (const m of marks) if (m[0] > marks[0][0] + sum - 1e-6) throw new Error('Centres out of order: ' + mid);
    marks.push([marks[0][0] + sum, marks[0][1] + 1]);
    turn = x => { while (x < marks[0][0] - 1e-9) x += sum; let i = 0; while (i < marks.length - 2 && x > marks[i + 1][0]) i++; const [a, b] = [marks[i], marks[i + 1]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
  }
  const cut = f => { let s = (f - Math.floor(f)) * total, k = 0; while (k < 8 && s > size(k, dm)) s -= size(k++, dm); return [k, size(k, dm) ? Math.min(1, s / size(k, dm)) : 0]; };
  const chunks = all.map(({ name, a, b }) => {
    const f0 = turn(a + 1e-7), f1 = turn(b - 1e-7), [k0, t0] = cut(f0), [k1, t1] = cut(f1), bits = [];
    for (let k = k0, n = 0; n < 10; n++, k = (k + 1) % 9) { const last = k === k1 && !(n === 0 && t1 < t0); bits.push([k, n ? 0 : t0, last ? t1 : 1]); if (last) break; }
    const len = d => bits.reduce((n, [k, s, e]) => n + size(k, d) * (e - s), 0);
    const spot = (t, d) => { let s = t * len(d);
      for (const [j, [k, from, to]] of bits.entries()) { const L = size(k, d), l = L * (to - from); if (s > l && j < bits.length - 1) { s -= l; continue; }
        const q = parts[k], f = from + (L ? s / L : 0); if (q.c) { const w = q.a + H * f, c = Math.cos(w), z = Math.sin(w); return [q.c[0] + (r + d) * c, q.c[1] + (r + d) * z, c, z]; }
        return [q.p[0] + q.u[0] * L * f + q.n[0] * d, q.p[1] + q.u[1] * L * f + q.n[1] * d, ...q.n]; } };
    const [x, , nx, nz] = spot(.5, dm), place = Math.abs(nz) > .93 || Math.abs(x) < 10 ? 'side' : Math.abs(nx) > .93 ? 'end' : 'corner';
    return { name: name[0] === '~' ? null : name, label: name, from: f0, to: f1 < f0 ? f1 + 1 : f1, place, curve: true, len, pos: (t, d) => { const p = spot(t, d); return [p[0], p[1]]; }, face: (t, d) => { const p = spot(t, d); return Math.atan2(p[2], p[3]); } };
  });
  return ccw ? chunks.reverse() : chunks;
}

const DEPTH = .82, SUITE = 3.3;
/** An NBA arena from its published levels (plans.js). Seats per row, and any unknown row count, come from the arena's capacity. */
function nbaBowl(at) {
  const { levels, shape, ccw, floor: named } = PLANS[at], A = { hx: 19, hz: 10, r: 6, ...shape }, want = ARENAS[at].seats * .95; // the rest are in suites
  // Two rows beside the court: along the near side, behind the left basket, along the far side, behind the right basket, clockwise.
  const row = (names, from, to, n, place) => names.map((name, i) => { const g = .5, w = (to - from) / names.length, a = from + w * i + Math.sign(w) * g / 2, b = from + w * (i + 1) - Math.sign(w) * g / 2, p = q => n[0] ? [n[0] * 18.45, q] : [q, n[1] * 9]; return { ...line(p(a), p(b), n, place), name }; }).filter(c => c.name);
  const [near, left, far, right] = named || [['C1', 'C2'], [], ['C3', 'C4'], []], half = (names, n, s) => names.length > 1 ? [...row(names.slice(0, 1), 7.6 * s, 2 * s, n, 'end'), ...row(names.slice(1), -2 * s, -7.6 * s, n, 'end')] : row(names, 7.6 * s, 2 * s, n, 'end');
  const court = [...row(near, 13.2, -13.2, [0, 1], 'side'), ...half(left, [-1, 0], 1), ...row(far, -13.2, 13.2, [0, -1], 'side'), ...half(right, [1, 0], -1)];
  const make = (extra, grow) => {
    const tiers = [{ name: 'Courtside', d0: 0, y0: 0, rows: 2, depth: .95, rise: .12, map: 0, first: 1, chunks: court }], size = { ...A, hx: A.hx + grow, hz: A.hz + grow / 2 }; let d = 2.2, y = .5;
    levels.forEach(([name, names, mid, n, first, suites, { back = [], short = {} } = {}], i) => {
      const rows = n || extra, rise = levels.length > 1 && i === levels.length - 1 ? .56 : i ? .46 : .33, dm = d + rows * DEPTH / 2, chunks = ring(size, names, mid, dm, ccw);
      const tier = { name, d0: d, y0: y, rows, depth: DEPTH, rise, map: i * 1.2, first, suites: suites || 0, chunks };
      const span = ([a, b]) => { const i = chunks.findIndex(c => c.label === a), j = chunks.findIndex(c => c.label === b); return i <= j ? chunks.slice(i, j + 1) : [...chunks.slice(i), ...chunks.slice(0, j + 1)]; };
      for (const [k, ends] of Object.entries(short)) for (const c of span(ends)) c.rows = +k;
      for (const b of [back].flat()) { // a smaller level behind the first rows of some sections
        const under = span(b.over), ends = ccw ? [under.at(-1), under[0]] : [under[0], under.at(-1)], from = ends[0].from, to = ends[1].to, gap = b.after ? .8 : 0;
        const over = { ...tier, name: b.name, d0: d + b.after * DEPTH + gap, y0: y + b.after * rise + gap, rows: b.rows, first: b.first, suites: 0, over: true, base: tier, next: null, chunks: ring(size, b.sections, null, dm, ccw, [from, to < from ? to + 1 : to]) };
        for (const c of under) { c.rows = b.after; c.next = over; } tiers.push(over);
      }
      tiers.push(tier);
      d += rows * DEPTH + (suites === 0 ? 1.4 : 1); y += rows * rise + (suites === 0 ? 1.3 : 1 + suites * SUITE);
    });
    const main = tiers.filter(t => !t.over); main.forEach((t, i) => { t.next = main[i + 1] || null; }); for (const t of tiers) if (t.over) t.next = t.base.next;
    return tiers;
  };
  // Everything published stays as it is. What isn't (seat and aisle width, how far the bowl stands back, an unknown row count) is fitted to the capacity.
  let best = null;
  for (const extra of levels.some(l => !l[3]) ? [13, 15, 17, 19, 21, 23] : [0]) for (const grow of [0, 2, 4, 6]) {
    const tiers = make(extra, grow), out = tiers.at(-1); if (A.hx + grow + out.d0 + out.rows * DEPTH > (A.max || 99)) continue;
    const lens = tiers.flatMap(t => t.chunks.filter(c => c.name).flatMap(c => Array.from({ length: c.rows ?? t.rows }, (_, r) => c.len(t.d0 + r * t.depth))));
    for (const pitch of [.51, .53, .55, .57, .59]) for (const aisle of [.9, 1.2, 1.5]) {
      const off = Math.abs(lens.reduce((n, l) => n + Math.floor((l - aisle) / pitch), 0) - want) + Math.abs(pitch - .53) * 4000 + (aisle - .9) * 400 + grow * 30;
      if (!best || off < best.off) best = { off, tiers, pitch, aisle, grow };
    }
  }
  return { ...A, hx: A.hx + best.grow, hz: A.hz + best.grow / 2, front: 'Court', focal: [0, 1.5, 0], tiers: best.tiers, pitch: best.pitch, aisle: best.aisle, clockwise: !ccw, mirrored: ccw };
}

function layout({ stage, at }) {
  const A = { hx: 30, hz: 13, r: 8.5 }, S = { hx: 58, hz: 39, r: 12 };
  const arenaTiers = [
    { name: 'Lower bowl', no: 101, d0: 2.2, y0: 1, rows: 18, depth: .85, rise: .38, map: 0, chunks: bowl(A.hx, A.hz, A.r, 3, 1, 2) },
    { name: 'Upper bowl', no: 201, d0: 19, y0: 10.5, rows: 12, depth: .85, rise: .6, map: 1, chunks: bowl(A.hx, A.hz, A.r, 3, 1, 2) }];
  const stadiumTiers = [
    { name: 'Lower stand', no: 101, d0: 2, y0: 1.2, rows: 20, depth: .85, rise: .42, map: 0, chunks: bowl(S.hx, S.hz, S.r, 6, 4, 2) },
    { name: 'Upper stand', no: 201, d0: 20.5, y0: 13, rows: 14, depth: .85, rise: .62, map: 2, chunks: bowl(S.hx, S.hz, S.r, 6, 4, 2) }];
  switch (stage) {
    case 'hockey': return { ...A, front: 'Ice', focal: [0, .5, 0], tiers: arenaTiers };
    case 'basketball': return nbaBowl(at);
    case 'arena-concert': return { ...A, front: 'Stage', focal: [-22, 3.2, 0], stageFront: -17, tiers: [
      { name: 'Floor', prefix: 'F', no: 1, d0: 0, y0: 0, rows: 16, depth: .95, rise: 0, map: 0, chunks: floor(-13.5, [7.9, 0, -7.9], 7.2) },
      { name: 'Floor', prefix: 'F', no: 4, d0: 0, y0: 0, rows: 16, depth: .95, rise: 0, map: 0, chunks: floor(5, [7.9, 0, -7.9], 7.2) },
      ...arenaTiers] };
    case 'soccer': return { ...S, front: 'Pitch', focal: [0, 0, 0], tiers: stadiumTiers };
    case 'stadium-concert': return { ...S, front: 'Stage', focal: [-46, 5, 0], stageFront: -37, tiers: [
      { name: 'Floor', prefix: 'F', no: 1, d0: 0, y0: 0, rows: 24, depth: .95, rise: 0, map: 0, chunks: floor(-31, [24, 8, -8, -24], 14.5) },
      { name: 'Floor', prefix: 'F', no: 5, d0: 0, y0: 0, rows: 24, depth: .95, rise: 0, map: 0, chunks: floor(-4, [24, 8, -8, -24], 14.5) },
      ...stadiumTiers] };
    case 'theatre': return { hx: 30, hz: 25, front: 'Stage', focal: [-4, 1.9, 0], stageFront: 0, turned: true, tiers: [
      { name: 'Orchestra', prefix: 'O', no: 1, d0: 0, y0: 0, rows: 20, depth: .95, rise: .12, map: 0, chunks: fan([-8, 0], 12, 38, 3) },
      { name: 'Mezzanine', prefix: 'M', no: 1, d0: 13, y0: 5.2, rows: 8, depth: .95, rise: .45, map: 8.5, chunks: fan([-8, 0], 12, 42, 5) },
      { name: 'Balcony', prefix: 'B', no: 1, d0: 17.5, y0: 10, rows: 7, depth: .95, rise: .6, map: 13.5, chunks: fan([-8, 0], 12, 42, 5) }] };
  }
  throw new Error('Unknown stage: ' + stage);
}

const letters = r => r < 26 ? String.fromCharCode(65 + r) : 'A' + String.fromCharCode(65 + r - 26);
/** Rows are lettered, or numbered from tier.first. */
const rowOf = (tier, r) => typeof tier.first === 'number' ? String(tier.first + r) : letters(r);

/** Effective distance: how far the seat is, worsened by a sideways angle to an end stage. Lower is better. */
export function viewCost(v, s) {
  const dx = s.x - v.focal[0], dy = s.y + 1.2 - v.focal[1], dz = s.z - v.focal[2];
  const D = Math.hypot(dx, dy, dz);
  if (v.stageFront === undefined) return D;
  return D * (1 + .5 * Math.max(0, Math.abs(Math.atan2(dz, dx)) - .3));
}

/** Everything known about an event's room: tiers, sections, seats (with stable ids) and section prices. */
export function buildVenue(event) {
  const v = { ...layout(event), key: event.venue }, pitch = v.pitch || PITCH[event.venue];
  v.pitch = pitch; v.sections = []; v.seats = []; v.byId = new Map(); v.gaps = [];
  for (const tier of v.tiers) tier.chunks.forEach((c, i) => {
    if (c.name === null) return v.gaps.push({ tier, chunk: c });
    const mid = c.pos(.5, tier.d0 + tier.rows * tier.depth / 2);
    const sec = { id: c.name || (tier.prefix || '') + (tier.no + i), tier, chunk: c, seats: [], rows: [],
      closed: v.stageFront !== undefined && c.place !== 'fan' && c.place !== 'floor' && mid[0] < v.stageFront + 1 };
    v.sections.push(sec);
    for (let r = 0; r < (c.rows ?? tier.rows); r++) {
      const d = tier.d0 + r * tier.depth, len = c.len(d), n = inRow(c, d, pitch, v.aisle), row = [];
      for (let k = 0; k < n; k++) {
        const t = .5 + (v.mirrored ? -1 : 1) * (k - (n - 1) / 2) * pitch / len, [x, z] = c.pos(t, d), [bx, bz] = c.face ? [] : c.pos(t, d + 1);
        const s = { sec, r, k, x, z, y: tier.y0 + r * tier.rise, yaw: c.face ? c.face(t, d) : Math.atan2(bx - x, bz - z), row: rowOf(tier, r), m: c.pos(t, d + tier.map) };
        s.id = `${sec.id}-${s.row}-${k + 1}`;
        if (sec.closed) (v.closedSeats ||= []).push(s);
        else { s.i = v.seats.length; v.seats.push(s); v.byId.set(s.id, s); }
        row.push(s);
      }
      if (!sec.closed) { sec.rows.push(row); sec.seats.push(...row); }
    }
  });
  v.open = v.sections.filter(s => !s.closed);
  for (const s of v.open) { s.mid = s.rows[s.rows.length >> 1][s.rows[s.rows.length >> 1].length >> 1]; s.cost = viewCost(v, s.mid); }
  const costs = v.open.map(s => s.cost), a = Math.min(...costs), b = Math.max(...costs);
  for (const s of v.open) {
    s.worth = Math.pow((b - s.cost) / (b - a), 1.5); // 0 for the worst view, 1 for the best
    s.band = Math.min(4, Math.floor(s.worth * 5));
  }
  return priceVenue(v, event);
}
/**
 * Set every section's price for one game. The cheapest section costs what the game's cheapest real ticket does. The rest is an estimate:
 * prices climb with the view, to about 12 times that for a cheap game and 5 times for a dear one, and never past the dearest real ticket.
 */
export function priceVenue(v, { lo, hi }) {
  const top = Math.min(hi, lo * Math.max(4, Math.min(12, 10 * (25 / lo) ** .3)));
  for (const s of v.open) s.price = Math.round(lo * (top / lo) ** s.worth);
  return v;
}

// The front row is not the best view: a game reads better from a little height, and right under a stage you look up at its edge.
const tooClose = (v, s) => v.stageFront === undefined ? 3 * Math.max(0, (v.front === 'Court' ? 1 : 6) - s.y)
  : 2 * Math.max(0, { theatre: 12, arena: 13, stadium: 22 }[v.key] - Math.hypot(s.x - v.focal[0], s.z - v.focal[2]));

/** Best n adjacent free seats at or under maxPrice each, or null. taken: Set of seat indexes. */
export function bestSeats(v, taken, n, maxPrice) {
  let best = null, score = Infinity;
  for (const s of v.open) if (s.price <= maxPrice) for (const row of s.rows)
    for (let i = 0; i + n <= row.length; i++) {
      const g = row.slice(i, i + n);
      if (g.some(x => taken.has(x.i))) continue;
      const c = viewCost(v, g[n >> 1]) + tooClose(v, g[n >> 1]);
      if (c < score) { score = c; best = g; }
    }
  return best;
}

export function describe(v, s) {
  const [fx, fy, fz] = v.focal, dist = Math.hypot(s.x - fx, s.y + 1.2 - fy, s.z - fz);
  let place = { side: 'Sideline', corner: 'Corner', end: 'Behind the goal' }[s.sec.chunk.place];
  if (v.front === 'Court' && s.sec.chunk.place === 'end') place = 'Behind the basket';
  if (v.stageFront !== undefined) {
    const a = Math.abs(Math.atan2(s.z - fz, s.x - fx)) * 180 / Math.PI;
    place = a < 18 ? 'Facing the stage' : a < 50 ? 'Angled view' : 'Side view';
  }
  return { dist: Math.round(dist), height: Math.max(0, Math.round(s.y)), place };
}

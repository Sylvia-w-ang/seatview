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
 * The inside edge of a bowl as pieces, clockwise from the middle of the near side. hx, hz: half its length and width. r: its corners' radius.
 * flat: corners made of this many straight pieces, as in an octagon (1). bow, bowEnd: how far the long and short sides curve, in degrees each way.
 * Rows further back run parallel to it: at(share of the piece, how far back) gives [x, z, and the direction away from the court].
 * share: where a line between two sections, at f of the piece dm metres back, is at another depth: straight back, or into the corner if it starts there.
 */
function edge({ hx, hz, r, flat = 0, bow = 0, bowEnd = 0 }) {
  const D = Math.PI / 180, H = Math.PI / 2, A = Math.tan(bow * D / 2), B = Math.tan(bowEnd * D / 2), cx = (hx - r - B * (hz - r)) / (1 - A * B), cz = hz - r - A * cx, out = [];
  const arc = (x, z, R, a, b) => out.push({ share: f => f, size: d => (R + d) * (b - a), at: (f, d) => { const w = a + (b - a) * f, c = Math.cos(w), n = Math.sin(w); return [x + (R + d) * c, z + (R + d) * n, c, n]; } });
  const line = (x, z, a, e0, e1, g0, g1) => { const c = Math.cos(a), n = Math.sin(a); out.push({ flat: true,
    share: (f, d, dm) => { let s = f * (e0 + e1 + (g0 + g1) * dm) - e0 - g0 * dm; if (s > e1) s = e1 + (s - e1) * d / dm; else if (s < -e0) s = -e0 + (s + e0) * d / dm; const L = e0 + e1 + (g0 + g1) * d; return L > .01 ? (s + e0 + g0 * d) / L : f; },
    size: d => e0 + e1 + (g0 + g1) * d, at: (f, d) => { const s = f * (e0 + e1 + (g0 + g1) * d) - e0 - g0 * d; return [x + c * d - n * s, z + n * d + c * s, c, n]; } }); };
  const step = H / (flat + 1), t = flat ? Math.tan(step / 2) : 0;
  const side = (k, half) => { // half: 0 whole, 1 its second half, 2 its first
    const a = H * (k + 1), long = k % 2 === 0, away = long ? hz : hx, e = (long ? cx : cz) + r * t, w = (long ? bow : bowEnd) * D, c = Math.cos(a), n = Math.sin(a);
    if (w) { const R = r + (long ? cx : cz) / Math.sin(w); return arc(c * (away - R), n * (away - R), R, half === 1 ? a : a - w, half === 2 ? a : a + w); }
    line(c * away, n * away, a, half === 1 ? 0 : e, half === 2 ? 0 : e, half === 1 ? 0 : t, half === 2 ? 0 : t); };
  const corner = k => { const a = H * (k + 1), x = cx * [-1, -1, 1, 1][k], z = cz * [1, -1, -1, 1][k], w0 = (k % 2 ? bowEnd : bow) * D, w1 = (k % 2 ? bow : bowEnd) * D;
    if (!flat) return arc(x, z, r, a + w0, a + H - w1);
    for (let i = 1; i <= flat; i++) { const w = a + step * i; line(x + r * Math.cos(w), z + r * Math.sin(w), w, r * t, r * t, t, t); } };
  side(0, 1); corner(0); side(1, 0); corner(1); side(2, 0); corner(2); side(3, 0); corner(3); side(0, 2);
  return out;
}
/** Part of a section: from lo to hi, in metres along it, both worked out from its length. */
export function slice(c, lo, hi) {
  const len = d => { const L = c.len(d); return Math.max(.01, hi(L) - lo(L)); }, T = (t, d) => { const L = c.len(d); return (lo(L) + t * len(d)) / L; };
  return { ...c, len, pos: (t, d) => c.pos(T(t, d), d), face: c.face && ((t, d) => c.face(T(t, d), d)), knots: d => { const L = c.len(d), a = lo(L), l = len(d); return c.knots(d).map((k, i, K) => i === 0 ? 0 : i === K.length - 1 ? 1 : Math.max(0, Math.min(1, (k * L - a) / l))); } };
}
/** One row of a section, or null where it has none: some start further back or end sooner, and some make room for a tunnel. */
export function rowIn(t, c, r) {
  if (r < (c.skip || 0) || r >= (c.rows ?? t.rows)) return null;
  let a = 0, b = 0; for (const q of c.doors || []) if (r >= q.rows[0] && r < q.rows[1]) q.end ? b += q.w : a += q.w;
  return a || b ? c.len(t.d0 + r * t.depth) - a - b < 1.6 ? null : { ...slice(c, () => a, L => L - b), cut: [a, b] } : c;
}

/**
 * A ring of sections clockwise round a rounded rectangle, as plans.js describes them. dm: the depth at which their widths are compared.
 * Sections are cut square to the rows. between: [from, to] as shares of the way round, to divide only that stretch.
 */
function ring(shape, sections, mid, dm, ccw, between) {
  const parts = edge(shape), N = parts.length, size = (k, d) => parts[k].size(d), total = parts.reduce((n, p) => n + p.size(dm), 0);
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
  const cut = f => { let s = (f - Math.floor(f)) * total, k = 0; while (k < N - 1 && s > size(k, dm)) s -= size(k++, dm); return [k, size(k, dm) ? Math.min(1, s / size(k, dm)) : 0]; };
  const chunks = all.map(({ name, a, b }) => {
    const f0 = turn(a + 1e-7), f1 = turn(b - 1e-7), [k0, t0] = cut(f0), [k1, t1] = cut(f1), bits = [];
    for (let k = k0, n = 0; n <= N; n++, k = (k + 1) % N) { const last = k === k1 && !(n === 0 && t1 < t0); bits.push([k, n ? 0 : t0, last ? t1 : 1]); if (last) break; }
    const at_ = (k, f, d) => f <= 0 || f >= 1 ? f : parts[k].share(f, d, dm), part = ([k, a, b], d) => size(k, d) * (at_(k, b, d) - at_(k, a, d)), len = d => Math.max(.01, bits.reduce((n, b) => n + part(b, d), 0));
    const spot = (t, d) => { let s = t * len(d);
      for (const [j, b] of bits.entries()) { const k = b[0], L = size(k, d), l = part(b, d), from = at_(k, b[1], d); if (s > l && j < bits.length - 1) { s -= l; continue; }
        return parts[k].at(from + (L ? s / L : 0), d); } };
    // where to bend when drawing it, as shares of its length: the same number at every depth, so rows line up
    const steps = bits.map(([k, from, to]) => parts[k].flat ? 1 : Math.max(2, Math.ceil(size(k, 15) * (to - from) / 3))), knots = d => { const L = len(d), out = [0]; let sum = 0;
      bits.forEach((b, j) => { const l = part(b, d); for (let i = 1; i <= steps[j]; i++) out.push(Math.min(1, (sum + l * i / steps[j]) / L)); sum += l; }); return out; };
    const [x, , nx, nz] = spot(.5, dm), place = Math.abs(nz) > .93 || Math.abs(x) < 10 ? 'side' : Math.abs(nx) > .93 ? 'end' : 'corner';
    return { name: name[0] === '~' ? null : name, label: name, from: f0, to: f1 < f0 ? f1 + 1 : f1, place, curve: true, len, knots, pos: (t, d) => { const p = spot(t, d); return [p[0], p[1]]; }, face: (t, d) => { const p = spot(t, d); return Math.atan2(p[2], p[3]); } };
  });
  return ccw ? chunks.reverse() : chunks;
}

const SUITE = 3.3;
/** An NBA arena from its levels (plans.js). Seats per row, and any unknown row count, come from the arena's capacity. */
function nbaBowl(at) {
  const { levels, shape, ccw, floor: named, risers = [], bridges = [], depth: DEPTH = .82 } = PLANS[at], A = { hx: 22, hz: 11, r: 10, ...shape }, want = ARENAS[at].seats * (levels.some(l => l[6]?.boxes) ? .98 : .95); // the rest are in suites
  // Two rows beside the court: along the near side, behind the left basket, along the far side, behind the right basket, clockwise.
  const beside = (place, from, to, dist) => { const n = { near: [0, 1], left: [-1, 0], far: [0, -1], right: [1, 0] }[place], p = q => n[0] ? [n[0] * dist, q] : [q, n[1] * dist]; return line(p(from), p(to), n, n[0] ? 'end' : 'side'); };
  const row = (names, from, to, place) => names.map((name, i) => { const w = (to - from) / names.length, g = Math.sign(w) * .25; return { ...beside(place, from + w * i + g, from + w * (i + 1) - g, place === 'left' || place === 'right' ? 18.45 : 9), name }; }).filter(c => c.name);
  const [near, left, far, right] = named || [['C1', 'C2'], ['C3', 'C4'], ['C5', 'C6'], ['C7', 'C8']], half = (names, place, s) => names.length > 1 ? [...row(names.slice(0, 1), 7.6 * s, 2 * s, place), ...row(names.slice(1), -2 * s, -7.6 * s, place)] : row(names, 7.6 * s, 2 * s, place);
  const court = [...row(near, 13.2, -13.2, 'near'), ...half(left, 'left', 1), ...row(far, -13.2, 13.2, 'far'), ...half(right, 'right', -1)];
  const names_ = x => Array.isArray(x) ? x : x.split(' ');
  const make = (extra, grow) => {
    const tiers = [{ name: 'Courtside', court: true, d0: 0, y0: 0, rows: 2, depth: .95, rise: .12, map: 0, first: 1, chunks: court }], size = { ...A, hx: A.hx + grow, hz: A.hz + grow / 2 }; let d = 2.2, y = .5;
    for (const [place, name, from, to, dist, rows, rise = .2] of risers) tiers.push({ name: 'Floor', court: true, d0: 0, y0: 0, rows, depth: .9, rise, map: 0, first: 1, chunks: [{ ...beside(place, from, to, dist), name }] });
    levels.forEach(([name, names, mid, n, first, suites, { back = [], short = {}, trim = {}, skip = {}, doors = [], shifts = [], boxes = [], deep = 0, lead } = {}], i) => {
      const own = n || extra, rows = own + deep, rise = levels.length > 1 && i === levels.length - 1 ? .56 : i ? .46 : .33, dm = d + rows * DEPTH / 2, chunks = ring(size, names, mid, dm, ccw), one = {};
      for (const c of chunks) one[c.label] = c;
      const get = k => { if (!one[k]) throw new Error(`${at}: no section ${k}`); return one[k]; }, many = k => k < 1 ? Math.round(own * k) : +k;
      const tier = { name, d0: d, y0: y, rows, depth: DEPTH, rise, map: i * 1.2, first, suites: suites || 0, chunks, patches: [] };
      const span = ([a, b]) => { const i = chunks.indexOf(get(a)), j = chunks.indexOf(get(b)); return i <= j ? chunks.slice(i, j + 1) : [...chunks.slice(i), ...chunks.slice(0, j + 1)]; };
      if (deep) for (const c of chunks) c.rows = own;
      for (const [k, list] of Object.entries(short)) for (const q of names_(list)) get(q).rows = many(k);
      for (const [k, list] of Object.entries(trim)) for (const q of names_(list)) get(q).rows = get(q).wall = many(k);
      for (const [k, list] of Object.entries(skip)) for (const q of names_(list)) get(q).skip = many(k);
      if (lead) for (const c of chunks) if (c.name && !names_(lead[1]).includes(c.label)) { c.lead = lead[0]; c.skip = (c.skip || 0) + lead[0]; } // the ends come closer to the court
      for (const { at: where, rows, by } of shifts) for (const k of names_(where)) { const c = get(k), next = chunks[(chunks.indexOf(c) + 1) % chunks.length];
        (c.doors ||= []).push({ rows, w: -by, end: ccw ? 0 : 1, patch: true }); (next.doors ||= []).push({ rows, w: by, end: ccw ? 1 : 0, patch: true }); }
      for (const { at: where, rows: [a, b], w, side, name: patch } of doors) for (const k of where === 'all' ? chunks.filter(c => c.name).map(c => c.label) : names_(where)) {
        const c = get(k), next = chunks[(chunks.indexOf(c) + 1) % chunks.length], z = [many(a) || 0, many(b)];
        for (const [q, end] of [[c, ccw ? 0 : 1], [next, ccw ? 1 : 0]]) { if (!q.name || side && side !== (q === c ? 'before' : 'after')) continue;
          (q.doors ||= []).push({ rows: z, w, end, patch: !!patch }); if (patch) tier.patches.push({ ...slice(q, end ? L => L - w : () => 0, end ? L => L : () => w), name: patch, label: patch, doors: null, skip: z[0], rows: z[1] }); }
      }
      const stacks = new Map();
      for (const b of [back].flat()) { // a smaller level behind the first rows of some sections, or behind another such level
        const key = b.over.join(), under = span(b.over), ends = ccw ? [under.at(-1), under[0]] : [under[0], under.at(-1)], from = ends[0].from, to = ends[1].to, below = stacks.get(key), gap = b.after === 0 ? 0 : b.gap ?? .8;
        const after = below ? null : b.after ?? own, D = below ? below.d0 + below.rows * DEPTH + gap : d + after * DEPTH + gap, Y = below ? below.y0 + below.rows * rise + gap : y + after * rise + gap;
        const over = { ...tier, name: b.name, d0: D, y0: Y, rows: b.rows, first: b.first ?? 1, suites: 0, over: true, base: tier, next: null, patches: [], chunks: ring(size, b.sections, null, dm, ccw, [from, to < from ? to + 1 : to]) };
        for (const c of below ? below.chunks : under) { if (!below) c.rows = after; if (!c.next || c.next.d0 > D) c.next = over; } stacks.set(key, over); tiers.push(over); for (const [k, list] of Object.entries(b.skip || {})) for (const c of over.chunks) if (names_(list).includes(c.label)) c.skip = +k;
      }
      tiers.push(tier);
      d += rows * DEPTH + (suites === 0 ? 1.4 : 1); y += rows * rise + (suites === 0 ? 1.3 : 1 + suites * SUITE);
      tier.boxes = boxes.map(b => { const t = { name: 'Suites', suite: true, floor: b.floor || 0, base: tier, d0: tier.d0 + (rows - .5) * DEPTH + .75, y0: y - .95 - (suites - (b.floor || 0)) * SUITE + .5, rows: 2, depth: .95, rise: .22, map: i * 1.2 + .4, first: 1, patches: [] };
        t.chunks = ring(size, b.sections, b.centre, t.d0, b.ccw).map(c => ({ ...slice(c, () => .25, L => L - .25), name: c.name, label: c.label })); tiers.push(t); return t; });
    });
    const main = tiers.filter(t => !t.over && !t.court && !t.suite); main.forEach((t, i) => { t.next = main[i + 1] || null; }); for (const t of tiers) if (t.over) t.next = t.base.next;
    const last = main.at(-1);
    for (const [place, names, from, to, out] of bridges) { // hung from the roof over the last level's rows
      const dist = size.hz + last.d0 + (last.rows + out) * DEPTH, chunks = names.map((name, i) => { const w = (to - from) / names.length; return { ...beside(place, from + w * i + Math.sign(w) * .2, from + w * (i + 1) - Math.sign(w) * .2, dist), name }; });
      tiers.splice(1, 0, { name: 'Bridge', court: true, bridge: true, d0: 0, y0: last.y0 + (last.rows + out) * last.rise + 3.6, rows: 2, depth: .95, rise: .35, map: 0, first: 1, chunks });
    }
    return [...tiers.filter(t => t !== last), last];
  };
  // What isn't published (seat and aisle width, how far the bowl stands back, an unknown row count) is fitted to the capacity.
  let best = null;
  for (const extra of levels.some(l => !l[3]) ? [13, 15, 17, 19, 21, 23] : [0]) for (const grow of [0, 2, 4]) {
    const tiers = make(extra, grow), out = tiers.at(-1); if (A.hx + grow + out.d0 + out.rows * DEPTH > (A.max || 99)) continue;
    const lens = tiers.flatMap(t => [...t.chunks, ...(t.patches || [])].filter(c => c.name).flatMap(c => Array.from({ length: c.rows ?? t.rows }, (_, r) => (rowIn(t, c, r)?.len(t.d0 + r * t.depth) || 0) + (t.court || t.suite ? 1e3 : 0))));
    for (const pitch of [.52, .54, .56, .58, .6]) for (const aisle of [.9, 1.2, 1.5, 1.8]) {
      const off = Math.abs(lens.reduce((n, l) => n + Math.max(0, Math.floor((l > 999 ? l - 1000 - .5 : l - aisle) / pitch)), 0) - want) + Math.abs(pitch - .54) * 4000 + (aisle - .9) * 400 + grow * 30;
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

/** The edge of a section seen from above, row by row, `off` metres further out than it is. */
export function footprint(t, c, off = 0) {
  const rows = []; for (let r = 0; r < (c.rows ?? t.rows); r++) { const q = rowIn(t, c, r); if (q) rows.push([q, t.d0 + (r - .5) * t.depth + off]); }
  const along = (q, d) => (q.knots ? q.knots(d) : q.curve ? [0, .125, .25, .375, .5, .625, .75, .875, 1] : [0, 1]).map(k => q.pos(k, d));
  if (!rows.length) return []; const [a, d0] = rows[0], [b, d1] = rows.at(-1), side = k => rows.flatMap(([q, d]) => [q.pos(k, d), q.pos(k, d + t.depth)]);
  return [...along(a, d0), ...side(1), ...along(b, d1 + t.depth).reverse(), ...side(0).reverse()];
}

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
  for (const tier of v.tiers) [...tier.chunks, ...(tier.patches || [])].forEach((c, i) => {
    if (c.name === null) return v.gaps.push({ tier, chunk: c });
    const mid = c.pos(.5, tier.d0 + tier.rows * tier.depth / 2);
    const sec = { id: c.name || (tier.prefix || '') + (tier.no + i), tier, chunk: c, seats: [], rows: [],
      closed: v.stageFront !== undefined && c.place !== 'fan' && c.place !== 'floor' && mid[0] < v.stageFront + 1 };
    v.sections.push(sec);
    for (let r = 0; r < (c.rows ?? tier.rows); r++) {
      const q = rowIn(tier, c, r); if (!q) continue;
      const d = tier.d0 + r * tier.depth, len = q.len(d), n = inRow(q, d, pitch, tier.court || tier.suite ? .5 : v.aisle), row = [], at = sec.rows.length; if (n < 1) continue;
      for (let k = 0; k < n; k++) {
        const t = .5 + (v.mirrored ? -1 : 1) * (k - (n - 1) / 2) * pitch / len, [x, z] = q.pos(t, d), [bx, bz] = q.face ? [] : q.pos(t, d + 1);
        const s = { sec, r: at, k, x, z, y: tier.y0 + r * tier.rise, yaw: q.face ? q.face(t, d) : Math.atan2(bx - x, bz - z), row: rowOf(tier, r - (c.lead || 0)), m: q.pos(t, d + tier.map) };
        s.id = `${sec.id}-${s.row}-${k + 1}`;
        if (sec.closed) (v.closedSeats ||= []).push(s);
        else { s.i = v.seats.length; v.seats.push(s); v.byId.set(s.id, s); }
        row.push(s);
      }
      if (!sec.closed) { sec.rows.push(row); sec.seats.push(...row); }
    }
  });
  for (const s of v.sections) if (!s.closed && !s.rows.length) throw new Error(`No room for section ${s.id}`);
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

// Venue geometry: the single source for the seat map, the 3D view, prices and the server's seat list.
// Units are metres. x runs along the playing surface, z across it, y is up. End stages sit at -x.
//
// A "chunk" is one section's footprint: pos(t, d) gives [x, z] at t (0..1 along a row) and d (distance back).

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
const inRow = (c, d, pitch) => Math.floor((c.len(d) - .9) / pitch);
/** An NBA bowl with as close to `want` seats as whole rows allow. */
function nbaBowl(A, want) {
  const court = [
    line([-13, 9], [-1, 9], [0, 1], 'side'), line([1, 9], [13, 9], [0, 1], 'side'),
    line([13, -9], [1, -9], [0, -1], 'side'), line([-1, -9], [-13, -9], [0, -1], 'side')];
  const chunks = () => bowl(A.hx, A.hz, A.r, 3, 1, 2), ring = chunks(), count = d => ring.reduce((n, c) => n + inRow(c, d, PITCH.arena), 0);
  const base = court.reduce((n, c) => n + 4 * inRow(c, 0, PITCH.arena), 0); let best = null;
  for (let low = 20; low <= 24; low++) {
    const back = 2.2 + low * .85 + 1.5; let n = base; for (let r = 0; r < low; r++) n += count(2.2 + r * .85);
    for (let up = 1; up <= 26; up++) { n += count(back + (up - 1) * .85); const off = Math.abs(n - want); if (!best || off < best.off) best = { off, low, up, back }; }
  }
  const { low, up, back } = best;
  return [{ name: 'Courtside', prefix: 'C', no: 1, d0: 0, y0: 0, rows: 4, depth: .95, rise: .12, map: 0, chunks: court },
    { name: 'Lower bowl', no: 101, d0: 2.2, y0: 1, rows: low, depth: .85, rise: .38, map: 0, chunks: ring },
    { name: 'Upper bowl', no: 201, d0: back, y0: 1 + low * .38 + 2.6, rows: up, depth: .85, rise: .55, map: 1, chunks: chunks() }];
}

function layout({ stage, seats }) {
  const A = { hx: 30, hz: 13, r: 8.5 }, S = { hx: 58, hz: 39, r: 12 };
  const arenaTiers = [
    { name: 'Lower bowl', no: 101, d0: 2.2, y0: 1, rows: 18, depth: .85, rise: .38, map: 0, chunks: bowl(A.hx, A.hz, A.r, 3, 1, 2) },
    { name: 'Upper bowl', no: 201, d0: 19, y0: 10.5, rows: 12, depth: .85, rise: .6, map: 1, chunks: bowl(A.hx, A.hz, A.r, 3, 1, 2) }];
  const stadiumTiers = [
    { name: 'Lower stand', no: 101, d0: 2, y0: 1.2, rows: 20, depth: .85, rise: .42, map: 0, chunks: bowl(S.hx, S.hz, S.r, 6, 4, 2) },
    { name: 'Upper stand', no: 201, d0: 20.5, y0: 13, rows: 14, depth: .85, rise: .62, map: 2, chunks: bowl(S.hx, S.hz, S.r, 6, 4, 2) }];
  switch (stage) {
    case 'hockey': return { ...A, front: 'Ice', focal: [0, .5, 0], tiers: arenaTiers };
    case 'basketball': return { ...A, front: 'Court', focal: [0, 1.5, 0], tiers: nbaBowl(A, seats || 18500) };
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

export const rowName = r => r < 26 ? String.fromCharCode(65 + r) : 'A' + String.fromCharCode(65 + r - 26);

/** Effective distance: how far the seat is, worsened by a sideways angle to an end stage. Lower is better. */
export function viewCost(v, s) {
  const dx = s.x - v.focal[0], dy = s.y + 1.2 - v.focal[1], dz = s.z - v.focal[2];
  const D = Math.hypot(dx, dy, dz);
  if (v.stageFront === undefined) return D;
  return D * (1 + .5 * Math.max(0, Math.abs(Math.atan2(dz, dx)) - .3));
}

/** Everything known about an event's room: tiers, sections, seats (with stable ids) and section prices. */
export function buildVenue(event) {
  const v = { ...layout(event), key: event.venue }, pitch = PITCH[event.venue];
  v.pitch = pitch; v.sections = []; v.seats = []; v.byId = new Map();
  for (const tier of v.tiers) tier.chunks.forEach((c, i) => {
    const mid = c.pos(.5, tier.d0 + tier.rows * tier.depth / 2);
    const sec = { id: (tier.prefix || '') + (tier.no + i), tier, chunk: c, seats: [], rows: [],
      closed: v.stageFront !== undefined && c.place !== 'fan' && c.place !== 'floor' && mid[0] < v.stageFront + 1 };
    v.sections.push(sec);
    for (let r = 0; r < tier.rows; r++) {
      const d = tier.d0 + r * tier.depth, len = c.len(d), n = inRow(c, d, pitch), row = [];
      for (let k = 0; k < n; k++) {
        const t = .5 + (k - (n - 1) / 2) * pitch / len, [x, z] = c.pos(t, d), [bx, bz] = c.pos(t, d + 1);
        const s = { sec, r, k, x, z, y: tier.y0 + r * tier.rise, yaw: Math.atan2(bx - x, bz - z), m: c.pos(t, d + tier.map) };
        s.id = `${sec.id}-${rowName(r)}-${k + 1}`;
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
    const q = Math.pow((b - s.cost) / (b - a), 1.5);
    s.price = Math.round((event.lo + (event.hi - event.lo) * q) / 5) * 5;
    s.band = Math.min(4, Math.floor(q * 5));
  }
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

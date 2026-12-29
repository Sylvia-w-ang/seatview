import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';
import { EVENTS, HOLD_MS, tip } from '../public/catalog.js';
import { ARENAS } from '../public/arenas.js';
import { SPOTS } from '../public/usmap.js';
import { BUILDINGS } from '../public/buildings.js';
import { PLANS } from '../public/plans.js';
import { LOOKS } from '../public/looks.js';
import { buildVenue, bestSeats, priceVenue } from '../public/venues.js';
import { readFileSync } from 'node:fs';
import { stamped } from '../stamp.js';

test('index.html points at the current files (if not, run: npm run stamp)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(html, stamped(html));
});

async function boot(t) {
  const clock = { t: 1e12 }, server = createApp({ dbPath: ':memory:', now: () => clock.t });
  await new Promise(r => server.listen(0, r));
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}`;
  const visitor = () => {
    let cookie = '';
    return async (method, p, body) => {
      const r = await fetch(base + p, { method, headers: { connection: 'close', cookie, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
      cookie = r.headers.get('set-cookie')?.split(';')[0] || cookie;
      return { status: r.status, body: await r.json() };
    };
  };
  return { clock, visitor, base };
}
const ev = EVENTS[0], venue = buildVenue(ev), free = venue.seats.map(s => s.id);
const H = `/api/events/${ev.id}/hold`, O = `/api/events/${ev.id}/orders`, S = `/api/events/${ev.id}/seats`;
const who = { name: 'Ada', email: 'ada@example.com' };

const oneEach = Object.keys(ARENAS).map(k => EVENTS.find(e => e.at === k));

test('all 30 arenas are on the map with home games, and the schedule adds up', () => {
  assert.equal(Object.keys(ARENAS).length, 30); assert.ok(oneEach.every(Boolean));
  assert.deepEqual(Object.keys(SPOTS).sort(), Object.keys(ARENAS).sort());
  assert.equal(new Set(EVENTS.map(e => e.id)).size, EVENTS.length); assert.ok(EVENTS.length > 1200);
  const busy = new Set(); // nobody plays twice in a day, or against themselves
  for (const e of EVENTS) { assert.notEqual(e.at, e.visitor); for (const k of [e.at, e.visitor]) { const d = k + e.date.slice(0, 10); assert.ok(!busy.has(d), d); busy.add(d); } }
  for (const k of Object.keys(ARENAS)) { const n = EVENTS.filter(e => e.at === k).length; assert.ok(n >= 36 && n <= 42, `${k} has ${n} home games`); }
});
test('tip-off times are read in the arena\'s own time zone', () => {
  assert.equal(tip({ date: '2027-01-15T19:30', tz: 'America/Los_Angeles' }).toISOString(), '2027-01-16T03:30:00.000Z');
  assert.equal(tip({ date: '2027-03-20T19:00', tz: 'America/New_York' }).toISOString(), '2027-03-20T23:00:00.000Z');
});
test('a game that has started cannot be booked', async t => {
  const { visitor, clock } = await boot(t); clock.t = +tip(ev) + 1;
  assert.equal((await visitor()('PUT', H, { seats: [free[0]] })).status, 409);
});

test('every arena has unique seat ids, valid prices, about the right size and seats that do not overlap', () => {
  for (const e of oneEach) {
    const v = buildVenue(e);
    assert.equal(v.byId.size, v.seats.length, e.id);
    const full = v.seats.length / ARENAS[e.at].seats; assert.ok(full > ({ NYK: .83, SAC: .91 }[e.at] || .92) && full < 1.08, `${e.at}: ${v.seats.length}`); // the published rows and sections, and still about the real capacity
    assert.ok(v.sections.every(s => s.rows.every(r => r.length)), e.at); assert.ok(BUILDINGS[e.at].p.length >= 16, e.at);
    assert.ok(v.open.every(s => s.price >= e.lo && s.price <= e.hi && s.seats.length), e.id); assert.equal(Math.min(...v.open.map(s => s.price)), e.lo);
    const grid = new Map();
    for (const s of v.seats) {
      const k = [s.x, s.y, s.z].map(n => Math.floor(n));
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++)
        for (const o of grid.get([k[0] + a, k[1] + b, k[2] + c].join()) || [])
          assert.ok(Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z) > .44, `${e.id}: ${o.id} overlaps ${s.id}`);
      const g = grid.get(k.join()) || []; g.push(s); grid.set(k.join(), g);
    }
  }
});

test('where a section\'s seat numbers are published, it has exactly those rows and seats', () => {
  const seats = (at, id) => { const v = buildVenue(oneEach.find(e => e.at === at)); return Object.fromEntries(v.sections.find(s => s.id === id).rows.map(r => [r[0].row, r.map(s => s.no).sort((a, b) => a - b)])); }, run = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const w = seats('WAS', '404'); assert.equal(Object.keys(w).join(''), 'ABCDEFGHJKLMNOPQ'); assert.deepEqual(w.A, run(1, 16)); assert.deepEqual(w.C, run(4, 14)); assert.deepEqual(w.Q, run(3, 26));
  const n = seats('NYK', '208'); assert.deepEqual(n[17], run(11, 24)); assert.equal(n[15].length, 19);
assert.deepEqual(Object.keys(seats('BOS', '6')).sort().join(' '), [...'ABCDEFGHIJKLM', ...run(1, 26)].map(String).sort().join(' '));
});

test('what the maps show in the middle of each side is there, sections run the right way round, and seat 1 is by the lower number', () => {
  for (const e of oneEach) {
    const v = buildVenue(e), plan = PLANS[e.at], main = v.tiers.filter(t => !t.over && !t.court && !t.suite), middle = (t, c) => c.pos(.5, t.d0 + t.rows * t.depth / 2);
    plan.levels.forEach(([, names, mid], i) => mid.forEach((m, k) => {
      if (m[0] === '~') return;
      const t = main[i], [x, z] = m.endsWith('|') ? t.chunks.find(c => c.label === m.slice(0, -1)).pos(plan.ccw ? 0 : 1, t.d0) : middle(t, t.chunks.find(c => c.label === m));
      assert.ok(k % 2 ? Math.abs(z) < 2 && (k === 1 ? x < 0 : x > 0) : Math.abs(x) < 2 && (k ? z < 0 : z > 0), `${e.at} ${m}: ${x}, ${z}`);
    }));
    for (const t of main) { // once round, in order, each beside the next
      let sum = 0; t.chunks.forEach((c, i) => { const a = middle(t, c), b = middle(t, t.chunks[(i + 1) % t.chunks.length]); let w = Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0]); while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI; sum += w; });
      if (t.chunks.length > 4) assert.ok(Math.abs(sum - (plan.ccw ? -1 : 1) * 2 * Math.PI) < .01, `${e.at} ${t.name}: ${sum}`);
      t.chunks.forEach((c, i) => { const s = v.sections.find(s => s.chunk === c), before = t.chunks[i - 1]; if (!s || !before) return; const [x, z] = middle(t, before), far = q => Math.hypot(q.x - x, q.z - z), row = s.rows[s.rows.length >> 1]; assert.ok(far(row[0]) < far(row.at(-1)), `${e.at} ${s.id}`); });
    }
  }
});

test('every arena has a look of its own', () => {
  assert.deepEqual(Object.keys(LOOKS).sort(), Object.keys(ARENAS).sort());
  for (const [k, l] of Object.entries(LOOKS)) { const tops = l.walls.map(w => w[2]); assert.ok(tops.at(-1) === 1 && tops.every((t, i) => !i || t > tops[i - 1]), k); }
  assert.equal(new Set(Object.values(LOOKS).map(l => JSON.stringify([l.walls, l.roof]))).size, 30);
});

test('each game has its own real prices, and links to where they come from', () => {
  const next = EVENTS.filter(e => e.real); assert.ok(next.every(e => e.lo > 0 && e.hi >= e.lo && e.link.startsWith('https://www.vividseats.com/')));
  if (next.length > 1) { const v = buildVenue(next[0]); priceVenue(v, next[1]); assert.equal(Math.min(...v.open.map(s => s.price)), next[1].lo); }
});

test('best seats are adjacent, free and within budget', () => {
  const sold = new Set(venue.seats.filter(s => s.i % 7 < 2).map(s => s.i)); // leaves runs of five
  const cap = (ev.lo + Math.max(...venue.open.map(s => s.price))) / 2, g = bestSeats(venue, sold, 4, cap);
  assert.equal(g.length, 4);
  g.forEach((s, i) => { assert.ok(!sold.has(s.i) && s.sec.price <= cap); if (i) assert.equal(s.k, g[i - 1].k + 1); });
  assert.equal(bestSeats(venue, sold, 2, ev.lo - 1), null);
});

test('every seat starts free', async t => {
  const { visitor } = await boot(t), a = visitor();
  for (const e of oneEach) assert.deepEqual((await a('GET', `/api/events/${e.id}/seats`)).body.taken, [], e.id);
});

test('a held seat cannot be taken by someone else, and a clash changes nothing', async t => {
  const { visitor } = await boot(t), a = visitor(), b = visitor();
  assert.equal((await a('PUT', H, { seats: [free[0]] })).status, 200);
  assert.equal((await b('PUT', H, { seats: [free[1]] })).status, 200);
  const clash = await b('PUT', H, { seats: [free[1], free[0]] });
  assert.equal(clash.status, 409); assert.deepEqual(clash.body.lost, [free[0]]);
  assert.deepEqual((await b('GET', S)).body.held, [free[1]]);
});

test('many people racing for one seat: exactly one gets it', async t => {
  const { visitor } = await boot(t);
  const r = await Promise.all(Array.from({ length: 20 }, () => visitor()('PUT', H, { seats: [free[5]] })));
  assert.equal(r.filter(x => x.status === 200).length, 1);
});

test('holds expire, and swapping seats does not extend them', async t => {
  const { visitor, clock } = await boot(t), a = visitor(), b = visitor();
  const first = (await a('PUT', H, { seats: [free[0]] })).body.expiresAt;
  clock.t += HOLD_MS / 2;
  assert.equal((await a('PUT', H, { seats: [free[2]] })).body.expiresAt, first);
  clock.t += HOLD_MS / 2 + 1;
  assert.equal((await a('POST', O, who)).status, 409);
  assert.equal((await b('PUT', H, { seats: [free[2]] })).status, 200);
});

test('buying turns holds into tickets at the server price, private to the buyer', async t => {
  const { visitor } = await boot(t), a = visitor(), b = visitor(), seats = free.slice(0, 2);
  await a('PUT', H, { seats });
  assert.equal((await a('POST', O, { name: 'Ada', email: 'nope' })).status, 400);
  assert.equal((await a('POST', O, { ...who, expect: 1 })).status, 409); // the page showed an old price
  const o = await a('POST', O, { ...who, total: 1 });
  assert.equal(o.status, 201);
  assert.equal(o.body.total, seats.reduce((n, s) => n + venue.byId.get(s).sec.price, 0));
  assert.equal(new Set(o.body.tickets.map(x => x.code)).size, 2);
  assert.equal((await a('GET', '/api/orders')).body.length, 1);
  assert.equal((await b('GET', '/api/orders')).body.length, 0);
  assert.equal((await b('PUT', H, { seats: [seats[0]] })).status, 409);
});

test('bad input is refused', async t => {
  const { visitor, base } = await boot(t), a = visitor();
  assert.equal((await a('PUT', H, { seats: ['999-Z-1'] })).status, 400);
  assert.equal((await a('PUT', H, { seats: free.slice(0, 9) })).status, 400);
  assert.equal((await a('PUT', '/api/events/nope/hold', { seats: [] })).status, 404);
  const get = async p => (await fetch(base + p, { headers: { connection: 'close' } })).status;
  for (const p of ['/', '/index.html', '/public/app.js']) assert.equal(await get(p), 200, p);
  for (const p of ['/server.js', '/public/..%2fserver.js', '/..%2fserver.js', '/package.json', '/seatview.db']) assert.equal(await get(p), 404, p);
});

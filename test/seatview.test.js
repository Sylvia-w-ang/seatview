import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';
import { EVENTS, HOLD_MS } from '../public/catalog.js';
import { buildVenue, bestSeats } from '../public/venues.js';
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

test('every event has unique seat ids, valid prices and seats that do not overlap', () => {
  for (const e of EVENTS) {
    const v = buildVenue(e);
    assert.equal(v.byId.size, v.seats.length, e.id);
    assert.ok(v.open.every(s => s.price >= e.lo && s.price <= e.hi && s.seats.length), e.id);
    const grid = new Map();
    for (const s of v.seats) {
      const k = [s.x, s.y, s.z].map(n => Math.floor(n));
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++)
        for (const o of grid.get([k[0] + a, k[1] + b, k[2] + c].join()) || [])
          assert.ok(Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z) > .5, `${e.id}: ${o.id} overlaps ${s.id}`);
      const g = grid.get(k.join()) || []; g.push(s); grid.set(k.join(), g);
    }
  }
});

test('best seats are adjacent, free and within budget', () => {
  const sold = new Set(venue.seats.filter(s => s.i % 7 < 2).map(s => s.i)); // leaves runs of five
  const g = bestSeats(venue, sold, 4, 120);
  assert.equal(g.length, 4);
  g.forEach((s, i) => { assert.ok(!sold.has(s.i) && s.sec.price <= 120); if (i) assert.equal(s.k, g[i - 1].k + 1); });
  assert.equal(bestSeats(venue, sold, 2, 1), null);
});

test('every seat starts free', async t => {
  const { visitor } = await boot(t), a = visitor();
  for (const e of EVENTS) assert.deepEqual((await a('GET', `/api/events/${e.id}/seats`)).body.taken, [], e.id);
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

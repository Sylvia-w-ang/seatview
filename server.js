// Ticket server: Node's own http and sqlite modules, no dependencies.
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { EVENTS, HOLD_MS, MAX_SEATS, onSale } from './public/catalog.js';
import { buildVenue, priceVenue } from './public/venues.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), PUBLIC = path.join(ROOT, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8' };

class HttpError extends Error { constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; } }

export function createApp({ dbPath = 'seatview.db', now = Date.now } = {}) {
  const db = new DatabaseSync(dbPath);
  // One row per taken seat. The primary key is what makes selling a seat twice impossible.
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id), session TEXT,
      name TEXT NOT NULL, email TEXT NOT NULL, total INTEGER NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS seats (event_id TEXT NOT NULL REFERENCES events(id), seat_id TEXT NOT NULL,
      order_id TEXT REFERENCES orders(id), session TEXT, expires_at INTEGER, price INTEGER, code TEXT UNIQUE,
      PRIMARY KEY (event_id, seat_id)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS seats_order ON seats(order_id);
    CREATE INDEX IF NOT EXISTS orders_session ON orders(session);`);

  const tx = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

  tx(() => {
    const put = db.prepare('INSERT INTO events VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data');
    for (const e of EVENTS) put.run(e.id, JSON.stringify(e)); // a new schedule can change a tip-off time
    // Databases made by earlier versions hold made-up sales: free those seats.
    db.exec("DELETE FROM seats WHERE order_id LIKE 'sample-%'; DELETE FROM orders WHERE id LIKE 'sample-%';");
  });

  const q = {
    event: db.prepare('SELECT data FROM events WHERE id = ?'),
    expire: db.prepare('DELETE FROM seats WHERE order_id IS NULL AND expires_at <= ?'),
    taken: db.prepare('SELECT seat_id, order_id, session, expires_at FROM seats WHERE event_id = ?'),
    mine: db.prepare('SELECT seat_id, expires_at FROM seats WHERE event_id = ? AND session = ? AND order_id IS NULL'),
    seat: db.prepare('SELECT 1 FROM seats WHERE event_id = ? AND seat_id = ?'),
    release: db.prepare('DELETE FROM seats WHERE event_id = ? AND session = ? AND order_id IS NULL'),
    hold: db.prepare('INSERT INTO seats (event_id, seat_id, session, expires_at) VALUES (?, ?, ?, ?)'),
    order: db.prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?)'),
    sell: db.prepare('UPDATE seats SET order_id = ?, session = NULL, expires_at = NULL, price = ?, code = ? WHERE event_id = ? AND seat_id = ?'),
    orders: db.prepare('SELECT * FROM orders WHERE session = ? ORDER BY created_at DESC'),
    tickets: db.prepare('SELECT seat_id AS seat, price, code FROM seats WHERE order_id = ?'),
  };
  const venues = new Map();
  const load = id => {
    const row = q.event.get(id); if (!row) throw new HttpError(404, 'No such event.');
    const event = JSON.parse(row.data), key = event.at || id; // every game in an arena has the same seats, at its own prices
    if (!venues.has(key)) venues.set(key, buildVenue(event));
    return { event, venue: priceVenue(venues.get(key), event) };
  };
  const orderOut = o => ({ id: o.id, eventId: o.event_id, name: o.name, email: o.email, total: o.total, createdAt: o.created_at, tickets: q.tickets.all(o.id) });

  const api = {
    events: () => EVENTS,
    seats(id, session) {
      const { venue } = load(id); q.expire.run(now());
      const taken = [], held = []; let expiresAt = null;
      for (const r of q.taken.all(id)) {
        if (!r.order_id && r.session === session) { held.push(r.seat_id); expiresAt = r.expires_at; }
        else { const s = venue.byId.get(r.seat_id); if (s) taken.push(s.i); }
      }
      return { taken, held, expiresAt, now: now() };
    },
    /** Make this visitor's held seats exactly `seats`: all of them or, on a clash, no change. */
    hold(id, session, seats) {
      const { event, venue } = load(id);
      if (!onSale(event, now()) && seats?.length) throw new HttpError(409, 'That game has already started.');
      if (!Array.isArray(seats) || seats.some(s => typeof s !== 'string' || !venue.byId.has(s))) throw new HttpError(400, 'Unknown seat.');
      seats = [...new Set(seats)];
      if (seats.length > MAX_SEATS) throw new HttpError(400, `You can hold up to ${MAX_SEATS} seats.`);
      return tx(() => {
        q.expire.run(now());
        // The clock runs from the first seat, so swapping seats can't extend a hold forever.
        const expiresAt = q.mine.all(id, session)[0]?.expires_at ?? now() + HOLD_MS;
        q.release.run(id, session);
        const lost = seats.filter(s => q.seat.get(id, s));
        if (lost.length) throw new HttpError(409, 'Someone else just took that seat.', { lost });
        for (const s of seats) q.hold.run(id, s, session, expiresAt);
        return { held: seats, expiresAt: seats.length ? expiresAt : null, now: now() };
      });
    },
    buy(id, session, body) {
      const { venue } = load(id), name = String(body.name ?? '').trim(), email = String(body.email ?? '').trim();
      if (!name || name.length > 100) throw new HttpError(400, 'Enter the name for the tickets.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new HttpError(400, 'Enter a valid email address.');
      return tx(() => {
        q.expire.run(now());
        const held = q.mine.all(id, session).map(r => r.seat_id);
        if (!held.length) throw new HttpError(409, 'Your hold ran out. Pick your seats again.');
        // Payment belongs here: charge first, then sell the seats. See README.
        const price = s => venue.byId.get(s).sec.price;
        if (body.expect !== undefined && body.expect !== held.reduce((t, s) => t + price(s), 0)) throw new HttpError(409, 'Prices were updated since you opened this page. Reload it to see the new ones.');
        const o = { id: randomBytes(5).toString('hex').toUpperCase(), event_id: id, session, name, email, total: held.reduce((t, s) => t + price(s), 0), created_at: now() };
        q.order.run(o.id, id, session, name, email, o.total, o.created_at);
        for (const s of held) q.sell.run(o.id, price(s), randomBytes(12).toString('hex').toUpperCase(), id, s);
        return orderOut(o);
      });
    },
    orders: session => q.orders.all(session).map(orderOut),
  };

  const readBody = async req => {
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Send JSON.');
    let s = ''; for await (const c of req) { s += c; if (s.length > 20000) throw new HttpError(413, 'Too large.'); }
    let b; try { b = JSON.parse(s); } catch { throw new HttpError(400, 'Invalid JSON.'); }
    if (!b || typeof b !== 'object') throw new HttpError(400, 'Invalid JSON.');
    return b;
  };

  const server = http.createServer(async (req, res) => {
    const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
    try {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (!p.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed.');
        // index.html sits at the top of the project so GitHub Pages finds it; nothing else outside public/ is served.
        const file = path.join(ROOT, p === '/' ? 'index.html' : p);
        if ((file !== path.join(ROOT, 'index.html') && !file.startsWith(PUBLIC + path.sep)) || !TYPES[path.extname(file)]) throw new HttpError(404, 'Not found.');
        const data = await readFile(file).catch(() => { throw new HttpError(404, 'Not found.'); });
        res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
        return res.end(req.method === 'HEAD' ? undefined : data);
      }
      let session = /(?:^|;\s*)sid=([a-f0-9]{32})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
      if (!session) {
        session = randomBytes(16).toString('hex');
        res.setHeader('set-cookie', `sid=${session}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000${process.env.SECURE_COOKIES ? '; Secure' : ''}`);
      }
      const [, , a, id, b] = p.split('/'), route = `${req.method} ${a}${id ? '/:id' : ''}${b ? '/' + b : ''}`;
      switch (route) {
        case 'GET events': return send(200, api.events());
        case 'GET events/:id/seats': return send(200, api.seats(id, session));
        case 'PUT events/:id/hold': return send(200, api.hold(id, session, (await readBody(req)).seats));
        case 'POST events/:id/orders': return send(201, api.buy(id, session, await readBody(req)));
        case 'GET orders': return send(200, api.orders(session));
      }
      throw new HttpError(404, 'Not found.');
    } catch (e) {
      if (e instanceof URIError) e = new HttpError(400, 'Bad URL.');
      if (!(e instanceof HttpError)) console.error(e);
      send(e.status || 500, { error: e.status ? e.message : 'Something went wrong on our side.', ...e.extra });
    }
  });
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  createApp({ dbPath: process.env.DB_PATH || 'seatview.db' }).listen(port, () => console.log(`Seatview is running at http://localhost:${port}`));
}

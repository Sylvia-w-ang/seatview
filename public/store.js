// Where tickets live. With the server running, everything goes through its API.
// Without one (a static preview), the same calls work on this browser's own storage.
import { EVENTS, HOLD_MS, MAX_SEATS } from './catalog.js';

const call = async (method, path, body) => {
  let r;
  try { r = await fetch('/api' + path, { method, headers: body && { 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); }
  catch { throw new Error('Could not reach the box office. Check your connection.'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: r.status, lost: data.lost });
  return data;
};
const server = {
  demo: false,
  seats: id => call('GET', `/events/${id}/seats`),
  hold: (id, seats) => call('PUT', `/events/${id}/hold`, { seats }),
  buy: (id, who) => call('POST', `/events/${id}/orders`, who),
  orders: () => call('GET', '/orders'),
};

let memory = null;
const read = () => { try { return JSON.parse(localStorage.getItem('seatview')) || memory || { holds: {}, orders: [] }; } catch { return memory || { holds: {}, orders: [] }; } };
const write = s => { memory = s; try { localStorage.setItem('seatview', JSON.stringify(s)); } catch { /* storage blocked: lasts until reload */ } };
const code = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
const live = (s, id) => { const h = s.holds[id]; return h && h.expiresAt > Date.now() && h.seats.length ? h : null; };
const demo = {
  demo: true,
  async seats(id, event, venue) {
    const s = read(), h = live(s, id), own = s.orders.filter(o => o.eventId === id).flatMap(o => o.tickets.map(t => venue.byId.get(t.seat)?.i)).filter(i => i !== undefined);
    return { taken: own, held: h ? h.seats.filter(x => venue.byId.has(x)) : [], expiresAt: h?.expiresAt ?? null, now: Date.now() };
  },
  async hold(id, seats) {
    if (seats.length > MAX_SEATS) throw new Error(`You can hold up to ${MAX_SEATS} seats.`);
    const s = read(), expiresAt = live(s, id)?.expiresAt ?? Date.now() + HOLD_MS;
    s.holds[id] = { seats, expiresAt }; write(s);
    return { held: seats, expiresAt: seats.length ? expiresAt : null, now: Date.now() };
  },
  async buy(id, who, event, venue) {
    const s = read(), h = live(s, id); if (h) h.seats = h.seats.filter(x => venue.byId.has(x)); // a seat renumbered since
    if (!h?.seats.length) throw Object.assign(new Error('Your hold ran out. Pick your seats again.'), { status: 409 });
    const tickets = h.seats.map(seat => ({ seat, price: venue.byId.get(seat).sec.price, code: code(12) }));
    const o = { id: code(5), eventId: id, name: who.name, email: who.email, total: tickets.reduce((n, t) => n + t.price, 0), createdAt: Date.now(), tickets };
    s.orders.unshift(o); delete s.holds[id]; write(s); return o;
  },
  orders: async () => read().orders,
};

export async function openStore() {
  try {
    const r = await fetch('/api/events');
    if (r.ok && /json/.test(r.headers.get('content-type'))) { const events = await r.json(); if (Array.isArray(events)) return { ...server, events }; }
  } catch { /* no server here */ }
  return { ...demo, events: EVENTS };
}

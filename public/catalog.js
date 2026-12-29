// Every regular-season game that is on sale, made from the schedule (games.js) and the arenas (arenas.js).
// Shared by the server and the browser. lo / hi are the cheapest and dearest
// ticket really listed for the game (Vivid Seats, through ESPN, on the day in UPDATED). `real` is false for the odd game without a listing.
import { ARENAS } from './arenas.js';
import { GAMES } from './games.js';

const usual = {}; for (const g of GAMES) if (g[4]) (usual[g[2]] ||= []).push(g[4]);
for (const k in usual) usual[k] = usual[k].sort((a, b) => a[0] - b[0])[usual[k].length >> 1]; // an ordinary game in each arena
export const EVENTS = GAMES.map(([date, away, home, no, sale]) => {
  const h = ARENAS[home], a = ARENAS[away], [lo, hi] = sale || usual[home] || [35, 650];
  return { id: `${away}-${home}-${no}`.toLowerCase(), was: `${away}-${home}-${date.slice(0, 10)}`.toLowerCase(), // the number stays the same if the game moves; `was` keeps the first links working
    kind: 'sport', stage: 'basketball', venue: 'arena', title: `${a.nick} at ${h.nick}`, names: [h.nick, a.nick],
    at: home, visitor: away, place: h.arena, date, tz: h.tz, seats: h.seats, lo, hi, real: !!sale, listed: sale?.[2] || 0, link: sale ? 'https://www.vividseats.com/' + sale[3] : '', home: h.colors[0], trim: h.colors[1], away: a.colors[0] };
});
export const MAX_SEATS = 8;
export const HOLD_MS = 8 * 60 * 1000;

const tips = new Map();
/** The real moment of a tip-off, from the arena's local time it is written in. */
export function tip(e) {
  const key = e.date + e.tz;
  if (!tips.has(key)) {
    const as = Date.parse(e.date + 'Z'), p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: e.tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(as).map(x => [x.type, x.value]));
    tips.set(key, new Date(2 * as - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)));
  }
  return tips.get(key);
}
/** Games stay on sale until they start. */
export const onSale = (e, now = Date.now()) => tip(e) > now;

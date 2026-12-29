// Writes public/games.js from ESPN's public NBA schedule, with the Vivid Seats prices ESPN shows for each game. Run it again when the league moves a game: npm run schedule
// Every game appears on both teams' schedules; one that doesn't match on both stops the script, and nothing is written.
import { writeFileSync } from 'node:fs';
import { ARENAS } from '../public/arenas.js';

const SEASON = 2027, NAMES = { GS: 'GSW', NY: 'NYK', NO: 'NOP', SA: 'SAS', UTAH: 'UTA', WSH: 'WAS' }; // ESPN's short names that differ
const theirs = Object.fromEntries(Object.entries(NAMES).map(([e, k]) => [k, e]));
const seen = new Map(), notes = { elsewhere: [], off: [], unsure: [] };
// The cheapest and dearest ticket listed right now, how many are listed, and the page they are on
const sale = t => { const link = t?.links?.find(l => l.rel?.includes('event'))?.href.match(/^https:\/\/www\.vividseats\.com\/([\w-]+\/production\/\d+)/)?.[1]; return t?.startingPrice > 0 && t.maxPrice >= t.startingPrice && link ? [Math.round(t.startingPrice), Math.round(t.maxPrice), t.numberAvailable || 0, link] : null; };
const keys = Object.keys(ARENAS);
for (let i = 0; i < keys.length; i += 5) await Promise.all(keys.slice(i, i + 5).map(async k => { // a few at a time
  const url = `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${(theirs[k] || k).toLowerCase()}/schedule?season=${SEASON}&seasontype=2`;
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  for (const e of (await r.json()).events) {
    const c = e.competitions[0], side = s => { const t = c.competitors.find(x => x.homeAway === s).team.abbreviation; return NAMES[t] || t; };
    const g = { date: e.date, home: side('home'), away: side('away'), venue: c.venue?.fullName, city: c.venue?.address?.city, neutral: c.neutralSite, state: c.status.type.name, timed: e.timeValid && c.timeValid, by: [k], sale: sale(c.tickets?.[0]) };
    const old = seen.get(e.id);
    if (!old) seen.set(e.id, g);
    else { old.by.push(k); for (const f of ['date', 'home', 'away', 'venue']) if (old[f] !== g[f]) throw new Error(`Game ${e.id} differs between ${old.by[0]} and ${k}: ${f}`); }
  }
}));

const now = new Date().toISOString();
if (![...seen.values()].some(g => g.date > now)) { console.log('The season is over: nothing to refresh.'); process.exit(); }
const games = [];
for (const [id, g] of seen) {
  const what = `${g.date.slice(0, 10)} ${g.away} at ${g.home}`;
  if (!ARENAS[g.home] || !ARENAS[g.away]) { notes.off.push(`${what}: not two NBA teams`); continue; }
  if (g.by.length !== 2) throw new Error(`Game ${id} (${what}) is only on ${g.by}'s schedule`);
  if (/POSTPONED|CANCELED/.test(g.state)) { notes.off.push(`${what}: ${g.state}`); continue; }
  const { arena, tz } = ARENAS[g.home];
  const same = x => (x || '').toLowerCase().replace(/ \(.*\)/, '');
  if (g.neutral || same(g.venue) !== same(arena)) { notes.elsewhere.push(`${what}: ${g.venue}, ${g.city}`); continue; }
  if (!g.timed) notes.unsure.push(what);
  // The date is the arena's own, so a late game isn't filed under tomorrow
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(g.date)).map(x => [x.type, x.value]));
  games.push([`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`, g.away, g.home, +id, ...(g.date > now && g.sale ? [g.sale] : [])]);
}
games.sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[2] < y[2] ? -1 : 1);
const ahead = [...seen.values()].filter(g => g.date > now), priced = ahead.filter(g => g.sale).length;
if (ahead.length > 40 && priced < ahead.length * .8) throw new Error(`Only ${priced} of ${ahead.length} games have prices: something is wrong, so nothing was written.`);
if (games.length < 1100) throw new Error(`Only ${games.length} games found: something is wrong, so nothing was written.`);
writeFileSync(new URL('../public/games.js', import.meta.url), `// The ${SEASON - 1}-${String(SEASON).slice(2)} NBA regular season. Made by tools/schedule.mjs from ESPN's schedule; don't edit by hand.
// [tip-off in the arena's local time, visitors, home, ESPN's number for the game, and for games still to play: [cheapest and dearest ticket on Vivid Seats in US dollars, tickets listed, page]]
export const UPDATED = '${new Date().toISOString().slice(0, 10)}';
export const GAMES = [
${games.map(g => JSON.stringify(g)).join(',\n')}
];
`);
console.log(`${seen.size} games found, ${games.length} written, ${[...seen.values()].filter(g => g.date > now).length} still to play, ${priced} with prices. Last: ${games.at(-1).slice(0, 3).join(' ')}`);
for (const [title, list] of [['Left out, not in the home team\'s arena (if a whole team is here, its arena was renamed: update arenas.js)', notes.elsewhere], ['Left out', notes.off], ['Tip-off time not final', notes.unsure]]) if (list.length) console.log(`${title}:\n  ${list.join('\n  ')}`);

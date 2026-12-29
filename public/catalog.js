// Sample events. Shared by the server (which seeds its database from them) and the browser demo.
// lo / hi: cheapest and dearest seat price in whole dollars. fill: share of seats already sold.
export const EVENTS = [
  { id: 'kestrels-ironwood', kind: 'sport', stage: 'hockey', title: 'Kestrels vs Ironwood', sub: 'Hockey, regular season',
    venue: 'arena', date: '2027-02-13T19:00', lo: 45, hi: 260, fill: .6, home: '#c4162a', away: '#f4f4f0' },
  { id: 'foundry-cascades', kind: 'sport', stage: 'basketball', title: 'Foundry vs Cascades', sub: 'Basketball, regular season',
    venue: 'arena', date: '2027-02-20T19:30', lo: 35, hi: 420, fill: .5, home: '#f2a413', away: '#1d6f78' },
  { id: 'lumen-tide', kind: 'concert', stage: 'arena-concert', title: 'Lumen Tide', sub: 'Afterglow tour',
    venue: 'arena', date: '2027-03-05T20:00', lo: 60, hi: 310, fill: .65, home: '#ff4d8d', away: '#5b7cff' },
  { id: 'halloran-trio', kind: 'concert', stage: 'theatre', title: 'The Halloran Trio', sub: 'An evening of jazz',
    venue: 'theatre', date: '2027-04-09T20:00', lo: 40, hi: 145, fill: .45, home: '#ffb46b', away: '#a3262a' },
  { id: 'meridian-albion', kind: 'sport', stage: 'soccer', title: 'Meridian City vs Port Albion', sub: 'Soccer, league match',
    venue: 'stadium', date: '2027-05-15T16:00', lo: 30, hi: 180, fill: .55, home: '#1c4fd6', away: '#f6d32d' },
  { id: 'marigold-riot', kind: 'concert', stage: 'stadium-concert', title: 'Marigold Riot', sub: 'Summer stadium show',
    venue: 'stadium', date: '2027-06-19T19:30', lo: 55, hi: 350, fill: .6, home: '#ff8a1f', away: '#d42f6b' },
];
export const VENUE_NAMES = { arena: 'Harbour Arena', stadium: 'Meridian Park', theatre: 'Orpheum Hall' };
export const MAX_SEATS = 8;
export const HOLD_MS = 8 * 60 * 1000;

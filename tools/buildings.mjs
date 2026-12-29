// Writes public/buildings.js: every arena's real outline and its neighbours, from OpenStreetMap (© OpenStreetMap contributors, ODbL).
// Run it again only if an arena moves or is rebuilt: node tools/buildings.mjs
// The published file was then adjusted by hand (turned, moved or widened by a few metres, so the stands fit inside): keep the other arenas' lines from it.
import { writeFileSync } from 'node:fs';
import { ARENAS } from '../public/arenas.js';
import { buildVenue } from '../public/venues.js';

// Which building is the arena, and its height in metres where OpenStreetMap has none (estimates)
const IDS = { ATL: 'w25312494', BKN: 'r8610205', BOS: 'w474893799', CHA: 'w773909122', CHI: 'w205221993', CLE: 'w25312465', DAL: 'w25312698', DEN: 'w25312645', DET: 'w526548805', GSW: 'w579646390', HOU: 'w25312761', IND: 'w341313456', LAC: 'w1209626565', LAL: 'w428021739', MEM: 'w25123704', MIA: 'w25312625', MIL: 'r10689047', MIN: 'w23125943', NOP: 'w328774581', NYK: 'w138141251', OKC: 'w25313306', ORL: 'w1093493386', PHI: 'w25312366', PHX: 'w24635397', POR: 'w24635906', SAC: 'w313991370', SAS: 'w25313089', TOR: 'w19882585', UTA: 'w23335190', WAS: 'w48041466' };
const metres = s => { const n = parseFloat(s); return /ft|'/.test(s || '') ? n * .3048 : n; };
const area = p => Math.abs(p.reduce((s, [x, z], i) => { const [a, b] = p.at(i - 1); return s + a * z - x * b; }, 0)) / 2;
const inside = ([x, z], p) => { let c = false; p.forEach(([a, b], i) => { const [d, e] = p.at(i - 1); if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; }); return c; };
/** Drop points that change the outline by less than `tol` metres. */
function simple(p, tol) {
  const walk = (a, b) => { let far = 0, at = -1; const [x, z] = p[a], [X, Z] = p[b % p.length], L = Math.hypot(X - x, Z - z);
    for (let i = a + 1; i < b; i++) { const d = L ? Math.abs((X - x) * (z - p[i][1]) - (x - p[i][0]) * (Z - z)) / L : Math.hypot(p[i][0] - x, p[i][1] - z); if (d > far) { far = d; at = i; } }
    return far > tol ? [...walk(a, at), ...walk(at, b)] : [p[a]]; };
  const m = p.reduce((b, q, i) => Math.hypot(q[0] - p[0][0], q[1] - p[0][1]) > Math.hypot(p[b][0] - p[0][0], p[b][1] - p[0][1]) ? i : b, 0);
  return [...walk(0, m), ...walk(m, p.length)];
}
const out = {}, report = [];
for (const [k, A] of Object.entries(ARENAS)) {
  const [lon, lat] = A.at, box = [lon - .0021, lat - .0016, lon + .0021, lat + .0016].map(n => n.toFixed(5));
  const r = await fetch('https://api.openstreetmap.org/api/0.6/map.json?bbox=' + box, { headers: { 'user-agent': 'seatmap-build/1.0' } }); if (!r.ok) throw new Error(`${k}: ${r.status}`);
  const E = (await r.json()).elements, node = new Map(), way = new Map(), kx = 111320 * Math.cos(lat * Math.PI / 180);
  for (const e of E) if (e.type === 'node') node.set(e.id, [(e.lon - lon) * kx, (lat - e.lat) * 111320]); else if (e.type === 'way') way.set(e.id, e.nodes); // x east, z south
  const loop = ids => { const ws = ids.filter(i => way.has(i)).map(i => [...way.get(i)]), r = ws.shift() || []; // join a relation's pieces
    while (ws.length && r[0] !== r.at(-1)) { const i = ws.findIndex(w => w[0] === r.at(-1) || w.at(-1) === r.at(-1)); if (i < 0) break; const w = ws.splice(i, 1)[0]; r.push(...(w[0] === r.at(-1) ? w : w.reverse()).slice(1)); } return r; };
  const all = E.filter(e => e.type !== 'node' && e.tags?.building).map(e => { const ids = e.type === 'way' ? e.nodes : loop(e.members.filter(m => m.role !== 'inner').map(m => m.ref)), p = ids.map(i => node.get(i)).filter(Boolean); if (ids[0] === ids.at(-1)) p.pop();
    return { id: e.type[0] + e.id, p, h: metres(e.tags.height) || e.tags['building:levels'] * 3.6 || 0, part: e.tags['building:part'] }; }).filter(b => b.p.length > 2);
  let me = all.find(b => b.id === IDS[k]) || E.filter(e => e.type[0] + e.id === IDS[k]).map(e => ({ id: IDS[k], p: (e.type === 'way' ? e.nodes.slice(0, -1) : loop(e.members.map(m => m.ref))).map(i => node.get(i)).filter(Boolean), h: metres(e.tags.height) || 0 }))[0];
  if (!me) throw new Error(k + ': building not found');
  // Turn and shift it so that the seating bowl fits inside as well as it can
  const v = buildVenue({ stage: 'basketball', venue: 'arena', at: k, lo: 1, hi: 2 }), t = v.tiers.at(-1), b = t.d0 + t.rows * t.depth, rim = v.sections.filter(s => s.tier === t).flatMap(s => [0, .5].map(f => s.chunk.pos(f, b)));
  const xs = me.p.map(q => q[0]), zs = me.p.map(q => q[1]), mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]; let best = null;
  const edges = me.p.map((q, i) => { const o = me.p.at(i - 1); return [Math.hypot(q[0] - o[0], q[1] - o[1]), Math.atan2(q[1] - o[1], q[0] - o[0])]; }).sort((a, b) => b[0] - a[0]).slice(0, 4);
  const angles = [...new Set(edges.flatMap(([, a]) => [a, a + Math.PI / 2]).map(a => (((a % Math.PI) + Math.PI) % Math.PI).toFixed(2)))].map(Number);
  for (const a of angles) for (let dx = -36; dx <= 36; dx += 4) for (let dz = -36; dz <= 36; dz += 4) {
    const c = Math.cos(a), s = Math.sin(a), out = rim.reduce((n, [x, z]) => n + !inside([mid[0] + dx + x * c - z * s, mid[1] + dz + x * s + z * c], me.p), 0) + Math.hypot(dx, dz) / 60;
    if (!best || out < best.out) best = { out, a, x: mid[0] + dx, z: mid[1] + dz };
  }
  const c = Math.cos(best.a), s = Math.sin(best.a), turn = p => p.map(([x, z]) => { x -= best.x; z -= best.z; return [+(x * c + z * s).toFixed(1), +(-x * s + z * c).toFixed(1)]; });
  const near = all.filter(o => o.id !== me.id && !o.part && area(o.p) > 120).map(o => { const p = simple(turn(o.p), 1.2), cx = p.reduce((n, q) => n + q[0], 0) / p.length, cz = p.reduce((n, q) => n + q[1], 0) / p.length; return { p, h: Math.round(o.h || 9), far: Math.hypot(cx, cz), c: [cx, cz] }; });
  const mine = simple(turn(me.p), .5), others = near.filter(o => o.far < 190 && area(o.p) < 30000 && !inside(o.c, mine) && !o.p.some(q => inside(q, mine)) && !mine.some(q => inside(q, o.p)));
  out[k] = { h: Math.round(me.h) || 0, p: mine.flat(), near: others.map(o => [o.h, ...o.p.flat()]) };
  report.push(`${k} ${mine.length} points, height ${Math.round(me.h) || 'unknown'}, ${others.length} neighbours, bowl outside it: ${Math.round(Math.floor(best.out) / rim.length * 100)}%, x ${Math.min(...mine.map(q => q[0]))}..${Math.max(...mine.map(q => q[0]))} z ${Math.min(...mine.map(q => q[1]))}..${Math.max(...mine.map(q => q[1]))}`);
}
writeFileSync(new URL('../public/buildings.js', import.meta.url), `// Outlines of the arenas and their neighbours, in metres, turned so the court runs along x. Made by tools/buildings.mjs.
// Map data © OpenStreetMap contributors, available under the Open Database License (openstreetmap.org/copyright).
// p: x, z, x, z, ... ; h: height, 0 if not recorded ; near: [height, x, z, ...]
export const BUILDINGS = {
${Object.entries(out).map(([k, b]) => `${k}:${JSON.stringify(b)}`).join(',\n')}
};
`);
console.log(report.join('\n'));

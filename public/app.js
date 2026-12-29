import { MAX_SEATS, tip, onSale } from './catalog.js';
import { ARENAS } from './arenas.js';
import { UPDATED } from './games.js';
import { SIZE, LAND, BORDERS, NEIGHBOURS, SPOTS } from './usmap.js';
import { buildVenue, priceVenue, bestSeats, describe } from './venues.js';
import { SeatView } from './scene.js';
import { fetchModel } from './arena.js';
import { fetchReal } from './real.js';
import { openStore } from './store.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = n => '$' + n.toLocaleString('en');
const zone = e => new Intl.DateTimeFormat('en-US', { timeZone: e.tz, timeZoneName: 'short' }).formatToParts(tip(e)).find(p => p.type === 'timeZoneName').value;
const clock = e => `${new Date(e.date).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })} ${zone(e)}`;
const when = e => `${new Date(e.date).toLocaleDateString('en', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}, ${clock(e)}`;
const day = d => new Date(d).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' });
const seatText = s => `Section ${s.sec.id}, row ${s.row}, seat ${s.k + 1}`;

let store, view, venue, event, section = null, seen = null, maxPrice = 0;
let taken = new Set(), mine = [], expiresAt = null, skew = 0, saving = 0, chain = Promise.resolve();
const venues = new Map();

let toastTimer;
function toast(msg) { $('toast').textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 4500); }

const findGame = id => store.events.find(x => x.id === id || x.was === id);

// ---------- Home: the map and the games ----------
const upcoming = () => store.events.filter(e => onSale(e)).sort((a, b) => a.date.slice(0, 10) < b.date.slice(0, 10) ? -1 : a.date.slice(0, 10) > b.date.slice(0, 10) ? 1 : tip(a) - tip(b));
const SHIFT = { NYK: [-8, -5], BKN: [8, 5], LAL: [4, -7], LAC: [-5, 6] }; // two arenas in one city, pulled apart
const spot = k => SPOTS[k].map((n, i) => n + (SHIFT[k]?.[i] || 0));
// Where each label sits: [dx, dy, anchor]. Those not named go to the right of their dot.
const LABEL = { NYK: [-10, -7, 'end'], BKN: [12, 9], PHI: [11, 13], WAS: [11, 13], BOS: [-2, -13, 'middle'], TOR: [0, -13, 'middle'], DET: [-11, 1, 'end'], CLE: [6, 19, 'middle'], MIL: [-11, 0, 'end'], CHI: [-11, 11, 'end'], IND: [0, 21, 'middle'],
  LAL: [11, 0], LAC: [-4, 21, 'middle'], GSW: [2, 21, 'middle'], SAC: [11, -2], SAS: [-11, 5, 'end'], HOU: [11, 9], MIA: [-11, 5, 'end'], ORL: [-11, 5, 'end'], CHA: [11, 5], DAL: [-11, 5, 'end'] };
let at = '', on = '', shown = 0;
function drawUSA() {
  const has = new Set(upcoming().filter(e => !on || e.date.startsWith(on)).map(e => e.at));
  $('usa').innerHTML = `<svg viewBox="0 0 ${SIZE[0]} ${SIZE[1]}" role="group" aria-label="Map of NBA arenas"><path class="near" d="${NEIGHBOURS}"/><path class="land" d="${LAND}"/><path class="lines" d="${BORDERS}"/>` +
    Object.entries(ARENAS).map(([k, a]) => { const [x, y] = spot(k), [dx, dy, anchor = 'start'] = LABEL[k] || [11, 5];
      return `<a href="#${k}" class="pin${k === at ? ' at' : ''}${has.has(k) ? '' : ' none'}" aria-label="${esc(a.arena)}, ${esc(a.team)}, ${esc(a.city)}"${k === at ? ' aria-current="true"' : ''}><title>${esc(a.arena)}, ${esc(a.team)}</title><circle class="tap" cx="${x}" cy="${y}" r="15"/><circle class="dot" cx="${x}" cy="${y}" r="${k === at ? 9 : 6.5}"/><text x="${x + dx}" y="${y + dy}" text-anchor="${anchor}">${esc(a.nick)}</text></a>`; }).join('') + '</svg>';
}
function drawGames(more = 0) {
  const a = ARENAS[at], list = upcoming().filter(e => (!at || e.at === at) && (!on || e.date.startsWith(on))); shown = more ? shown + more : at ? 45 : 30;
  $('g-title').textContent = a ? a.arena : on ? 'Games that day' : 'Next games';
  $('g-sub').textContent = a ? `${a.team}, ${a.city}. About ${a.seats.toLocaleString('en')} seats.` : 'Every arena, soonest first.';
  $('g-team').value = at; $('g-date').value = on; $('g-clear').hidden = !at && !on;
  let last = '', out = '';
  for (const e of list.slice(0, shown)) {
    const d = e.date.slice(0, 10); if (d !== last && !a) out += `${last ? '</ul>' : ''}<h3>${esc(new Date(d + 'T12:00').toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' }))}</h3><ul>`; else if (!last) out += '<ul>'; last = d;
    const v = ARENAS[e.visitor], h = ARENAS[e.at];
    out += `<li><a href="#${esc(e.id)}"><i style="background:linear-gradient(120deg,${v.colors[0]} 50%,${h.colors[0]} 50%)"></i><b>${esc(a ? v.team : e.title)}</b><span>${esc(a ? day(e.date) + ', ' + clock(e) : clock(e) + ', ' + e.place)}</span><em>from ${money(e.lo)}</em></a></li>`;
  }
  $('games').innerHTML = out ? out + '</ul>' : `<p>${a ? 'No home games' : 'No games'} ${on ? 'on this date' : 'left this season'}.</p>`;
  $('g-more').hidden = list.length <= shown; $('g-count').textContent = `${list.length.toLocaleString('en')} ${list.length === 1 ? 'game' : 'games'}`;
}
function showHome(k = '') { at = k; drawUSA(); drawGames(); $('games').scrollTop = 0; }

// ---------- Event ----------
const dayOf = d => new Date(d + 'T12:00').toLocaleDateString('en', { month: 'long', day: 'numeric' });
async function showEvent(e) {
  event = e; section = seen = null; mine = []; expiresAt = null; taken = new Set();
  $('e-title').textContent = e.title; $('e-meta').textContent = `${when(e)}. ${e.place}, ${ARENAS[e.at].city}`; $('e-back').href = '#' + e.at; $('e-back').textContent = `All games at ${e.place}`;
  $('v-load').hidden = false; $('v-load').textContent = 'Building the venue…'; $('v-seat').textContent = $('v-facts').textContent = ''; $('map').innerHTML = ''; $('tray').hidden = true;
  await new Promise(r => setTimeout(r, 30)); // let the page paint first
  if (event !== e) return;
  if (!venues.has(e.at)) { if (venues.size > 5) venues.clear(); venues.set(e.at, buildVenue(e)); } // same arena, same seats
  venue = priceVenue(venues.get(e.at), e);
  $('e-price').innerHTML = (e.real ? `Real tickets for this game: <b>${money(e.lo)} to ${money(e.hi)}</b>, ${e.listed.toLocaleString('en')} listed on <a href="${esc(e.link)}" target="_blank" rel="noopener">Vivid Seats</a>, checked ${dayOf(UPDATED)}. ` : 'No real listing found for this game, so prices follow an ordinary game here. ') + 'The price of each section is estimated from its view.';
  const prices = venue.open.map(s => s.price), lo = Math.min(...prices), hi = Math.max(...prices);
  Object.assign($('f-max'), { min: lo, max: hi, value: hi }); maxPrice = hi; $('f-out').textContent = money(hi);
  const model = Promise.all([fetchModel(e.at), fetchReal()]);
  try { await refresh(); await model; } catch (x) { if (event === e) $('v-load').textContent = x.message; return; }
  if (event !== e) return;
  try {
    view ||= new SeatView($('view')); view.onPick = pick3d; view.onHover = caption; view.onFocus = moveTo; view.onRoof = caption; view.onVeil = o => { $('veil').style.opacity = o; }; view.load(e, venue, e.place); view.resize(); $('v-load').hidden = true;
  } catch (x) { console.error(x); view = null; $('v-load').textContent = 'This browser can’t show the 3D view. You can still choose seats.'; }
  const first = mine.length ? venue.byId.get(mine[0]) : bestSeats(venue, taken, 2, hi)?.[0] || venue.seats[0];
  seen = first; view?.mark(first); caption(); drawMap(); drawTray();
}
async function refresh() {
  const e = event, r = await store.seats(e.id, e, venue);
  if (event !== e || saving) return;
  skew = r.now - Date.now(); taken = new Set(r.taken); mine = r.held; expiresAt = r.expiresAt;
}
function look(s) {
  seen = s; view?.go(s); caption();
}
/** The words over the 3D view, and the controls that fit the current mode. */
function caption(seat) {
  if (!seen) return; // still loading
  const model = !view || view.mode === 'model'; seated(!model);
  $('v-model').setAttribute('aria-pressed', model); $('v-seatview').setAttribute('aria-pressed', !model);
  $('v-roof').hidden = !model || !!view?.focus || venue.key === 'theatre';
  $('v-price').hidden = !model || !view?.nba || !!view.roof; $('v-price').setAttribute('aria-pressed', !!view?.prices); $('v-price').textContent = view?.prices ? 'Hide prices' : 'Show prices'; $('key').hidden = !!view?.nba && !view.prices;
  $('v-roof').setAttribute('aria-pressed', !!view?.roof); $('v-roof').textContent = view?.roof ? 'Show seats' : 'Show outside';
  $('v-tip').textContent = model ? 'Drag to turn, scroll or pinch to zoom' : 'Drag to look around';
  const picked = mine.includes(seen.id), ref = `row ${seen.row}, seat ${seen.k + 1}`;
  $('v-seatview').textContent = !model ? 'From the seat' : picked ? `See view from ${ref}` : 'From the seat'; $('v-seatview').classList.toggle('go', model && picked);
  if (model) {
    if (view?.focus) $('v-tip').textContent = 'Drag to move, scroll or pinch to zoom';
    const s = seat || (view?.focus && picked ? seen : null), state = s && (mine.includes(s.id) ? 'yours' : taken.has(s.i) ? 'taken' : money(s.sec.price));
    $('v-seat').textContent = s ? `Row ${s.row}, seat ${s.k + 1}` : event.place;
    $('v-facts').textContent = s ? `Section ${s.sec.id}, ${state}` : view?.roof ? 'Go back to the seats to pick one' : 'Click any seat to pick it';
    return;
  }
  const s = seen, d = describe(venue, s);
  $('v-seat').textContent = seatText(s); $('v-facts').textContent = `${d.place}, ${d.dist} m from the ${venue.stageFront !== undefined ? 'stage' : 'centre'}, ${d.height} m up`;
}
/** A seat clicked on the model is picked at once, and you are taken to sit in it. Coming back, the camera is close to its neighbours. */
function pick3d(seat) {
  if (taken.has(seat.i)) { if (section !== seat.sec) moveTo(seat.sec); return toast('That seat is taken. Pick one near it.'); }
  const adding = !mine.includes(seat.id); toggle(seat);
  if (adding && mine.includes(seat.id)) openSection(seat.sec, seat);
}
/** Move the model's camera in on a block of seats, or back out to the whole venue with null. */
function moveTo(sec) { section = sec; view.mode = 'model'; view.focusOn(sec); caption(); drawMap(); }
function toModel() { view?.showModel(); caption(); }
/** Fill the window while in a seat, and give the page back afterwards. The browser's Back button leaves the seat too. */
let sitting = false;
function seated(on) {
  if (on) {
    const own = mine.includes(seen.id), gone = !own && taken.has(seen.i);
    $('i-buy').hidden = !mine.length; $('i-buy').textContent = `Checkout ${money(total())}`;
    $('i-seat').hidden = gone; $('i-seat').textContent = own ? 'Give up this seat' : `Pick this seat, ${money(seen.sec.price)}`;
  }
  if (on === sitting) return; sitting = on;
  document.documentElement.classList.toggle('seated', on);
  for (const x of document.querySelectorAll('.top, .ehead, .vbar, .pick, .tray')) x.inert = on;
  if (on) { try { if (!history.state?.seat) history.pushState({ seat: true }, ''); } catch { /* sandboxed page */ } $('i-tilt').hidden = !(matchMedia('(pointer: coarse)').matches && window.DeviceOrientationEvent); }
  else { view?.followPhone(false); $('i-tilt').setAttribute('aria-pressed', false); }
  $('view').focus({ preventScroll: true });
}
const leaveSeat = () => { if (history.state?.seat) history.back(); else toModel(); };
/** Give the model the current sales and this theme's colours. */
function paintModel() {
  if (!view) return;
  const css = getComputedStyle(document.documentElement), c = n => css.getPropertyValue(n).trim(), dark = css.colorScheme === 'dark';
  view.setInfo({ taken, mine: new Set(mine), max: maxPrice, bands: [0, 1, 2, 3, 4].map(b => c('--b' + b)), ...(dark ? { sold: '#4a3a50', back: '#1b0820', concrete: '#4b3a53', wall: '#5a4763', ground: '#2f1838' } : { sold: '#f1edf3', back: '#efe4f3', concrete: '#cfc5d5', wall: '#bfb3c6', ground: '#dccfe2' }) });
}

/** Change the held seats: shown at once, saved in order, put back if someone else got there first. */
function setSeats(next) {
  if (next.length > MAX_SEATS) return toast(`You can hold up to ${MAX_SEATS} seats.`);
  const e = event; mine = next; saving++; drawMap(); drawTray();
  chain = chain.then(async () => {
    let err;
    try { const r = await store.hold(e.id, next); if (event === e) { skew = r.now - Date.now(); expiresAt = r.expiresAt; } } catch (x) { err = x; }
    saving--;
    if (event !== e) return;
    if (err) { toast(err.message); if (!saving) { await refresh().catch(() => {}); drawMap(); if (sitting && !mine.includes(seen.id)) leaveSeat(); } }
    drawTray(); caption();
  });
}
const toggle = s => {
  if (mine.includes(s.id)) { setSeats(mine.filter(x => x !== s.id)); return caption(); }
  if (mine.length >= MAX_SEATS) return toast(`You can hold up to ${MAX_SEATS} seats.`);
  seen = s; if (view?.mode === 'seat') view.go(s); else view?.mark(s);
  setSeats([...mine, s.id]); caption();
};

// ---------- Map ----------
const turn = p => venue.turned ? [-p[1], p[0]] : p;
const band = s => `var(--b${s.band})`, onBand = s => s.band > 1 ? 'var(--on4)' : 'var(--on0)';
/** Everything beside the model that follows the sales and the open section. */
function drawKey() {
  $('m-back').hidden = !section; $('flat').hidden = !!view;
  const dot = (c, t) => `<span><i style="${c}"></i>${t}</span>`;
  if (section) { $('key').innerHTML = dot(view ? 'background:#8a4bd6' : `background:${band(section)}`, 'Free') + dot('background:var(--hot)', 'Yours') + dot('border:2px solid var(--soft)', 'Taken'); return; }
  $('key').innerHTML = [0, 1, 2, 3, 4].map(b => { const p = venue.open.filter(s => s.band === b).map(s => s.price), l = Math.min(...p), h = Math.max(...p); return p.length ? dot(`background:var(--b${b})`, money(l) + (h > l ? ' to ' + money(h) : '')) : ''; }).join('');
}
function drawMap() {
  drawKey(); if (view) return paintModel();
  const keep = document.activeElement?.closest?.('#map [data-key]')?.dataset.key, left = $('map').scrollLeft;
  if (section) drawSection(section); else drawAll();
  $('map').scrollLeft = left;
  if (keep) $('map').querySelector(`[data-key="${CSS.escape(keep)}"]`)?.focus({ preventScroll: true });
}
function drawAll() {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, out = '';
  const pt = p => { const [x, y] = turn(p); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); return x.toFixed(2) + ' ' + y.toFixed(2); };
  const size = venue.key === 'arena' ? 3.4 : venue.key === 'stadium' ? 4.4 : 1.9;
  for (const s of venue.sections) {
    const { tier: t, chunk: c } = s, a = t.d0 + t.map - .5, b = a + (c.rows ?? t.rows) * t.depth, n = c.curve ? 8 : 1, p = [];
    for (let i = 0; i <= n; i++) p.push(pt(c.pos(i / n, a))); for (let i = n; i >= 0; i--) p.push(pt(c.pos(i / n, b)));
    const d = `M${p.join('L')}Z`;
    if (s.closed) { out += `<path class="shut" stroke-width=".2" d="${d}"/>`; continue; }
    const free = s.seats.reduce((k, x) => k + !taken.has(x.i), 0), off = !free || s.price > maxPrice, [cx, cy] = turn(c.pos(.5, (a + b) / 2)), has = s.seats.some(x => mine.includes(x.id));
    const label = `Section ${s.id}, ${t.name}, ${free ? `${money(s.price)}, ${free} seats left` : 'sold out'}`;
    out += `<g class="sec${off ? ' off' : ''}" data-key="${s.id}" ${free ? 'role="button" tabindex="0"' : ''} aria-label="${label}"><title>${label}</title><path stroke-width=".45" d="${d}" fill="${free ? band(s) : 'var(--sold)'}"/><text x="${cx}" y="${cy}" style="font-size:${size}px" fill="${onBand(s)}">${s.id}</text>${has ? `<circle cx="${cx}" cy="${cy + size}" r="${size * .3}" fill="var(--hot)"/>` : ''}</g>`;
  }
  const lbl = (x, y, t, s) => { [x, y] = turn([x, y]); return `<text class="lbl" x="${x}" y="${y}" style="font-size:${s}px"${venue.turned || venue.stageFront === undefined ? '' : ` transform="rotate(-90 ${x} ${y})"`}>${t}</text>`; };
  let play;
  if (venue.turned) { pt([-9, -11]); pt([-9, 11]); play = `<rect class="play" x="-11" y="-9" width="22" height="9" stroke-width=".2"/>` + lbl(-4.5, 0, 'Stage', 2.6); }
  else if (venue.stageFront !== undefined) { const w = venue.key === 'arena' ? 20 : 36, d = venue.key === 'arena' ? 11 : 17; play = `<rect class="play" x="${venue.stageFront - d}" y="${-w / 2}" width="${d}" height="${w}" stroke-width=".2"/>` + lbl(venue.stageFront - d / 2, 0, 'Stage', size); }
  else { const [w, h, r] = { Ice: [60, 26, 8.5], Court: [28, 15, 0], Pitch: [105, 68, 0] }[venue.front]; play = `<rect class="play" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${r}" stroke-width=".2"/><path class="play" stroke-width=".2" d="M0 ${-h / 2}V${h / 2}"/>` + lbl(0, 0, venue.front, size); }
  const [sx, sy] = turn(seen.sec.chunk.pos(.5, 0)), pin = turn(seen.m);
  $('map').innerHTML = `<svg class="all" viewBox="${x0 - 1} ${y0 - 1} ${x1 - x0 + 2} ${y1 - y0 + 2}" role="group" aria-label="Section map">${play}${out}<circle cx="${pin[0]}" cy="${pin[1]}" r="${size * .28}" fill="var(--hot)" stroke="#fff" stroke-width="${size * .09}" pointer-events="none"/></svg>`;
  $('m-title').textContent = 'Choose a section'; $('m-sub').textContent = '';
}
function drawSection(s) {
  const a = Math.PI / 2 - Math.atan2(Math.cos(s.mid.yaw), Math.sin(s.mid.yaw)), ca = Math.cos(a), sa = Math.sin(a);
  const pts = new Map(s.seats.map(x => [x, [x.x * ca - x.z * sa, x.x * sa + x.z * ca]])), xs = [...pts.values()].map(p => p[0]), ys = [...pts.values()].map(p => p[1]);
  const x0 = Math.min(...xs) - 1.5, y0 = Math.min(...ys) - 1.5, w = Math.max(...xs) + 1.5 - x0, h = Math.max(...ys) + .7 - y0;
  const cols = w / venue.pitch, px = Math.max($('map').clientWidth, cols * 25), first = s.seats.find(x => x === seen) || s.seats.find(x => !taken.has(x.i)) || s.mid;
  let out = `<text class="lbl" x="${x0 + w / 2}" y="${y0 + .6}" style="font-size:.75px">${venue.front} this way ↑</text>`;
  for (const row of s.rows) {
    for (const [e, k] of [[row[0], 1], [row.at(-1), -1]]) { const q = pts.get(e), n = pts.get(row[k > 0 ? 1 : row.length - 2]), f = 1.35; out += `<text class="lbl" x="${q[0] + (q[0] - n[0]) * f}" y="${q[1] + (q[1] - n[1]) * f}" style="font-size:.42px">${e.row}</text>`; }
    for (const x of row) {
      const [cx, cy] = pts.get(x), on = mine.includes(x.id), no = !on && taken.has(x.i), t = `Row ${x.row}, seat ${x.k + 1}, ${no ? 'taken' : on ? 'yours' : money(s.price)}`;
      out += `<g class="seat${on ? ' on' : ''}${no ? ' no' : ''}${x === seen ? ' see' : ''}" data-key="${x.id}" role="checkbox" aria-checked="${on}" ${no ? 'aria-disabled="true"' : ''} tabindex="${x === first ? 0 : -1}" aria-label="${t}"><title>${t}</title><rect x="${cx - .29}" y="${cy - .42}" width=".58" height=".84" fill="transparent"/><circle cx="${cx}" cy="${cy}" r=".23" stroke-width=".07" fill="${no ? 'none' : band(s)}"/></g>`;
    }
  }
  $('map').innerHTML = `<svg viewBox="${x0} ${y0} ${w} ${h}" width="${px}" height="${px * h / w}" role="group" aria-label="Seats in section ${s.id}">${out}</svg>`;
  const free = s.seats.filter(x => !taken.has(x.i) && !mine.includes(x.id)).length;
  $('m-title').textContent = `Section ${s.id}`; $('m-sub').textContent = `${s.tier.name}, ${money(s.price)} a seat, ${free} left`;
}
/** Show a section's seats, in the model and on the map. With a seat, go straight to the view from it. */
function openSection(s, seat) {
  section = s;
  if (seat) { seen = seat; view?.focusOn(s); look(seat); }
  else {
    if (seen.sec !== s) seen = s.seats.filter(x => !taken.has(x.i)).sort((a, b) => Math.hypot(a.x - s.mid.x, a.z - s.mid.z) - Math.hypot(b.x - s.mid.x, b.z - s.mid.z))[0] || s.mid;
    view?.mark(seen); if (view) view.mode = 'model'; view?.focusOn(s); caption();
  }
  drawMap(); if (view) return; const m = $('map'), p = m.querySelector('.see')?.getBoundingClientRect(), b = m.getBoundingClientRect(); if (p) m.scrollLeft += p.left - b.left - b.width / 2;
  m.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
}
function hit(t) {
  const k = t.closest?.('[data-key]')?.dataset.key; if (!k) return;
  if (!section) { const s = venue.open.find(x => x.id === k); return s.seats.some(x => !taken.has(x.i) || mine.includes(x.id)) ? openSection(s) : toast(`Section ${s.id} is sold out.`); }
  const s = venue.byId.get(k); if (!taken.has(s.i)) toggle(s);
}

// ---------- Tray, checkout, tickets ----------
const total = () => mine.reduce((n, id) => n + venue.byId.get(id).sec.price, 0);
function drawTray() {
  $('tray').hidden = !mine.length; if (!mine.length) { if ($('checkout').open) $('checkout').close(); return; }
  $('chips').innerHTML = mine.map(id => { const s = venue.byId.get(id); return `<div class="chip${s === seen ? ' see' : ''}"><button data-see="${id}" aria-label="See the view from ${seatText(s)}">${s.sec.id}, row ${s.row}, seat ${s.k + 1}: ${money(s.sec.price)}</button><button data-drop="${id}" aria-label="Remove ${seatText(s)}">✕</button></div>`; }).join('');
  $('t-buy').textContent = `Checkout ${money(total())}`; tick();
}
function tick() {
  if (!expiresAt || !mine.length) { $('clock').textContent = ''; return; }
  const s = Math.ceil((expiresAt - Date.now() - skew) / 1000);
  if (s <= 0) { if (saving) return; expiresAt = null; mine = []; toast('Your hold ran out, so the seats were released.'); drawTray(); drawMap(); return; }
  $('clock').textContent = `Held for ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
async function showTickets() {
  $('orders').textContent = 'Loading…'; let orders;
  try { orders = await store.orders(); } catch (x) { $('orders').textContent = x.message; return; }
  $('orders').innerHTML = orders.flatMap(o => {
    const e = findGame(o.eventId), [v, h] = o.eventId.toUpperCase().split('-').map(k => ARENAS[k]); if (!e && !(v && h)) return [];
    const title = e ? e.title : `${v.nick} at ${h.nick}`, info = e ? `${when(e)}. ${e.place}` : 'This game is no longer on the schedule. It may have been postponed.';
    return o.tickets.map(t => {
      const [sec, row, n] = t.seat.split('-'), q = qrcode(0, 'M'); q.addData(t.code, 'Alphanumeric'); q.make();
      return `<article class="tick"><div><div><h2>${esc(title)}</h2><p>${esc(info)}</p></div><dl><div><dt>Section</dt><dd>${esc(sec)}</dd></div><div><dt>Row</dt><dd>${esc(row)}</dd></div><div><dt>Seat</dt><dd>${esc(n)}</dd></div></dl><p>${esc(o.name)}, ${money(t.price)}</p></div><aside>${q.createSvgTag({ cellSize: 4, margin: 4, scalable: true })}<span>Order ${esc(o.id)}</span></aside></article>`;
    });
  }).join('') || '<p>No tickets yet. <a href="#home">Find a game</a></p>';
}

// ---------- Wiring ----------
function route() {
  let id = location.hash.slice(1), e = findGame(id);
  if (e && !onSale(e)) { toast('That game has already been played.'); id = e.at; e = null; }
  const page = e ? 'event' : id === 'tickets' ? 'tickets' : 'home', was = !$('home').hidden;
  for (const p of ['home', 'event', 'tickets']) $(p).hidden = p !== page;
  if ($('checkout').open) $('checkout').close();
  if (sitting) { view.mode = 'model'; seated(false); }
  if (page !== 'event') event = null;
  if (page !== 'home' || !was) scrollTo(0, 0); document.title = e ? `${e.title}, Seatview` : 'Seatview: NBA games from every seat';
  if (e) showEvent(e); else if (page === 'tickets') showTickets(); else { const k = ARENAS[id] ? id : ''; showHome(k); if (k && was && innerWidth < 900) $('g-title').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
}
$('f-n').innerHTML = Array.from({ length: MAX_SEATS }, (_, i) => `<option${i === 1 ? ' selected' : ''}>${i + 1}</option>`).join('');
$('f-max').oninput = e => { maxPrice = +e.target.value; $('f-out').textContent = money(maxPrice); if (venue && seen && !section) drawMap(); };
$('f-go').onclick = () => {
  if (!event || !seen) return;
  const n = +$('f-n').value, g = bestSeats(venue, taken, n, maxPrice);
  if (!g) return toast(`No ${n} seats together at ${money(maxPrice)} or less.`);
  openSection(g[0].sec, g[n >> 1]); setSeats(g.map(s => s.id));
};
$('m-back').onclick = () => { section = null; if (view) { view.mode = 'model'; view.focusOn(null); } caption(); drawMap(); };
$('map').onclick = e => hit(e.target);
$('map').onkeydown = e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return hit(e.target); }
  if (e.key === 'Escape' && section) return $('m-back').click();
  const s = section && venue.byId.get(e.target.dataset?.key), d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  if (!s || !d) return; e.preventDefault();
  const row = section.rows[s.r + d[0]]; if (!row) return;
  const k = d[0] ? Math.round(s.k + (row.length - section.rows[s.r].length) / 2) : s.k + d[1], x = row[Math.max(0, Math.min(row.length - 1, k))];
  e.target.setAttribute('tabindex', -1); const n = $('map').querySelector(`[data-key="${x.id}"]`); n.setAttribute('tabindex', 0); n.focus();
};
$('chips').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.drop) { setSeats(mine.filter(x => x !== b.dataset.drop)); return caption(); }
  const s = venue.byId.get(b.dataset.see); section = s.sec; seen = s; view?.focusOn(s.sec); look(s); drawMap(); drawTray();
};
$('i-exit').onclick = leaveSeat; $('i-buy').onclick = () => $('t-buy').click(); $('i-seat').onclick = () => { const own = mine.includes(seen.id); toggle(seen); if (own) leaveSeat(); };
$('i-tilt').onclick = async () => {
  const b = $('i-tilt'), on = b.getAttribute('aria-pressed') !== 'true', ok = await view.followPhone(on);
  b.setAttribute('aria-pressed', ok); if (on && !ok) toast('Motion isn’t available on this device. Drag to look around instead.');
};
addEventListener('popstate', () => { if (sitting && event) toModel(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && sitting && !$('checkout').open) { e.preventDefault(); leaveSeat(); } });
$('v-model').onclick = toModel; $('v-seatview').onclick = () => { if (seen) look(seen); };
$('v-roof').onclick = () => { view?.setRoof(!view.roof); caption(); };
$('v-price').onclick = () => { view?.setPrices(!view.prices); caption(); };
$('z-in').onclick = () => view?.zoom(.75); $('z-out').onclick = () => view?.zoom(1.33); $('z-reset').onclick = () => view?.reset();
$('g-team').innerHTML = '<option value="">All arenas</option>' + Object.entries(ARENAS).sort((a, b) => a[1].team < b[1].team ? -1 : 1).map(([k, a]) => `<option value="${k}">${esc(a.team)}, ${esc(a.arena)}</option>`).join('');
$('g-team').onchange = e => { location.hash = e.target.value || 'home'; };
$('g-date').onchange = e => { on = e.target.value; drawUSA(); drawGames(); };
$('g-clear').onclick = () => { on = ''; if (at) location.hash = 'home'; else showHome(); };
$('g-more').onclick = () => drawGames(30);
$('t-buy').onclick = () => {
  $('c-seats').innerHTML = mine.map(id => { const s = venue.byId.get(id); return `<li><span>${seatText(s)}</span><b>${money(s.sec.price)}</b></li>`; }).join('');
  $('c-err').textContent = ''; $('c-ok').textContent = `Get tickets, ${money(total())}`; $('checkout').showModal();
};
$('c-cancel').onclick = () => $('checkout').close();
$('c-form').oninput = () => { $('c-err').textContent = ''; };
$('c-form').onsubmit = async ev => {
  ev.preventDefault(); const name = $('c-name').value.trim(), email = $('c-email').value.trim(), err = $('c-err');
  if (!name) { err.textContent = 'Enter the name for the tickets.'; return $('c-name').focus(); }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Enter a valid email address.'; return $('c-email').focus(); }
  $('c-ok').disabled = true; err.textContent = '';
  try { await chain; await store.buy(event.id, { name, email, expect: total() }, event, venue); mine = []; expiresAt = null; $('checkout').close(); location.hash = 'tickets'; toast('You’re going! Your tickets are below.'); }
  catch (x) { err.textContent = x.message; } finally { $('c-ok').disabled = false; }
};
setInterval(tick, 1000);
setInterval(async () => { // pick up other people's purchases
  if (!event || !seen || document.hidden || saving || store.demo) return;
  const before = [...taken].join() + mine; await refresh().catch(() => {}); if (event && [...taken].join() + mine !== before) { drawMap(); drawTray(); }
}, 8000);
let wide = innerWidth; addEventListener('resize', () => { if (event && section && innerWidth !== wide) drawMap(); wide = innerWidth; });
addEventListener('hashchange', route);

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ name: $('c-name').value, email: $('c-email').value }));
const boot = async d => {
  $('c-name').value = d?.name || ''; $('c-email').value = d?.email || '';
  store = await openStore();
  if (store.demo) $('demo-note').textContent += ' Your holds and tickets are saved only in this browser.';
  const last = store.events.reduce((d, e) => e.date > d ? e.date : d, ''); $('g-date').min = new Date().toLocaleDateString('en-CA'); $('g-date').max = last.slice(0, 10); $('g-updated').textContent = `Schedule and lowest prices (Vivid Seats) from ESPN, checked ${new Date(UPDATED + 'T12:00').toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}.`;
  route(); window.started = true; sessionStorage.removeItem('retried');
};
if (hot?.ready) hot.ready(boot); else boot(hot?.data);

// Each arena's levels. Section names, their order, the gaps between them and what faces centre court follow the arena maps shown on
// Seat Seven (seatseven.io, December 2026). Row counts and how rows are labelled come from published seating guides (2019 to 2026).
// The real rows and seat numbers are in seats.js; where a row's seats aren't published, venues.js works them out from the room there is. `est` lists what else had to be estimated.
//
// A level is [name, sections, centre, rows, first row's label, floors of suites above it, extras].
// sections: names in the order they are numbered. 'x:1.5' is half as wide again as its neighbours. '~a:4' is a gap, four sections wide.
// centre: what sits in the middle of [the near side, the left end, the far side, the right end], seen from above. '105|' is the line after 105.
// rows 0: as many as the arena's capacity needs. extras, where a number of rows below 1 is a share of the level's rows:
//   short: { rows: sections } for sections with fewer rows; trim: the same, with the arena's outside wall closer in there too
//   skip: { rows: sections } for sections that start further back; lead: [rows, sections] for the only ones with these extra front rows
//   doors: a tunnel between a section and the next one, over some rows, w metres into both (or one side). With a name it holds that section
//   shifts: the line between a section and the next one moves by some metres over these rows; deep: rows that only some sections have
//   back: a smaller level over some of its sections: { name, sections, over: [first, last], after: rows kept in front, rows, first, gap }
//   boxes: suites people can sit in, two rows each, on one of the floors above the level
// shape: the inside edge of the bowl, see edge() in venues.js. max: half its length outside, to fit the building.
// depth: metres from one row to the next, .82 unless the building is too tight for that.
// ccw: this arena numbers its sections anticlockwise. floor: named seats beside the court, in the same four places, clockwise.
// risers: more floor seats, [place, name, from, to, metres from centre court, rows]. bridges: seats hung from the roof.
const run = (first, n, step = 1, pre = '', end = '') => Array.from({ length: n }, (_, i) => pre + (first + i * step) + end);
const two = (pre, from, to) => run(from, to - from + 1).map(n => pre + n.padStart(2, 0));
const list = s => s.split(' ');
/** Give some sections another width. */
const wide = (names, widths) => names.map(n => widths[n] ? `${n}:${widths[n]}` : n);
/** Floor blocks behind the seats at both ends of the court, clockwise. null leaves a gap. */
const behind = (left, right, rows = 4) => [['left', left, 1], ['right', right, -1]].flatMap(([place, names, s]) => names.map((n, i) => n && [place, n, s * (7.6 - 15.2 * i / names.length - .15), s * (7.6 - 15.2 * (i + 1) / names.length + .15), 20.5, rows])).filter(Boolean);
const beside = (near, far, dist, rows) => [['near', near, 1], ['far', far, -1]].flatMap(([place, names, s]) => names.map((n, i) => [place, n, s * (13.2 - 26.4 * i / names.length - .15), s * (13.2 - 26.4 * (i + 1) / names.length + .15), dist, rows]));
const plan = (est, levels, { shape = {}, ccw = false, ...more } = {}) => ({ est, levels, shape, ccw, ...more });
const but = (names, out) => names.filter(n => !list(out).includes(n));
const BLOCKS = behind(['C9', 'C10'], ['C11', 'C12']), LONG = { hx: 24.5, hz: 8.6, r: 8 };
/** Entrances in the corners, between each of these sections and the next. */
const corners = (at, rows = .35, w = 1.5) => [{ at, rows: [0, rows], w }];

export const PLANS = {
  ATL: plan('Terrace rows', [
    ['Lower level', run(101, 22), ['119', '102|', '108', '113|'], 26, 'A', 1, { doors: corners('104 111 115 122', .3) }],
    ['Terrace', ['~a:.5', ...run(1, 8, 1, 'T'), '~n:9', ...run(9, 9, 1, 'T'), '~b:.5', ...run(18, 9, 1, 'T')], ['T22', 'T5', '~n', 'T13'], 5, 'A', 0],
    ['Upper level', [...run(201, 5), '~a:2', ...run(207, 5), '~b:2', ...run(213, 5), '~c:.8', ...run(219, 8), '~d:.8'], ['222|', '203', '209', '215'], 24, 'A']],
  { shape: { hx: 23, r: 10, bowEnd: 8 }, floor: [['FLOOR8', 'FLOOR9'], ['FLOOR1', 'FLOOR2'], ['FLOOR3', 'FLOOR4', 'FLOOR5'], ['FLOOR6', 'FLOOR7']], risers: behind(['101L', '102L', '103L', '104L'], ['112L', '113L', '114L', '115L'], 3) }),
  BKN: plan('', [
    ['Lower level', wide(list('1 3 4 6 7 8 9 10 12 13 15 16 17 19 20 22 23 24 25 26 28 29 31'), { 6: .7, 10: .7, 22: .7, 26: .7, 1: 1.4 }), ['24', '31|', '8', '16'], 25, 1, 1, { doors: [{ at: '29', side: 'after', rows: [0, .5], w: 1.8 }] }],
    ['100 level', wide(list('102 104 105 106 107 108 109 110 111 112 114 115 116 117 120 121 122 123 124 125 126 LG2 LG3 LG4 LG5 ~w:1.2'), { 106: .6, 110: .6, 122: .6, 126: .6 }), ['124', 'LG5|', '108', '116'], 7, 1, 1],
    ['200 level', list('201 202 203 204 205 206 207 209 210 211 212 213 214 215 217 218 219 220 221 222 223 225 226 227 228 229 230 231'), ['223|', '231|', '207|', '215|'], 20, 1, 0, { trim: { .6: '201 215 217 231', .85: '202 203 204 212 213 214 218 219 220 228 229 230' } }]], { shape: { hx: 19, r: 8, flat: 1 } }),
  BOS: plan('club rows', [
    ['Loge', wide(run(1, 21), { 6: 1.3, 7: 1.3, 17: 1.3, 18: 1.3, 5: .8, 8: .8 }), ['12', '17|', '1', '6|'], 29, 1, 0, { lead: [3, '6 7 17 18'], doors: corners('14 18', .4) }],
    ['Club', ['C111', 'C113', 'C115', '~e:9', 'C137', 'C139', 'C141', 'C143', 'C145', '~w:9', 'C107', 'C109'], ['C141', '~w', 'C111', '~e'], 6, 'A', 2],
    ['Balcony', run(301, 30), ['316', '323|', '301', '308|'], 15, 1]], { shape: LONG, depth: .7 }),
  CHA: plan('200 level rows, lounge rows', [
    ['Lower level', wide(run(101, 17), { 102: 1.5, 103: 1.8, 116: 2.6, 108: .5, 111: .5 }), ['114', '117|', '105', '109|'], 22, 'A', 1, { skip: { .5: '108 111' } }],
    ['Lounge', ['L01', 'L02', 'L03', '~all:18'], ['~all', '~all', '~all', 'L02'], 4, 'A', 1],
    ['Upper level', wide(run(201, 33), { 215: .7, 219: .7 }), ['225|', '233|', '208|', '217'], 0, 'A', 0, { trim: { .65: '201 202 232 233 214 220', .8: '203 231', .5: '215 219', .4: '216 217 218' } }]], { shape: { hx: 21, r: 9, flat: 2 }, depth: .72 }),
  CHI: plan('', [
    ['100 level', run(101, 22), ['111|', '117', '122|', '106'], 25, 1, 2, { lead: [3, '117 106'] }], ['200 level', run(201, 34), ['217|', '226', '234|', '209'], 8, 1, 1],
    ['300 level', run(301, 34), ['317|', '326', '334|', '309'], 17, 1, 0, { short: { .67: run(315, 6) } }]], { shape: LONG }),
  CLE: plan('how the lower rows divide between the 100 level and the club, Penthouse rows, and the names Corner 1 to Corner 8, which the map leaves blank', [
    ['100 level', run(101, 26), ['120|', '101', '107|', '114'], 20, 1, 0],
    ['Club', ['C106', 'C107', 'C108', 'C109', 'Corner 1', 'Corner 2', 'A1', 'A2', 'A3', 'A4', 'Corner 3', 'Corner 4', 'C119', 'C120', 'C121', 'C122', 'Corner 5', 'Corner 6', '~w:3', 'Corner 7', 'Corner 8'], ['C120|', '~w', 'C107|', 'A2|'], 14, 1, 2],
    ['Loudville', [...run(201, 16), '~e:3', ...run(217, 15)], ['223|', '201', '209|', '~e'], 17, 1, 0, { back: { name: 'Penthouse', sections: ['Penthouse'], over: ['222', '225'], after: 12, rows: 4, first: 1 } }]], { shape: { hx: 25, r: 10, flat: 5 }, risers: BLOCKS }),
  DAL: plan('', [
    ['Lower level', run(101, 24), ['106|', '112|', '118|', '124|'], 29, 'A', 1, { lead: [3, '101 112 113 124'], doors: corners('109 114', .4) }], ['Platinum', [...run(201, 13), '~w:6', ...run(214, 12)], ['209|', '~w', '217|', '201'], 8, 'A', 2],
    ['Terrace', run(301, 34), ['309|', '318', '326|', '301'], 24, 'A', 0, { trim: { 20: but(run(301, 34), '324 325 326 327 328 329') }, shifts: [{ at: '324 325 326 327 328', rows: [9, 24], by: 2.5 }, { at: '307 308 309 310 311', rows: [11, 24], by: -2.5 }] }]],
  { shape: LONG, floor: [['C1', 'C2'], ['12', '13'], ['C3', 'C4'], ['24', '1']] }),
  DEN: plan('how the 17 upper rows divide between the odd sections in front and the even ones behind', [
    ['Lower level', run(102, 24, 2), ['148|', '112|', '124|', '136|'], 25, 1, 1, { lead: [3, '112 114 136 138'], doors: corners('106 118 130 142'), boxes: [{ ccw: true, sections: [...run(1, 9, 1, 'S'), '~e:7', ...run(10, 33, 1, 'S')], centre: ['S42|', 'S30|', 'S18|', '~e'] }] }],
    ['Club level', [...run(202, 15, 2), '~n:1.2', ...run(232, 15, 2)], ['260|', '216', '~n', '246'], 7, 1, 1, { boxes: [{ ccw: true, sections: [...run(43, 39, 1, 'S'), '~w:2', ...run(82, 14, 1, 'S')], centre: ['S95|', '~w', 'S67|', 'S55'] }] }],
    ['Upper level, front', list('301 303 305 309 311 313 317 319 321 323 327 331 333 335 339 341 343 345 349 351 353 357 359 361 363 367 369 373 375 379'), ['301|', '321', '341|', '361'], 3, 1, 0],
    ['Upper level', run(302, 40, 2), ['302', '322', '342', '362'], 14, 4]],
  { shape: LONG, floor: [['HCS', 'VCS'], ['CS110', 'CS116'], ['CS122', 'CS124', 'CS126', 'CS128'], ['CS140']] }),
  DET: plan('mezzanine rows, rows of 301, the GPB and the G sections', [
    ['Lower level', wide(run(101, 26), { 107: .6, 108: .6, 109: 1.4, 110: .6, 111: .6, 120: .6, 121: .6, 122: 1.4, 123: .6, 124: .6 }), ['122', '102|', '109', '115|'], 26, 1, 1, { short: { 23: '109 122' },
      doors: [{ at: '112', side: 'after', rows: [0, 8], w: 3, name: '113A' }, { at: '118', side: 'before', rows: [0, 9], w: 3, name: '118A' }, { at: '125', side: 'after', rows: [0, 8], w: 3, name: '126A' }],
      back: [['A B', '106'], ['C', '107'], ['D', '108'], ['E', '110'], ['F', '111'], ['G H', '112'], ['J K', '119'], ['L', '120'], ['N', '124'], ['P Q', '125']].map(([names, at]) => ({ name: 'Loge', sections: list(names), over: [at, at], after: 24, rows: 2, first: 1, gap: 0 })),
      boxes: [{ sections: [...run(1, 48, 1, 'S'), ...run(1, 11, 1, 'LC')], centre: ['S39|', 'LC6', 'S10', 'S24|'] }] }],
    ['Mezzanine', [...run(1, 18, 1, 'M'), 'M19A', 'M19B', ...run(20, 15, 1, 'M')], ['M28', 'M2|', 'M11', 'M19A|'], 4, 1, 1],
    ['Upper level', wide(run(201, 32), { 201: .7, 206: .7, 205: .7, 232: .7 }), ['226|', '203', '211|', '219'], 12, 1, 0, { deep: 6, trim: { 12: but(run(201, 32), '201 202 203 204 205 206 209 210 211 212 213 214 224 225 226 227 228 229') }, back: [
      { name: '300 level', sections: ['301'], over: ['201', '206'], after: 12, rows: 2, first: 1 }, { name: 'GPB', sections: ['GPB1'], over: ['209', '209'], after: 12, rows: 2, first: 1 },
      { name: 'GPB', sections: run(2, 7, 1, 'GPB'), over: ['209', '214'], after: 12, gap: 3.3, rows: 2, first: 1 }, { name: 'G level', sections: run(1, 18, 1, 'G').reverse(), over: ['224', '229'], after: 12, rows: 1, first: 1 }, { name: 'G level', sections: run(21, 11, 1, 'G').reverse(), over: ['224', '229'], rows: 1, first: 1 }] }]],
  { shape: { hx: 23 }, floor: [['VIPFF', 'VIPAA'], ['VIPA', 'VIPB'], ['VIPC', 'VIPD'], ['VIPE', 'VIPF']], risers: behind(['F1', 'F2', null, 'F3', 'F4'], ['Cure']), depth: .79 }),
  GSW: plan('rows of 125 to 129, BR1 to BR3 and MC1 to MC3', [
    ['Lower level', run(101, 24), ['115|', '121|', '103|', '109|'], 24, 1, 2, { boxes: [{ sections: [...run(1, 44, 1, 'S'), '~w:9'], centre: ['S36|', '~w', 'S8|', 'S22|'] }] }],
    ['Upper level', wide([...run(201, 25), '~w:4.5'], { 206: .5, 220: .5, 205: 1.3, 207: 1.3, 219: 1.3, 221: 1.3, 213: .7 }), ['220', '~w', '206', '213'], 21, 1, 0, {
      shifts: [{ at: '205 219', rows: [0, 5], by: -3 }, { at: '206 220', rows: [0, 5], by: 3 }, { at: '212', rows: [12, 21], by: -1.5 }, { at: '213', rows: [12, 21], by: 1.5 }], back: [
        { name: '100 level, west end', sections: run(125, 5), over: ['~w', '~w'], after: 0, rows: 11, first: 1, skip: { 3: '127' } }, { name: 'BR', sections: run(1, 3, 1, 'BR'), over: ['~w', '~w'], rows: 1, first: 1 }, { name: 'MC', sections: run(1, 3, 1, 'MC'), over: ['~w', '~w'], rows: 4, first: 1 }] }]],
  { shape: { r: 11, hx: 24, hz: 13 }, floor: [['VIP'], ['C3', 'C4'], ['C5', 'C6'], ['C7', 'C8']], risers: [...beside(['14', '15', '16', '17'], ['2', '3', '4', '5'], 11.2, 4), ...behind(['21', '22'], ['9', '10'])], depth: .78 }),
  HOU: plan('', [
    ['100 level', wide(run(101, 26), { 105: .5, 109: .5, 118: .5, 122: .5, 104: .8, 110: .8, 117: .8, 123: .8 }), ['107', '113|', '120', '126|'], 30, 1, 2, { lead: [3, '101 113 114 126'], doors: corners('103 110 123', .25) }],
    ['400 level', [...run(401, 4), '~a:.9', ...run(405, 10), '~b:.9', ...run(415, 7), '~c:.9', ...run(422, 10), '~d:.9', ...run(432, 3)], ['409|', '418', '426|', '401'], 16, 1, 0, { trim: { 13: '401 418 425 428' } }]],
  { shape: LONG, floor: [['C105A', 'C106A', 'C107A', 'C108A', 'C109A'], ['C113A', 'C114A'], ['C118A', 'C119A', 'C120A', 'C121A', 'C122A'], ['C126A', 'C101A']], depth: .78 }),
  IND: plan('200 level rows', [
    ['Lower level', wide(run(1, 20), { 4: .7, 6: .7, 15: .7, 17: .7, 7: 1.3, 11: 1.4 }), ['16', '20|', '5', '11'], 28, 1, 0], ['Mezzanine', [...run(101, 7), '~e:6', ...run(114, 7), '~w:3'], ['116', '~w', '105', '~e'], 12, 1, 1, { skip: { 5: '116' } }],
    ['Balcony', run(201, 32), ['224|', '232|', '208|', '216|'], 0, 1, 0, { trim: { .55: '201 202 215 216 217 218 231 232', .75: '203 214 219 230' } }]],
  { shape: { hx: 18.6, r: 9, flat: 1 }, floor: [['H', 'J', 'K'], ['B', 'A'], ['C', 'D'], ['F', 'G']], depth: .68 }),
  LAC: plan('how the rows of sections 4, 6 and 30 divide between Club and Main; the Wall is not as steep as the real one', [
    ['Main, Club and Wall', list('MAIN01 MAIN02 CLUB04 CLUB06 CLUB08 CLUB09 CLUB10 MAIN12:1.6 WALL14:1.2 WALL15:1.6 WALL17:1.4 WALL19:1.6 WALL20:1.2 MAIN22:1.6 CLUB24 CLUB25 CLUB26 MAIN28 CLUB30 MAIN32'), ['CLUB25', 'MAIN01', 'CLUB09', 'WALL17'], 26, 1, 2, { back: ['04', '06', '30'].map(n => ({ name: 'Main', sections: ['MAIN' + n], over: ['CLUB' + n, 'CLUB' + n], after: 14, rows: 11, first: 1 })) }],
    ['Terrace', wide([...two('TERR', 1, 12), ...two('TERW', 13, 21), ...two('TERR', 22, 32)], { TERR08: .55, TERR10: .55, TERR24: .55, TERR26: .55 }), ['TERR25', 'TERR01', 'TERR09', 'TERW17'], 14, 1, 0, { trim: { 11: two('TERW', 13, 21) } }]],
  { shape: { hx: 20, hz: 13.5, r: 9, flat: 5 }, floor: [['C1', 'C2', 'C3'], ['C4', 'C5'], ['C6', 'C7'], ['C8', 'C9']], risers: beside(['FLR24', 'FLR25', 'FLR26'], ['FLR8', 'FLR9', 'FLR10'], 11, 2), depth: .74 }),
  LAL: plan('Premier rows', [
    ['100 level', wide(run(101, 19), { 103: .6, 109: .6, 113: .6, 118: .6, 104: .8, 105: .8, 108: 1.6, 114: 1.6, 117: 1.6 }), ['101', '106|', '111', '115|'], 22, 1, 0],
    ['Premier', [...run(1, 9, 1, 'PR'), ...run(205, 6), ...run(10, 9, 1, 'PR'), ...run(214, 6)], ['PR5', '207|', 'PR14', '216|'], 13, 1, 3, { skip: { 5: 'PR8 PR9 PR10 PR11' } }], ['300 level', run(301, 34), ['301', '309|', '318', '326|'], 15, 1]], { shape: { hx: 24, hz: 12, r: 11 }, risers: behind(['C9', 'C10', 'C11', 'C12'], ['C13', 'C14', 'C15', 'C16']) }),
  MEM: plan('rows of the club boxes', [
    ['Plaza', run(101, 18), ['105', '118|', '114', '109|'], 24, 'A', 0, { doors: corners('102 107 111 116', .25) }],
    ['Pinnacle', ['103A:1.3', ...run(1, 7, 1, 'P'), '107A:1.3', ...run(1, 9, 1, 'CB', ':.8'), '112A:1.3', ...run(8, 7, 1, 'P'), '116A:1.3', '~w:5'], ['P4', '~w', 'P11', 'CB5'], 11, 'A', 1],
    ['Terrace', run(201, 32), ['208|', '232|', '224|', '216|'], 18, 'A', 0, { trim: { 16: '206 211 222 227', 14: '201 202 203 230 231 232', 12: '216 217' } }]], { shape: { hx: 21, r: 9, flat: 2 }, ccw: true, depth: .78 }),
  MIA: plan('rows at the ends of the 300 level and in the 400 level', [
    ['100 level', run(101, 24), ['118|', '124|', '106|', '112|'], 36, 1, 2, { lead: [2, '101 124 112 113'], doors: [{ at: '123', side: 'after', rows: [0, 9], w: 2 }, { at: '113', side: 'before', rows: [0, 9], w: 2 }] }],
    ['300 level', wide(run(301, 32), { 305: .7, 312: .7, 321: .7, 328: .7, 306: 1.3, 311: 1.3, 322: 1.3, 327: 1.3 }), ['324|', '332|', '308|', '316|'], 18, 1, 0, { back: [
      { name: '400 level, west', sections: run(401, 10), over: ['329', '304'], after: 7, rows: 10, first: 1 }, { name: '400 level, east', sections: run(411, 10), over: ['313', '320'], after: 7, rows: 10, first: 1 }] }]], { shape: { hx: 24, hz: 9.4, r: 7, bow: 7, bowEnd: 6 }, depth: .74 }),
  MIL: plan('rows of 111 and 122', [
    ['Lower level', [...run(101, 10), ...run(112, 10)], ['106', '112', '117', '101'], 30, 1, 2, { doors: corners('102 108 114 119', .2, 1.2) }], ['Gallery', list('201 202 203 ~a:.6 205 206 207 208 209 210 211 212 213 214 215 216 217 218 219 220 221 222 223 224 225 ~b:.6 227 228'), ['208', '215', '222', '201'], 14, 1, 0, { trim: { 12: '205 211 201 215' } }]], { shape: { hx: 25, r: 10, flat: 3 }, risers: behind(['C9', '111'], ['122', 'C10']) }),
  MIN: plan('', [
    ['Lower level', wide(list('101 104 106 109 110 111 112 113 116 118 120 121 122 124 126 129 130 131 132 133 136 138'), { 104: 2, 138: 2, 106: 1.8, 116: 1.8, 126: 1.8, 136: 1.8, 101: 1.3, 120: .8, 122: .8, 121: .8 }), ['111', '121', '131', '101'], 26, 'A', 1, { short: { 23: '110 111 112 130 132 106 116 126 136' }, skip: { 10: '121', 6: '101' } }],
    ['Upper level', run(201, 40), ['211', '221', '231', '201'], 22, 'A', 0, { trim: { 20: run(229, 5) }, skip: { 4: '203 219 223 239' } }]], { shape: { hx: 25, r: 9, flat: 1 }, risers: BLOCKS, depth: .78 }),
  NOP: plan('', [
    ['100 level', wide(run(101, 24), { 103: .7, 110: .7, 115: .7, 122: .7 }), ['124|', '106|', '112|', '118|'], 28, 1, 2, { lead: [3, '106 107 118 119'] }], ['300 level', run(301, 32), ['332', '308', '316', '324'], 20, 1, 0, { skip: { 4: '308 324' }, shifts: [{ at: '301 315 317 331 304 311 320 327', rows: [0, 3], by: 1.2 }, { at: '330 332 314 316 303 310 319 326', rows: [0, 3], by: -1.2 }] }]],
  { shape: LONG, floor: [['123F', '124F', '102F'], ['106F', '107F'], ['111F', '112F', '113F', '114F'], ['118F', '119F']] }),
  NYK: plan('200 level rows, rows at both ends, in the 400s and in SS1 to SS17; the numbers 201 to 207, 215, 217 and 218, which the map leaves blank', [
    ['100 level', wide(run(101, 20).map(n => n === '106' || n === '108' ? n + 'D' : n), {}), ['117', '112', '107', '102'], 22, 1, 2, { doors: [{ at: 'all', rows: [17, 21], w: .8 }], back: ['106', '108'].map(n => ({ name: '100 level', sections: [n], over: [n + 'D', n + 'D'], after: 8, rows: 14, first: 9, gap: 0 })) }],
    ['200 level', run(201, 27), ['224', '217|', '211', '204'], 0, 1, 0, { doors: [{ at: '208 209 210 211 212 213 221 222 223 224 225 226', rows: [4, 8], w: .8 }], back: [{ name: '400 level', sections: wide(run(413, 8), { 413: .7, 420: .7 }), over: ['215', '220'], after: 10, rows: 7, first: 1 }, { name: 'SS sections', sections: run(1, 17, 1, 'SS'), over: ['201', '207'], after: 14, inset: .042, rows: 2, first: 1 }] }]],
  { shape: { r: 11, hx: 23, hz: 14.5, bow: 6, bowEnd: 6 }, ccw: true, floor: [['12D', '11D', '10D'], ['C1', 'C2'], ['6D', '5D', '4D'], ['C3', 'C4']], risers: behind(['9', 'C5', '8', '7'], ['3', '2', 'C6', '1'], 4),
    bridges: [['near', run(324, 5).reverse(), 35, -35, -5], ['far', run(310, 7).reverse(), -35, 35, -5]], depth: .73 }),
  OKC: plan('', [
    ['100 level', run(101, 20), ['105|', '110|', '115|', '120|'], 28, 'A', 1, { lead: [3, '101 110 111 120'], doors: corners('102 108 112 118', .4) }],
    ['Club level', [...list('LT201 LT202 TS203'), ...run(204, 10), '~w:5', ...run(218, 10), ...list('TS228 LT229 LT230')], ['208', '~w', '223', 'LT230|'], 8, 'A', 1],
    ['Loud City', run(301, 30), ['308|', '316', '323|', '301'], 17, 'A', 0, { doors: [{ at: 'all', side: 'after', rows: [0, 7], w: 2.2 }, { at: '301 316', side: 'before', rows: [0, 7], w: 2.2 }] }]], { shape: LONG }),
  ORL: plan('club rows', [
    ['Terrace', run(101, 18), ['114|', '101', '105|', '110'], 27, 1, 0, { doors: corners('103 107 112 116', .3), back: { name: 'Terrace', sections: ['109A', '110A', '111A'], over: ['109', '111'], rows: 13, first: 23 } }],
    ['Club', ['CA', 'CB', 'CC', 'CD', 'CE', 'CF', 'Suite A:1.5', '~e:3', 'Suite B:1.5', ...list('A B C D E F G H I J K L M N').map(n => n + ':.44'), '~w:5'], ['G|', '~w', 'CC|', '~e'], 6, 1, 2],
    ['Promenade', wide([...run(202, 31), '~w:2'], { 207: .7, 211: .7, 223: .7, 227: .7 }), ['225', '~w', '209', '217'], 16, 1]], { shape: { bowEnd: 10, bow: 3 }, depth: .77 }),
  PHI: plan('club box rows', [
    ['100 level', run(101, 24), ['113', '107', '101', '119'], 26, 1, 0, { doors: corners('104 109 116 121', .15) }], ['Club boxes', [...run(1, 4, 1, 'CB'), '~w:5', ...run(10, 7, 1, 'CB'), '~e:5', ...run(22, 3, 1, 'CB')], ['CB13', '~w', 'CB1', '~e'], 7, 1, 2],
    ['200 level', list('201 202 203 204 204A 205 205A 206 207 207A 208 209 209A 210 210A 211 212 213 214 215 216 216A 217 217A 218 219 219A 220 221 221A 222 222A 223 224'), ['213', '207|', '201', '219|'], 23, 1]], { shape: { hx: 25, r: 10 }, ccw: true, risers: behind(['C9', null, 'C10'], ['C11', null, 'C12']) }),
  PHX: plan('how the rows of 119 to 121 divide between them and NC119 to NC121', [
    ['100 level', wide(run(101, 24), { 104: .8, 112: .8, 116: .8, 124: .8 }), ['114', '120', '102', '108'], 29, 1, 2, { back: { name: 'NC', sections: run(119, 3, 1, 'NC'), over: ['119', '121'], after: 20, rows: 8, first: 1 }, boxes: [
      { sections: [...run(1, 12, 1, 'A'), '~e:20', ...run(33, 12, 1, 'A'), '~w:20'], centre: ['A38|', '~w', 'A6|', '~e'] }, { floor: 1, sections: [...run(1, 12, 1, 'B'), '~r:50'], centre: ['~r', '~r', 'B6|', '~r'] }] }],
    ['200 level', wide(run(201, 32), { 207: 1.4, 208: 1.4, 214: 1.4, 215: 1.4, 223: 1.4, 224: 1.4, 230: 1.4, 231: 1.4, 206: .7, 209: .7, 213: .7, 216: .7, 222: .7, 225: .7, 229: .7, 232: .7, 201: 1.4, 205: 1.4, 217: 1.4, 221: 1.4 }), ['219', '227', '203', '211'], 14, 1, 0, { skip: { 3: '206 209 213 216 222 225 229 232' } }]],
  { shape: { r: 9, flat: 1 }, floor: [['113F', '114F', '115F'], ['C1', 'C2'], ['101F', '103F'], ['C3', 'C4']] }),
  POR: plan('club rows', [
    ['100 level', wide(list('101 102 103 105 106 107 108 110 111 112 113 114 116 117 118 119 121 122'), { 103: 1.3, 110: 1.3, 114: 1.3, 121: 1.3 }), ['101', '106|', '112', '117|'], 26, 'A', 1, { lead: [2, '106 107 117 118'] }],
    ['Club level', list('201 202 203 ~a:1.5 206 207 208 209 210 211 ~b:1.5 214 215 216 217 218 ~c:1.5 221 222 223 224 225 226 ~d:1.5 229 230'), ['201', '208|', '216', '223|'], 8, 'A', 1, { doors: [{ at: 'all', rows: [3, 6], w: .8 }] }],
    ['300 level', run(301, 34), ['301', '309|', '318', '326|'], 18, 'A', 0, { doors: [{ at: 'all', rows: [2, 6], w: .9 }] }]], { shape: { ...LONG, hz: 9.4, flat: 5 }, depth: .78 }),
  SAC: plan('', [
    ['100 level', run(101, 26), ['120', '126|', '107', '113|'], 27, 'A', 2, { skip: { 11: '102 112 115 125' }, shifts: [{ at: '101', rows: [0, 11], by: 2 }, { at: '112', rows: [0, 11], by: -2 }] }], ['200 level', wide([...run(201, 22), '~w:5'], { 201: 1.4, 202: 1.4, 208: 1.4, 209: 1.4, 214: 1.4, 215: 1.4, 221: 1.4, 222: 1.4 }), ['218', '~w', '205', '211|'], 20, 'A', 0, { trim: { 11: '210 211 212 213' } }]], { shape: { r: 9, flat: 1 } }),
  SAS: plan('', [
    ['Charter', ['~w:2', '3', '4', '6:1.6', '8:1.2', '10:1.6', '~e:7', '20:1.6', '22:1.2', '24:1.6', '25', '26', '~x:2'], ['22', '~x|', '8', '~e'], 14, 1, 0], ['Plaza', run(101, 28), ['122', '128|', '107', '114|'], 20, 15, 1],
    ['Balcony', [...run(200, 15), '~e:3', ...run(218, 14)], ['224', '200', '208', '~e'], 18, 1, 0, { trim: { 10: '200 201 231' }, skip: { 4: '204 208 212 213 219 222 224 228' } }]], { shape: { hx: 21, r: 9, flat: 1 }, depth: .71 }),
  TOR: plan('how the rows divide between the sections in front and the M sections, 105 and 116 behind', [
    ['100 level', wide(run(101, 22).map(n => n === '105' || n === '116' ? n + 'A' : n), { 101: 1.4, 104: 1.4, 106: .7, 117: .7, 110: .8, 121: .7 }), ['108', '113|', '119', '102|'], 32, 1, 3, { lead: [2, '102 103 113 114'], back: [
      { name: '100 level', sections: ['105'], over: ['105A', '105A'], after: 17, rows: 14, first: 16 }, { name: '100 level', sections: ['116'], over: ['116A', '116A'], after: 17, rows: 14, first: 16 },
      { name: 'M sections', sections: run(106, 5, 1, '', 'M'), over: ['106', '110'], after: 26, rows: 5, first: 1 }, { name: 'M sections', sections: run(117, 5, 1, '', 'M'), over: ['117', '121'], after: 26, rows: 5, first: 1 }] }],
    ['300 level', wide(run(301, 24), { 307: 1.8, 311: 1.8, 319: 1.8, 323: 1.8, 306: 1.4, 312: 1.4, 318: 1.4, 324: 1.4 }), ['309', '315', '321', '303'], 19, 1, 0, { short: { 8: '302 303 304 314 315 316', 15: '301 305 313 317' } }]], { shape: { hx: 24, hz: 9.4, r: 8 }, depth: .79 }),
  UTA: plan('upper bowl rows, and rows in the new sections above it', [
    ['Lower bowl', run(1, 22), ['18', '1|', '7', '12|'], 30, 1, 1, { short: { 27: '7 18' }, doors: corners('4 9 15 20', .3), boxes: [{ sections: [...run(1, 6, 1, 'S'), '~w:9', ...run(17, 19, 1, 'S'), '~e:7', ...run(44, 13, 1, 'S')], centre: ['S53|', '~w', 'S25|', '~e'] }] }],
    ['Upper bowl', wide(run(103, 35), { 110: .7, 112: .7, 114: .7, 130: .7, 132: .7, 134: .7, 116: .7, 118: .7, 126: .7, 128: .7, 120: .7, 122: .7, 124: .7 }), ['132', '104|', '112', '122'], 23, 1, 0, { skip: { 5: run(110, 13, 2) }, back: [
      { name: '500 level', sections: run(500, 5), over: ['103', '106'], after: 7, rows: 3, first: 1 }, { name: '550 level', sections: run(550, 5), over: ['103', '106'], rows: 3, first: 1 }, { name: '600 level', sections: ['640', '641', '642', ...run(600, 5)], over: ['103', '106'], rows: 3, first: 1 },
      { name: '600 level', sections: run(605, 5), over: ['107', '109'], after: 20, rows: 2, first: 1 }, { name: '600 level', sections: run(635, 5), over: ['135', '137'], after: 20, rows: 2, first: 1 }, { name: 'SL', sections: run(1, 13, 1, 'SL'), over: ['110', '115'], after: 20, rows: 2, first: 1 }, { name: 'SL', sections: ['SL14', 'SL15'], over: ['128', '129'], after: 20, rows: 2, first: 1 }] }]], {}),
  WAS: plan('how the 200 level rows divide between the sections in front and the L sections behind', [
    ['100 level', run(100, 22), ['100', '116|', '111', '105|'], 23, 'A', 1, { doors: corners('103 107 114 118', .45), boxes: [{ ccw: true, sections: ['S101', 'S102', 'S103', '~e:15', ...run(112, 6, 1, 'S'), '~w:15', 'S126', 'S127', 'S128'], centre: ['S128|', '~w', 'S114|', '~e'] }] }],
    ['200 level', [...run(200, 6), '~e:7', ...run(212, 11), '~w:3', ...run(225, 5)], ['200', '~w', '217', '~e'], 13, 'A', 1, { back: [['L217', '217'], ['L214', '220'], ['L213', '214'], ['L200', '200'], ['L215', '227'], ['L216', '203']].map(([n, at]) => ({ name: 'L sections', sections: [n], over: [at, at], after: 6, rows: 6, first: 'A' })) }],
    ['400 level', run(400, 34), ['400', '425', '417', '408|'], 17, 'A', 0, { trim: { 14: run(414, 7) } }]], { shape: { hx: 25, hz: 10.5 }, ccw: true, risers: BLOCKS, depth: .78 }),
};

// Each arena's levels. Section names, their order, the gaps between them and what faces centre court follow the arena maps shown on
// Seat Seven (seatseven.io, December 2026). Row counts and how rows are labelled come from published seating guides (2019 to 2026).
// Neither says how many seats a row has: venues.js works that out from the room there is. `est` lists what else had to be estimated.
//
// A level is [name, sections, centre, rows, first row's label, floors of suites above it, extras].
// sections: names in the order they are numbered. 'x:1.5' is half as wide again as its neighbours. '~a:4' is a gap, four sections wide.
// centre: what sits in the middle of [the near side, the left end, the far side, the right end], seen from above. '105|' is the line after 105.
// rows 0: as many as the arena's capacity needs. extras.short: { rows: [first section, last section] } for sections with fewer rows.
// extras.back: a smaller level over some of its sections: { name, sections, over: [first, last], after: rows kept in front, rows, first }.
// shape: the inside edge of the bowl, half its length and width in metres and its corners' radius. max: half its length outside, to fit the building.
// ccw: this arena numbers its sections anticlockwise. floor: named seats beside the court, in the same four places, clockwise.
const run = (first, n, step = 1, pre = '', end = '') => Array.from({ length: n }, (_, i) => pre + (first + i * step) + end);
const two = (pre, from, to) => run(from, to - from + 1).map(n => pre + n.padStart(2, 0));
const list = s => s.split(' ');
/** Give some sections another width. */
const wide = (names, widths) => names.map(n => widths[n] ? `${n}:${widths[n]}` : n);
const plan = (est, levels, more = {}) => ({ est, levels, shape: more.shape || {}, ccw: !!more.ccw, floor: more.floor });
const ROUND = { r: 10 }, SOFT = { r: 8 };

export const PLANS = {
  ATL: plan('Terrace rows', [
    ['Lower level', run(101, 22), ['119', '102|', '108', '113|'], 26, 'A', 1],
    ['Terrace', ['~a:.5', ...run(1, 8, 1, 'T'), '~n:9', ...run(9, 9, 1, 'T'), '~b:.5', ...run(18, 9, 1, 'T')], ['T22', 'T5', '~n', 'T13'], 5, 'A', 0],
    ['Upper level', [...run(201, 5), '~a:2', ...run(207, 5), '~b:2', ...run(213, 5), '~c:.8', ...run(219, 8), '~d:.8'], ['222|', '203', '209', '215'], 24, 'A']],
  { floor: [['FLOOR8', 'FLOOR9'], ['FLOOR1', 'FLOOR2'], ['FLOOR3', 'FLOOR4', 'FLOOR5'], ['FLOOR6', 'FLOOR7']] }),
  BKN: plan('', [
    ['Lower level', wide(list('1 3 4 6 7 8 9 10 12 13 15 16 17 19 20 22 23 24 25 26 28 29 31'), { 6: .7, 10: .7, 22: .7, 26: .7, 1: 1.4 }), ['24', '31|', '8', '16'], 25, 1, 1],
    ['100 level', wide(list('102 104 105 106 107 108 109 110 111 112 114 115 116 117 120 121 122 123 124 125 126 LG2 LG3 LG4 LG5 ~w:1.2'), { 106: .6, 110: .6, 122: .6, 126: .6 }), ['124', 'LG5|', '108', '116'], 7, 1, 1],
    ['200 level', list('201 202 203 204 205 206 207 209 210 211 212 213 214 215 217 218 219 220 221 222 223 225 226 227 228 229 230 231'), ['223|', '231|', '207|', '215|'], 20, 1]], { shape: SOFT }),
  BOS: plan('club rows', [
    ['Loge', wide(run(1, 21), { 6: 1.3, 7: 1.3, 17: 1.3, 18: 1.3, 5: .8, 8: .8 }), ['12', '17|', '1', '6|'], 26, 1, 0],
    ['Club', ['C111', 'C113', 'C115', '~e:9', 'C137', 'C139', 'C141', 'C143', 'C145', '~w:9', 'C107', 'C109'], ['C141', '~w', 'C111', '~e'], 6, 'A', 2],
    ['Balcony', run(301, 30), ['316', '323|', '301', '308|'], 15, 1]]),
  CHA: plan('200 level rows, lounge rows', [
    ['Lower level', wide(run(101, 17), { 102: 1.5, 103: 1.8, 116: 2.6, 108: .5, 111: .5 }), ['114', '117|', '105', '109|'], 22, 'A', 1],
    ['Lounge', ['L01', 'L02', 'L03', '~all:18'], ['~all', '~all', '~all', 'L02'], 4, 'A', 1],
    ['Upper level', wide(run(201, 33), { 215: .7, 219: .7 }), ['225|', '233|', '208|', '217'], 0, 'A']]),
  CHI: plan('', [
    ['100 level', run(101, 22), ['111|', '117', '122|', '106'], 22, 1, 2], ['200 level', run(201, 34), ['217|', '226', '234|', '209'], 8, 1, 1],
    ['300 level', run(301, 34), ['317|', '326', '334|', '309'], 17, 1]]),
  CLE: plan('club rows', [
    ['100 level', run(101, 26), ['120|', '101', '107|', '114'], 30, 1, 0],
    ['Club', ['C106', 'C107', 'C108', 'C109', '~e:2.5', 'A1', 'A2', 'A3', 'A4', '~f:2.5', 'C119', 'C120', 'C121', 'C122', '~w:10'], ['C120|', '~w', 'C107|', 'A2|'], 6, 1, 2],
    ['Loudville', [...run(201, 16), '~e:3', ...run(217, 15)], ['223|', '201', '209|', '~e'], 17, 1]]),
  DAL: plan('', [
    ['Lower level', run(101, 24), ['106|', '112|', '118|', '124|'], 26, 'A', 1], ['Platinum', [...run(201, 13), '~w:6', ...run(214, 12)], ['209|', '~w', '217|', '201'], 8, 'A', 2],
    ['Terrace', run(301, 34), ['309|', '318', '326|', '301'], 20, 'A']],
  { floor: [['C1', 'C2'], ['12', '13'], ['C3', 'C4'], ['24', '1']] }),
  DEN: plan('the odd-numbered front rows of the upper level carry the even section’s name', [
    ['Lower level', run(102, 24, 2), ['148|', '112|', '124|', '136|'], 22, 1, 1], ['Club level', [...run(202, 15, 2), '~n:1.2', ...run(232, 15, 2)], ['260|', '216', '~n', '246'], 7, 1, 1],
    ['Upper level', run(302, 40, 2), ['302', '322', '342', '362'], 17, 1]],
  { shape: SOFT, floor: [['HCS', 'VCS'], ['CS110', 'CS116'], ['CS122', 'CS124', 'CS126', 'CS128'], ['CS140']] }),
  DET: plan('mezzanine rows', [
    ['Lower level', wide(run(101, 26), { 107: .6, 108: .6, 109: 1.4, 110: .6, 111: .6, 120: .6, 121: .6, 122: 1.4, 123: .6, 124: .6 }), ['122', '102|', '109', '115|'], 26, 1, 1],
    ['Mezzanine', [...run(1, 18, 1, 'M'), 'M19A', 'M19B', ...run(20, 15, 1, 'M')], ['M28', 'M2|', 'M11', 'M19A|'], 4, 1, 1],
    ['Upper level', wide(run(201, 32), { 201: .7, 206: .7, 205: .7, 232: .7 }), ['226|', '203', '211|', '219'], 12, 1]],
  { floor: [['VIPFF', 'VIPAA'], ['VIPA', 'VIPB'], ['VIPC', 'VIPD'], ['VIPE', 'VIPF']] }),
  GSW: plan('rows of 125 to 129', [
    ['Lower level', run(101, 24), ['115|', '121|', '103|', '109|'], 27, 1, 2],
    ['Upper level', wide([...run(201, 25), '~w:4.5'], { 206: .5, 220: .5, 205: 1.3, 207: 1.3, 219: 1.3, 221: 1.3 }), ['220', '~w', '206', '213'], 21, 1, 0, { back: { name: '100 level, west end', sections: run(125, 5), over: ['~w', '~w'], after: 0, rows: 10, first: 1 } }]],
  { shape: { ...ROUND, hx: 21 }, floor: [['14', '15', '16', '17'], ['21', '22'], ['2', '3', '4', '5'], ['9', '10']] }),
  HOU: plan('', [
    ['100 level', wide(run(101, 26), { 105: .5, 109: .5, 118: .5, 122: .5, 104: .8, 110: .8, 117: .8, 123: .8 }), ['107', '113|', '120', '126|'], 28, 1, 2],
    ['400 level', [...run(401, 4), '~a:.9', ...run(405, 10), '~b:.9', ...run(415, 7), '~c:.9', ...run(422, 10), '~d:.9', ...run(432, 3)], ['409|', '418', '426|', '401'], 16, 1]],
  { shape: SOFT, floor: [['C105A', 'C106A', 'C107A', 'C108A', 'C109A'], ['C113A', 'C114A'], ['C118A', 'C119A', 'C120A', 'C121A', 'C122A'], ['C126A', 'C101A']] }),
  IND: plan('200 level rows', [
    ['Lower level', wide(run(1, 20), { 4: .7, 6: .7, 15: .7, 17: .7, 7: 1.3, 11: 1.4 }), ['16', '20|', '5', '11'], 28, 1, 0], ['Mezzanine', [...run(101, 7), '~e:6', ...run(114, 7), '~w:3'], ['116', '~w', '105', '~e'], 12, 1, 1],
    ['Balcony', run(201, 32), ['224|', '232|', '208|', '216|'], 0, 1]],
  { floor: [['H', 'J', 'K'], ['B', 'A'], ['C', 'D'], ['F', 'G']] }),
  LAC: plan('club seats inside sections 4, 6 and 30 carry the main section’s name; the Wall is not as steep as the real one', [
    ['Main, Club and Wall', list('MAIN01 MAIN02 MAIN04 MAIN06 CLUB08 CLUB09 CLUB10 MAIN12:1.6 WALL14:1.2 WALL15:1.6 WALL17:1.4 WALL19:1.6 WALL20:1.2 MAIN22:1.6 CLUB24 CLUB25 CLUB26 MAIN28 MAIN30 MAIN32'), ['CLUB25', 'MAIN01', 'CLUB09', 'WALL17'], 26, 1, 2],
    ['Terrace', wide([...two('TERR', 1, 12), ...two('TERW', 13, 21), ...two('TERR', 22, 32)], { TERR08: .55, TERR10: .55, TERR24: .55, TERR26: .55 }), ['TERR25', 'TERR01', 'TERR09', 'TERW17'], 14, 1]],
  { shape: SOFT, floor: [['FLR24', 'FLR25', 'FLR26'], [], ['FLR8', 'FLR9', 'FLR10'], []] }),
  LAL: plan('Premier rows', [
    ['100 level', wide(run(101, 19), { 103: .6, 109: .6, 113: .6, 118: .6, 104: .8, 105: .8, 108: 1.6, 114: 1.6, 117: 1.6 }), ['101', '106|', '111', '115|'], 22, 1, 0],
    ['Premier', [...run(1, 9, 1, 'PR'), ...run(205, 6), ...run(10, 9, 1, 'PR'), ...run(214, 6)], ['PR5', '207|', 'PR14', '216|'], 13, 1, 3], ['300 level', run(301, 34), ['301', '309|', '318', '326|'], 15, 1]]),
  MEM: plan('rows of the club boxes', [
    ['Plaza', run(101, 18), ['105', '118|', '114', '109|'], 24, 'A', 0],
    ['Pinnacle', ['103A:1.3', ...run(1, 7, 1, 'P'), '107A:1.3', ...run(1, 9, 1, 'CB', ':.8'), '112A:1.3', ...run(8, 7, 1, 'P'), '116A:1.3', '~w:5'], ['P4', '~w', 'P11', 'CB5'], 11, 'A', 1],
    ['Terrace', run(201, 32), ['208|', '232|', '224|', '216|'], 18, 'A']], { ccw: true }),
  MIA: plan('rows at the ends of the 300 level and in the 400 level', [
    ['100 level', run(101, 24), ['118|', '124|', '106|', '112|'], 34, 1, 2],
    ['300 level', wide(run(301, 32), { 305: .7, 312: .7, 321: .7, 328: .7, 306: 1.3, 311: 1.3, 322: 1.3, 327: 1.3 }), ['324|', '332|', '308|', '316|'], 18, 1, 0, { back: [
      { name: '400 level, west', sections: run(401, 10), over: ['329', '304'], after: 7, rows: 10, first: 1 }, { name: '400 level, east', sections: run(411, 10), over: ['313', '320'], after: 7, rows: 10, first: 1 }] }]], { shape: SOFT }),
  MIL: plan('', [
    ['Lower level', [...run(101, 10), ...run(112, 10)], ['106', '112', '117', '101'], 30, 1, 2], ['Gallery', list('201 202 203 ~a:.6 205 206 207 208 209 210 211 212 213 214 215 216 217 218 219 220 221 222 223 224 225 ~b:.6 227 228'), ['208', '215', '222', '201'], 13, 1]], { floor: [['C1', 'C2'], [null, '111'], ['C3', 'C4'], ['122', null]] }),
  MIN: plan('', [
    ['Lower level', wide(list('101 104 106 109 110 111 112 113 116 118 120 121 122 124 126 129 130 131 132 133 136 138'), { 104: 2, 138: 2, 106: 1.8, 116: 1.8, 126: 1.8, 136: 1.8, 101: 1.3, 120: .8, 122: .8, 121: .8 }), ['111', '121', '131', '101'], 26, 'A', 1],
    ['Upper level', run(201, 40), ['211', '221', '231', '201'], 22, 'A']]),
  NOP: plan('', [
    ['100 level', wide(run(101, 24), { 103: .7, 110: .7, 115: .7, 122: .7 }), ['124|', '106|', '112|', '118|'], 25, 1, 2], ['300 level', run(301, 32), ['332', '308', '316', '324'], 20, 1]],
  { floor: [['123F', '124F', '102F'], ['106F', '107F'], ['111F', '112F', '113F', '114F'], ['118F', '119F']] }),
  NYK: plan('200 level rows, rows at both ends, in the 400s and in SS1 to SS17; the bridges are left out', [
    ['100 level', run(101, 20), ['117', '112', '107', '102'], 22, 1, 2],
    ['200 level', run(201, 27), ['224', '217|', '211', '204'], 0, 1, 0, { back: [{ name: '400 level', sections: wide(run(413, 8), { 413: .7, 420: .7 }), over: ['215', '220'], after: 10, rows: 7, first: 1 }, { name: 'SS sections', sections: run(1, 17, 1, 'SS'), over: ['201', '207'], after: 16, rows: 2, first: 1 }] }]],
  { shape: { r: 12, hx: 19, hz: 13, max: 63 }, ccw: true, floor: [['12D', '11D', '10D'], [], ['6D', '5D', '4D'], []] }),
  OKC: plan('', [
    ['100 level', run(101, 20), ['105|', '110|', '115|', '120|'], 25, 'A', 1],
    ['Club level', [...list('LT201 LT202 TS203'), ...run(204, 10), '~w:5', ...run(218, 10), ...list('TS228 LT229 LT230')], ['208', '~w', '223', 'LT230|'], 8, 'A', 1], ['Loud City', run(301, 30), ['308|', '316', '323|', '301'], 17, 'A']]),
  ORL: plan('club rows', [
    ['Terrace', run(101, 18), ['114|', '101', '105|', '110'], 27, 1, 0],
    ['Club', ['CA', 'CB', 'CC', 'CD', 'CE', 'CF', '~a:1.5', '109A', '110A', '111A', '~s:1.5', ...list('A B C D E F G H I J K L M N').map(n => n + ':.44'), '~w:5'], ['G|', '~w', 'CC|', '110A'], 6, 1, 2],
    ['Promenade', wide([...run(202, 31), '~w:2'], { 207: .7, 211: .7, 223: .7, 227: .7 }), ['225', '~w', '209', '217'], 16, 1]]),
  PHI: plan('club box rows', [
    ['100 level', run(101, 24), ['113', '107', '101', '119'], 26, 1, 0], ['Club boxes', [...run(1, 4, 1, 'CB'), '~w:5', ...run(10, 7, 1, 'CB'), '~e:5', ...run(22, 3, 1, 'CB')], ['CB13', '~w', 'CB1', '~e'], 7, 1, 2],
    ['200 level', list('201 202 203 204 204A 205 205A 206 207 207A 208 209 209A 210 210A 211 212 213 214 215 216 216A 217 217A 218 219 219A 220 221 221A 222 222A 223 224'), ['213', '207|', '201', '219|'], 23, 1]], { ccw: true }),
  PHX: plan('NC119 to NC121 are counted with 119 to 121', [
    ['100 level', wide(run(101, 24), { 104: .8, 112: .8, 116: .8, 124: .8 }), ['114', '120', '102', '108'], 29, 1, 1],
    ['200 level', wide(run(201, 32), { 207: 1.4, 208: 1.4, 214: 1.4, 215: 1.4, 223: 1.4, 224: 1.4, 230: 1.4, 231: 1.4, 206: .7, 209: .7, 213: .7, 216: .7, 222: .7, 225: .7, 229: .7, 232: .7, 201: 1.4, 205: 1.4, 217: 1.4, 221: 1.4 }), ['219', '227', '203', '211'], 14, 1]],
  { floor: [['113F', '114F', '115F'], [], ['101F', '103F'], []] }),
  POR: plan('club rows', [
    ['100 level', wide(list('101 102 103 105 106 107 108 110 111 112 113 114 116 117 118 119 121 122'), { 103: 1.3, 110: 1.3, 114: 1.3, 121: 1.3 }), ['101', '106|', '112', '117|'], 24, 'A', 1], ['Club level', list('201 202 203 ~a:1.5 206 207 208 209 210 211 ~b:1.5 214 215 216 217 218 ~c:1.5 221 222 223 224 225 226 ~d:1.5 229 230'), ['201', '208|', '216', '223|'], 8, 'A', 1],
    ['300 level', run(301, 34), ['301', '309|', '318', '326|'], 18, 'A']], { shape: SOFT }),
  SAC: plan('', [
    ['100 level', run(101, 26), ['120', '126|', '107', '113|'], 27, 'A', 2], ['200 level', wide([...run(201, 22), '~w:5'], { 201: 1.4, 202: 1.4, 208: 1.4, 209: 1.4, 214: 1.4, 215: 1.4, 221: 1.4, 222: 1.4 }), ['218', '~w', '205', '211|'], 20, 'A']]),
  SAS: plan('', [
    ['Charter', ['~w:2', '3', '4', '6:1.6', '8:1.2', '10:1.6', '~e:7', '20:1.6', '22:1.2', '24:1.6', '25', '26', '~x:2'], ['22', '~x|', '8', '~e'], 14, 1, 0], ['Plaza', run(101, 28), ['122', '128|', '107', '114|'], 20, 15, 1],
    ['Balcony', [...run(200, 15), '~e:3', ...run(218, 14)], ['224', '200', '208', '~e'], 18, 1]]),
  TOR: plan('the M, 105A and 116A sections are counted with the sections in front of them', [
    ['100 level', wide(run(101, 22), { 101: 1.4, 104: 1.4, 106: .7, 117: .7, 110: .8, 121: .7 }), ['108', '113|', '119', '102|'], 30, 1, 3],
    ['300 level', wide(run(301, 24), { 307: 1.8, 311: 1.8, 319: 1.8, 323: 1.8, 306: 1.4, 312: 1.4, 318: 1.4, 324: 1.4 }), ['309', '315', '321', '303'], 19, 1]]),
  UTA: plan('upper bowl rows; the new sections above 103 to 106 are left out', [
    ['Lower bowl', run(1, 22), ['18', '1|', '7', '12|'], 30, 1, 1],
    ['Upper bowl', wide(run(103, 35), { 110: .7, 112: .7, 114: .7, 130: .7, 132: .7, 134: .7, 116: .7, 118: .7, 126: .7, 128: .7, 120: .7, 122: .7, 124: .7 }), ['132', '104|', '112', '122'], 0, 1, 0, { short: { 6: ['103', '106'] } }]]),
  WAS: plan('the L sections are counted with the sections in front of them', [
    ['100 level', run(100, 22), ['100', '116|', '111', '105|'], 23, 'A', 1], ['200 level', [...run(200, 6), '~e:7', ...run(212, 11), '~w:3', ...run(225, 5)], ['200', '~w', '217', '~e'], 12, 'A', 1],
    ['400 level', run(400, 34), ['400', '425', '417', '408|'], 17, 'A']], { ccw: true }),
};

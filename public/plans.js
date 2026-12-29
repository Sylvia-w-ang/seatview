// Each arena's levels, from published seating guides (October 2019 to 2026): section numbers, rows, how rows are labelled,
// and which sections face centre court. Those guides disagree in places, and `est` lists what had to be estimated.
// A level is [name, sections, [centre section on one side, and on the other], rows, first row's label, floors of suites above it].
// Sections run clockwise seen from above. null in a list is a stretch without seats. rows 0 = as many as the arena's capacity needs.
const run = (first, n, step = 1, pre = '') => Array.from({ length: n }, (_, i) => pre + (first + i * step));
const none = n => Array(n).fill(null);
const plan = (est, levels, shape = {}) => ({ est, levels, shape });
const ROUND = { r: 10 }, SOFT = { r: 8 };

export const PLANS = {
  ATL: plan('suites', [['Lower level', run(101, 22), [108, 119], 26, 'A', 2], ['Upper level', run(201, 27), [208.5, 222], 24, 'A']]),
  BKN: plan('100 level centre', [['Lower level', run(1, 31), [8, 24], 25, 1, 1], ['100 level', run(101, 30), [108.5, 123.5], 7, 1, 1], ['200 level', run(201, 31), [208, 223.5], 20, 1]], SOFT),
  BOS: plan('suites', [['Loge', run(1, 22), [1, 12], 26, 1, 3], ['Balcony', run(301, 30), [301, 316], 15, 1]]),
  CHA: plan('200 level rows', [['Lower level', run(101, 17), [105, 114], 22, 'A', 2], ['Upper level', run(201, 34), [208.5, 225.5], 0, 'A']]),
  CHI: plan('200 level numbering', [['100 level', run(101, 22), [100.5, 111.5], 22, 1, 2], ['200 level', run(201, 34), [200.5, 217.5], 8, 1, 1], ['300 level', run(301, 34), [300.5, 317.5], 17, 1]]),
  CLE: plan('200 level section count', [['100 level', run(101, 26), [107.5, 120.5], 30, 1, 2], ['Loudville', run(201, 31), [209.5, 223.5], 17, 1]]),
  DAL: plan('Platinum centre', [['Lower level', run(101, 24), [106.5, 118.5], 26, 'A', 1], ['Platinum', run(201, 26), [206.5, 219.5], 8, 'A', 2], ['Terrace', run(301, 27), [309.5, 323], 20, 'A']]),
  DEN: plan('club centre', [['Lower level', run(102, 25, 2), [126, 151], 22, 1, 1], ['Club level', run(202, 30, 2), [202, 232], 7, 1, 1], ['Upper level', run(302, 40, 2), [302, 342], 17, 1]], SOFT),
  DET: plan('mezzanine centre and rows', [['Lower level', run(101, 28), [109, 122], 26, 1, 1], ['Mezzanine', run(1, 34, 1, 'M'), [9.5, 26.5], 4, 1, 1], ['Upper level', run(201, 32), [210.5, 226.5], 12, 1]]),
  GSW: plan('which sections face centre court', [['Lower level', run(101, 28), [106, 120], 27, 1, 2], ['Upper level', run(201, 25), [206.5, 219], 21, 1]], ROUND),
  HOU: plan('suites', [['100 level', run(101, 26), [107, 120], 28, 1, 2], ['400 level', run(401, 34), [409.5, 426.5], 16, 1]], SOFT),
  IND: plan('200 level rows', [['Lower level', run(1, 20), [5, 16], 28, 1, 0], ['Mezzanine', [...run(101, 6), ...none(7), ...run(114, 7), ...none(7)], [103.5, 117], 12, 1, 1], ['Balcony', run(201, 32), [208.5, 224.5], 0, 1]]),
  LAC: plan('suites; the Wall is not modelled as one steep block', [['Main and club level', run(1, 32), [9, 25], 26, 1, 2], ['Terrace', run(1, 32, 1, 'T'), [9, 25], 14, 1]], SOFT),
  LAL: plan('Premier rows', [['100 level', run(101, 19), [101, 110.5], 22, 1, 0], ['Premier', [...run(1, 9, 1, 'PR'), ...none(5), ...run(10, 9, 1, 'PR'), ...none(5)], ['PR5', 'PR14'], 13, 1, 3], ['300 level', run(301, 34), [301, 318], 15, 1]]),
  MEM: plan('where the Pinnacle sections sit', [['Plaza', run(101, 18), [105, 114], 24, 'A', 0], ['Pinnacle', [...run(1, 7, 1, 'P'), ...none(7), ...run(8, 7, 1, 'P'), ...none(7)], ['P4', 'P11'], 11, 'A', 1], ['Terrace', run(201, 32), [208, 224], 18, 'A']]),
  MIA: plan('the 400 level is left out', [['100 level', run(101, 24), [106.5, 118.5], 34, 1, 2], ['300 level', run(301, 32), [308.5, 324.5], 18, 1]], SOFT),
  MIL: plan('suites', [['Lower level', run(101, 22), [106, 117], 30, 1, 2], ['Gallery', run(201, 28), [208, 222], 13, 1]]),
  MIN: plan('suites', [['Lower level', run(101, 40), [111, 131], 26, 'A', 1], ['Upper level', run(201, 40), [211, 231], 22, 'A']]),
  NOP: plan('suites', [['100 level', run(101, 24), [112.5, 124.5], 25, 1, 2], ['300 level', run(301, 32), [316.5, 332.5], 20, 1]]),
  NYK: plan('200 level rows; the Chase Bridges and West Balcony are left out', [['100 level', run(101, 20), [107, 117], 22, 1, 2], ['200 level', run(201, 27), [211, 224], 0, 1]], ROUND),
  OKC: plan('300 level centre', [['100 level', run(101, 20), [105.5, 115.5], 25, 'A', 1], ['Club level', run(201, 30), [208, 223], 8, 'A', 1], ['Loud City', run(301, 30), [308, 323], 17, 'A']]),
  ORL: plan('suites', [['Terrace', run(101, 18), [105.5, 114.5], 27, 1, 2], ['Promenade', run(201, 32), [209, 225], 16, 1]]),
  PHI: plan('club centre', [['100 level', run(101, 24), [101, 113], 26, 1, 1], ['Club level', run(1, 22, 1, 'CB'), [1, 12], 7, 1, 2], ['200 level', run(201, 24), [201, 213], 23, 1]]),
  PHX: plan('suites', [['100 level', run(101, 24), [102, 114], 29, 1, 1], ['200 level', run(201, 32), [203, 219], 14, 1]]),
  POR: plan('club rows', [['100 level', run(101, 22), [101, 112], 24, 'A', 1], ['Club level', run(201, 30), [201, 216], 8, 'A', 1], ['300 level', run(301, 34), [301, 318], 18, 'A']], SOFT),
  SAC: plan('suites', [['100 level', run(101, 26), [107, 120], 27, 'A', 2], ['200 level', run(201, 24), [205, 217], 20, 'A']]),
  SAS: plan('balcony centre and section count', [['Charter', run(1, 28), [8, 22], 14, 1, 0], ['Plaza', run(101, 28), [108, 122], 20, 15, 1], ['Balcony', run(201, 30), [208.5, 223.5], 18, 1]]),
  TOR: plan('suites', [['100 level', run(101, 22), [108, 119], 30, 1, 3], ['300 level', run(301, 24), [309, 321], 19, 1]]),
  UTA: plan('upper bowl rows', [['Lower bowl', run(1, 22), [7, 18], 30, 1, 1], ['Upper bowl', run(101, 40), [112, 132], 0, 1]]),
  WAS: plan('suites', [['100 level', run(100, 22), [100, 111], 23, 'A', 1], ['200 level', run(200, 30), [200, 215], 12, 'A', 1], ['400 level', run(400, 34), [400, 417], 17, 'A']]),
};

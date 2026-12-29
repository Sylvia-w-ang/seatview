// How each arena looks: an artist's impression of its real materials, roof and best-known features. Shapes and sizes are in buildings.js and plans.js.
// walls: [material, colour, up to this share of the height], from the ground up. roof: [shape, colour, rise in metres].
// hall: how square the main hall is (2 is an ellipse, more is squarer; 1 after it makes it round); without it, it follows the footprint. swoop: how far its bands wave, in metres.
// board: the hanging scoreboard, [shape, width, height] in metres. wood: the court's timber. sign: colour of the lettering. more: special parts.
const A = (walls, roof, o = {}) => ({ walls, roof, board: ['box', 10, 6.4], wood: '#d9a566', sign: '#ffffff', titles: [], more: [], ...o });
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const LOOKS = {
  ATL: A([['glass', '#7f9fb0', .55], ['metal', '#c9ccd0', 1]], ['wave', '#dfe2e4', 6], { board: ['ring', 15.6, 8.5], titles: [1958], more: ['letters:ATLANTA'] }),
  BKN: A([['glass', '#5c6b73', .26], ['rust', '#7f5c44', 1]], ['dome', '#6f7d58', 6], { hall: [2.6], swoop: 3.4, wood: '#b9a58c', more: ['canopy'] }),
  BOS: A([['windows', '#c9b58d', .7], ['precast', '#b8a47c', 1]], ['flat', '#8d8f92', 0], { wood: '#cf9a56', floor: 'parquet', titles: [1957, ...span(1959, 1966), 1968, 1969, 1974, 1976, 1981, 1984, 1986, 2008, 2024] }),
  CHA: A([['brick', '#97695a', .45], ['glass', '#7da3b5', .75], ['metal', '#b9bec4', 1]], ['dome', '#cfd3d6', 8], { hall: [2.6] }),
  CHI: A([['arches', '#d8cdb8', .55], ['precast', '#d8cdb8', 1]], ['dome', '#e6e6e4', 5], { hall: [5], titles: [1991, 1992, 1993, 1996, 1997, 1998] }),
  CLE: A([['glass', '#9cc4d2', .82], ['precast', '#d9d4c8', 1]], ['dome', '#dddcd8', 7], { swoop: 1.4, titles: [2016] }),
  DAL: A([['arches', '#a06c58', .66], ['brick', '#a06c58', 1]], ['barrel', '#8f9ea3', 14], { titles: [2011] }),
  DEN: A([['brick', '#b08a68', .3], ['glass', '#86a9b5', .72], ['metal', '#c3c7c9', 1]], ['barrel', '#dcdfe0', 9], { hall: [2.5], titles: [2023] }),
  DET: A([['brick', '#7d5648', .4], ['glass', '#a5c6d6', .62], ['metal', '#33383e', 1]], ['dome', '#e9edf0', 9], { hall: [3], swoop: 1.2, titles: [1989, 1990, 2004] }),
  GSW: A([['glass', '#46545d', .24], ['louvre', '#eef0f1', 1]], ['dome', '#f1f2f3', 6], { hall: [2.2], swoop: 2.6, board: ['box', 13, 8], titles: [1947, 1956, 1975, 2015, 2017, 2018, 2022], sign: '#ffc72c', more: ['screen'] }),
  HOU: A([['glass', '#7d9db0', .5], ['precast', '#d6cdbd', 1]], ['barrel', '#b9c3c9', 8], { hall: [2.6], titles: [1994, 1995], sign: '#ce1141' }),
  IND: A([['brick', '#99654f', .28], ['arches', '#99654f', .85], ['brick', '#8a5945', 1]], ['barrel', '#7c8b86', 16], { wood: '#d6a05c' }),
  LAC: A([['glass', '#4a5a66', .2], ['diamond', '#f2f4f5', 1]], ['diamond', '#f2f4f5', 14], { hall: [2.6], board: ['halo', 62, 9.6], wood: '#e0b57c', sign: '#12173f' }),
  LAL: A([['glass', '#7aa6c4', .7], ['metal', '#c9cdd2', 1]], ['slope', '#c4c9cd', 10], { hall: [3], board: ['box', 12.6, 9.6], wood: '#e0ad66', titles: [1949, 1950, 1952, 1953, 1954, 1972, 1980, 1982, 1985, 1987, 1988, 2000, 2001, 2002, 2009, 2010, 2020], more: ['screen'] }),
  MEM: A([['brick', '#996a57', .5], ['glass', '#8fb3bf', .8], ['metal', '#aeb6ba', 1]], ['barrel', '#b8c0c2', 8], { hall: [2.4] }),
  MIA: A([['glass', '#8cc0cf', .35], ['fins', '#f7f7f5', 1]], ['dome', '#f4f4f2', 5], { hall: [2.4], swoop: 1.6, titles: [2006, 2012, 2013], sign: '#98002e' }),
  MIL: A([['glass', '#8fb1bd', .55], ['metal', '#71665b', 1]], ['swoosh', '#7d7166', 15], { board: ['box', 8.8, 7.6], wood: '#dfb37c', titles: [1971, 2021] }),
  MIN: A([['glass', '#8aa6b4', .4], ['louvre', '#cfd6da', 1]], ['flat', '#d9dcdd', 0], { hall: [6], board: ['box', 10.4, 6.4], sign: '#0c2340', more: ['screen'] }),
  NOP: A([['precast', '#7f95a5', .4], ['metal', '#9fb6c4', 1]], ['pyramid', '#c7d0d6', 10], { hall: [2.6] }),
  NYK: A([['glass', '#59666d', .14], ['pilaster', '#cbb99c', 1]], ['cable', '#d6d3cd', 3], { hall: [2, 1], titles: [1970, 1973, 2026], more: ['screen', 'cables'] }),
  OKC: A([['glass', '#86aabd', .75], ['metal', '#9aa6ad', 1]], ['dome', '#c9d0d4', 8], { hall: [4], titles: [2025] }),
  ORL: A([['glass', '#8bb5c6', .62], ['metal', '#d7dbde', 1]], ['wave', '#e2e5e7', 5], { floor: 'parquet', more: ['tower'] }),
  PHI: A([['brick', '#a0705f', .45], ['precast', '#d2c3ad', 1]], ['dome', '#d7d7d5', 8], { hall: [2.6], titles: [1955, 1967, 1983] }),
  PHX: A([['glass', '#7fa0ae', .45], ['precast', '#dcd3c2', 1]], ['slope', '#d0d3d4', 8], { hall: [2.8], sign: '#e56020' }),
  POR: A([['glass', '#8cabb8', .45], ['metal', '#e1e4e5', 1]], ['dome', '#e9ebec', 13], { hall: [3], titles: [1977], sign: '#c8102e' }),
  SAC: A([['glass', '#6d8794', .35], ['leaf', '#e6e9ea', 1]], ['wave', '#dfe2e3', 5], { board: ['box', 13, 7.4], titles: [1951], sign: '#5a2d81' }),
  SAS: A([['windows', '#cbb088', .55], ['metal', '#b0a08a', 1]], ['dome', '#c3b9a6', 10], { hall: [3.4], titles: [1999, 2003, 2005, 2007, 2014] }),
  TOR: A([['windows', '#cfc3a8', .6], ['glass', '#7d97a6', 1]], ['barrel', '#9fb0a8', 9], { titles: [2019] }),
  UTA: A([['glass', '#5e93a8', .92], ['metal', '#8aa0a8', 1]], ['pyramid', '#b5bfc3', 5]),
  WAS: A([['brick', '#b99b7c', .45], ['glass', '#8fa9b5', .7], ['precast', '#d8cfc0', 1]], ['barrel', '#b8bfc2', 9], { titles: [1978] }),
};

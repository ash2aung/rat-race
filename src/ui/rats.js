// Draws the rats. The body is the original game's, nine frames of it, with the clothes taken off and
// kept apart: each is a small grid of letters, coloured in when somebody chooses it.
import { PARTS, SIZES } from '../game/look.js';

export const CELL = 32;
export const FRAMES = 9; // walking towards us, away from us, to the left: three of each

// ---- colours

// Ears and tail, lit skin, skin, hair, dark hair, inside of the ears.
const FURS = [
  ['Tan', '#f4cca5', '#f8c090', '#d89070', '#784040', '#682828', '#d89070'],
  ['Brown', '#c99a6b', '#c89262', '#a06c44', '#5c3a2a', '#4a2a20', '#dd8f84'],
  ['Grey', '#c4c8d0', '#bcc1cb', '#9298a8', '#555a6c', '#434656', '#e09a98'],
  ['White', '#fbf6ec', '#fffaf2', '#e4d8cc', '#aa9c9e', '#8c7e86', '#f0a4a4'],
  ['Charcoal', '#86818f', '#827d8b', '#676270', '#38343f', '#2a2630', '#c97f89'],
  ['Ginger', '#f6b266', '#f6ab5a', '#dc8038', '#8e4420', '#742f18', '#f3b39c'],
  ['Lilac', '#d8c2f0', '#d2baee', '#a98ad2', '#5f4688', '#4c3670', '#f0a4c0'],
  ['Mint', '#bfe6c8', '#b8e0c2', '#84bb98', '#3f6e58', '#305848', '#f0aca4'],
];
// Light, middle, dark.
const CLOTH = [
  ['Red', '#f0705c', '#d23c3c', '#8c2434'],
  ['Orange', '#ffb056', '#ee7e2c', '#a84a1c'],
  ['Yellow', '#f5e69a', '#e5be3e', '#8a6a2c'],
  ['Green', '#bde58e', '#63a94c', '#3c6a34'],
  ['Teal', '#7fdccb', '#2c9c96', '#1e525e'],
  ['Blue', '#8ec5e5', '#4488cc', '#2f4f80'],
  ['Navy', '#5c78b0', '#36508a', '#22305a'],
  ['Purple', '#c9a4f2', '#8a5cc8', '#54347a'],
  ['Pink', '#ffbcd4', '#f07ca8', '#a84474'],
  ['White', '#ffffff', '#e8e8f0', '#a4a4bc'],
  ['Grey', '#b4b8c0', '#868c98', '#545a68'],
  ['Black', '#565060', '#36323e', '#221e28'],
];
const PALE = new Set([2, 8, 9]); // what's printed on these is dark, not white
const PACK = ['#f8d858', '#b89838'];

export const COLOUR_CHOICES = CLOTH.map(([name, , middle]) => ({ name, colour: middle }));
export const FUR_CHOICES = FURS.map(([name, colour]) => ({ name, colour }));
export const PATTERNS = ['Plain', 'Hoops', 'Stripes', 'Checks', 'Two-tone', 'Badge', 'Dungarees'];

// ---- the body

// # outline; a e ears; j b skin; k h hair and shade; S U shirt, lit and shaded; Q P pants; r p pack.
// Each frame starts at the row given, and says where the top of the head is.
const BODY = [
  { top: 6, head: [16, 9], rows: `
.........######....######
........##aaaa##..##aaaa##
........#a####a#..#a####a#
........#a#ee#a#..#a#ee#a#
........#a#ee#a####a#ee#a#
.##.....#a##e#kkkkkk##e#a#
.#a#....#aa##kkkkkkkk###a#
..###...##aaakkkkkkkkaaa##
...#a#...###hkkkkkkkkh###
....#a#.....#kkhkkhkk#
....#a#....#hbkbkkbkbh#
.....#a#..h#bbj#jj#jbb#
.....#a#.hbhhbbhjjhbbh
.....#a#.hbh##hbbbbh##
.....#a#..#SSSSSSSSSSS#
.....#a##..#USSSSSSkjjk
......##a##.#SSSSSSkbbk
........#aa##QQQQQQ#kk
........#####QQPPP#
.............#QP##
..............##` },
  { top: 5, head: [14, 8], rows: `
.......######....######
......##aaaa##..##aaaa##
......#a####a#..#a####a#
......#a#ee#a#..#a#ee#a#
......#a#ee#a####a#ee#a#
......#a##e#kkkkkk##e#a#
......#aa##kkkkkkkk###a#
......##aaakkkkkkkkaaa##
.......###hkkkkkkkkh###
..........#kkhkkhkk#
.........#hbkbkkbkbh#
.........#bbj#jj#jbb#
..........hbbhjjhbbh
.........###hbbbbh###
........#SSSSSSSSSSSS#
........kbbUSSSSSSUbbk
.........k#SSSSSSSS#k
..........#QQQQQQQQ#
..........#QQP##PQQ#
..........#PP#..#PP#
...........##....##` },
  { top: 6, head: [12, 9], rows: `
.....######....######
....##aaaa##..##aaaa##
....#a####a#..#a####a#
....#a#ee#a#..#a#ee#a#
....#a#ee#a####a#ee#a#
....#a##e#kkkkkk##e#a#.....##
....#aa##kkkkkkkk###a#....#a#
....##aaakkkkkkkkaaa##...###
.....###hkkkkkkkkh###...#a#
........#kkhkkhkk#.....#a#
.......#hbkbkkbkbh#....#a#
.......#bbj#jj#jbb#k..#a#
........hbbhjjhbbhkbk.#a#
........##hbbbbh##kbk.#a#
.......#SSSSSSSSSSS#..#a#
.......kjjkSSSSSSU#..##a#
.......kbbkSSSSSS#.##a##
........kk#QQQQQQ##aa#
...........#PPPQQ#####
............##PQ#
..............##` },
  { top: 7, head: [14, 10], rows: `
.......######....######
......##aaaa##..##aaaa##
......#aaaaaa#..#aaaaaa#
......#aaaaaa#..#aaaaaa#
......#aaaaaa####aaaaaa#
......#aaaaakkkkkkaaaaa#
......##aaakkkkkkkkaaa##.#
.......####kkkkkkkk####.#a
..........kkkkkkkkkh...###
........#kkhkkkkkkhk..#a#
........kb#khhhhhhk#.#a#
........k##kkhkkhkk#.#a#
........kbk##kkkk##k#a#
........#SSSp####pS##a#
.........#SSpSSSSpSS#a#
..........#SprrrrpSk#a#
..........#SprrrrU#a##
..........#QppppPaa##
..........#QQpkkp###
...........#PP###
............##` },
  { top: 7, head: [14, 10], rows: `
.......######....######
......##aaaa##..##aaaa##
......#aaaaaa#..#aaaaaa#
......#aaaaaa#..#aaaaaa#
......#aaaaaa####aaaaaa#
......#aaaaakkkkkkaaaaa#
......##aaakkkkkkkkaaa##
.......####kkkkkkkk####
.........#kkkkkkkkkk#
........#kkhkkkkkkhkk#
........#b#khhhhhhk#b#
.........##kkhkkhkk##
..........###kkkk###
.........#SSp####pSS#
........#SSSpSSSSpSSS#
........kbUSprrrrpSUbk
.........k#SprrrrpS#k
..........#QppppppQ#
..........#QQpkkpQQ#
..........#PP####PP#
...........##....##` },
  { top: 8, head: [15, 11], rows: `
........######....######
.......##aaaa##..##aaaa##
.......#aaaaaa#..#aaaaaa#
.......#aaaaaa#..#aaaaaa#
..##...#aaaaaa####aaaaaa#
..#a#..#aaaaakkkkkkaaaaa#
...###.##aaakkkkkkkkaaa##
....#a#.####kkkkkkkk####
.....#a#...hkkkkkkkkk
.....#a#...khkkkkkkhkk#
......#a...#khhhhhhk#b#
......#a#..#kkhkkhkk##k
......#a#..k##kkkk##kbk
......#a#..#Sp####pSSS#
......#a###USpSSSSpSS#
.......##a##SprrrrpSk
.........#aa#prrrrpS#
.........####QppppQQ#
............##pkkpQQ#
..............###PP#
.................##` },
  { top: 7, head: [9, 11], rows: `
............######
...........##a######
...........#a##aaaa##
...........###a####a#
.........#####a#ee#a#
........#kkkk#a#ee#a#.....##
.......#kkkkk#a#e##a#....#a#
......#kkkkkk#a###aa#...###
......#kkkkkk##aaaa##..#a#
......#bkkhkkk######..#a#
.......kbbhhhhhkkk#...#a#
.......kbb#bbhjbk#...#a#
........kjkjbbjb#....#a#
.........kbbbbkkp#...#a#
.........#SSUSSprr#..#a#
.........#SUSSUprr#..#a#
.........#SUbbUpr#...##
........#PQQ#QQP##aa#a#
........##PP##PP#a##a#
..........##..##` },
  { top: 8, head: [9, 12], rows: `
...........######
..........##a######
..........#a##aaaa##
..........###a####a#
........#####a#ee#a#
.......#kkkk#a#ee#a#.....##
......#kkkkk#a#ee#a#....#a#
.....#kkkkkk#a#e##a#...###
.....#kkkkkk#a###aa#..#a#
.....#bkkhkk##aaaa##.#a#
......kbbhhhh######..#a#
......kbb#bbhjbk#...#a#
.......kjkjbbjb#....#a#
........kbbbbkkp#...#a#
........#SSUSSprr#..#a#
........#SUSSUpr#..##
.........#UbbUp#aa#a#
.........#QQQP##a##a#
.........#PQP#
..........###` },
  { top: 7, head: [8, 11], rows: `
...........######
..........##a######
..........#a##aaaa##
..........###a####a#
........#####a#ee#a#
.......#kkkk#a#ee#a#.....##
......#kkkkk#a#e##a#....#a#
.....#kkkkkk#a###aa#...###
.....#kkkkkk##aaaa##..#a#
.....#bkkhkkk######..#a#
......kbbhhhhhkkk#...#a#
......kbb#bbkjbk#...#a#
.......kjkjbbjb#....#a#
........kbbbbkkp#...#a#
........#SUSSSprr#..#a#
.......#SSUSSSprr#..#a#
.......#bbUSSSpr#..##
........##QQQQQP#aa#a#
.........##P##PPa##a#
..........#..###` },
];
const lines = (text) => text.replace(/^\n/, '').split('\n');
for (const frame of BODY) frame.rows = lines(frame.rows);

// ---- hats

// L M D the hat's colour, lit to dark; W I white; A trim. `at` is the grid's corner from the top of the
// head. An outline is added where a hat has none, except along its lower edge, on the face.
const hat = (name, front, back, side) => ({ name, views: [front, back ?? front, side].map(([x, y, rows]) => ({ x, y, rows: lines(rows) })) });
const HATS = [
  null,
  hat('Cap',
    [-5, 0, `
.....DD
.....WW
...DWWWWD
..IWLLLLWI
..IWLIILWI
..IWLLLLWI
.#DIIIIIID#
...DDDDDD`],
    [-5, 0, `
.....DD
.....WW
...DWWWWD
..DWWIIWWD
..IWWIIWWI
..DIIIIIID
...DD##DD`],
    [-4, 0, `
...#DDDD#
..#DWWWM#
.#DLWWML#
#DLLWWML#
#DDLWWWM##
.#DDDDDDD#
....D`]),
  hat('Beanie',
    [-5, -2, `
.....WW
....WWWI
.....WI
....LMMM
...LMMMMD
..LMMMMMMD
..LMMMMMMD
..MMMMMMMD
.LLDLLDLLDL
.MMDMMDMMDM`],
    null,
    [-4, -2, `
......WW
.....WWWI
......WI
....LMMMD
...LMMMMMD
..LMMMMMMD
..MMMMMMMD
.LLDLLDLLDL
.MMDMMDMMDM`]),
  hat('Top hat',
    [-5, -5, `
..LMMMMMMD
..LMMMMMMD
..LMMMMMMD
..LMMMMMMD
..LMMMMMMD
..LMMMMMMD
..AAAAAAAA
..AAAAAAAA
LMMMMMMMMMMD
.DDDDDDDDDD`],
    null,
    [-4, -5, `
..LMMMMMMD
..LMMMMMMD
..LMMMMMMD
..LMMMMMMD
..LMMMMMMD
..LMMMMMMD
..AAAAAAAA
..AAAAAAAA
LMMMMMMMMMMD
.DDDDDDDDDD`]),
  hat('Crown',
    [-5, -2, `
.L...LL...L
.LL.LLMM.MM
.LLLLMMMMMD
.LMMMMMMMMD
.LMAMMAMMAD
.LMMMMMMMMD
.DDDDDDDDDD`],
    [-5, -2, `
.L...LL...L
.LL.LLMM.MM
.LLLLMMMMMD
.LMMMMMMMMD
.LMMMMMMMMD
.LMMMMMMMMD
.DDDDDDDDDD`],
    [-4, -1, `
.L..LL..L
.LLLLMMMMD
.LMMMMMMMD
.LMAMMAMMD
.LMMMMMMMD
.DDDDDDDDD`]),
  hat('Party hat',
    [-5, -7, `
.....WW
....WWWI
.....WI
.....LD
....LMMD
....AAAA
....LMMD
...LMMMMD
...AAAAAA
...LMMMMD
..LMMMMMMD
..AAAAAAAA`],
    null,
    [-4, -7, `
......WW
.....WWWI
......WI
......LD
.....LMMD
.....AAAA
.....LMMD
....LMMMMD
....AAAAAA
....LMMMMD
...LMMMMMMD
...AAAAAAAA`]),
  hat('Cowboy hat',
    [-6, -2, `
....LM..MD
....LMMMMD
...LMMMMMMD
...LMMMMMMD
...LMMMMMMD
L..AAAAAAAA..M
LMMMMMMMMMMMMD
.DDDDDDDDDDDD`],
    null,
    [-5, -2, `
....LMM.MMD
....LMMMMMD
...LMMMMMMMD
...LMMMMMMMD
...LMMMMMMMD
L..AAAAAAAAA
LMMMMMMMMMMMMD
.DDDDDDDDDDDD`]),
  hat('Chef hat',
    [-5, -5, `
...LLL.LLL
.LLLLLMLLLM
LLLLLMLLLLMM
LLLMLLLMLLLM
.LMMLLMMLLM
..LMLLMLLD
..LMLLMLLD
..LMLLMLLD
..DDDDDDDD`],
    null,
    [-5, -5, `
....LLL.LLL
..LLLLLMLLLM
.LLLLLMLLLLMM
.LLLMLLLMLLLM
..LMMLLMMLLM
...LMLLMLLD
...LMLLMLLD
...LMLLMLLD
...DDDDDDDD`]),
  hat('Bandana',
    [-5, 1, `
....LMMM
...LMMAMM
..LMAMMMMD
..MMMMAMMM
..AMMMMMAD
.LMMAMMMMMD
.DDDDDDDDDD`],
    [-5, 1, `
....LMMM
...LMMAMM
..LMAMMMMD
..MMMMAMMM
..AMMDDMAD
.LMMDLMDMMD
.DDDMDDMDDD
...LM..MD
...D....D`],
    [-4, 0, `
....LMMD
...LMAMMD
..LMMMMAMD
.LMAMMMMMD
.LMMMMAMMD
.LMMAMMMMD
.DDDDDDDDD`]),
];
export const HAT_NAMES = HATS.map((one) => one?.name ?? 'No hat');

// Walking left, the near ear is in front of the hat. How far it is from the top of the head, by row.
const NEAR_EAR = (x, y) => (y === -3 || y === 5 ? x >= 5 && x <= 10 : y > -3 && y < 5 && x >= 4 && x <= 11);

// ---- shirts

// Whether the pattern's second colour goes here, on a shirt so many squares from its middle and top.
const PRINT = [
  () => false,
  (x, y) => y === 1,
  (x) => ((x % 2) + 2) % 2 === 0,
  (x, y) => (Math.floor(x / 2) + y) % 2 === 0,
  (x) => x >= 0,
  (x, y) => (x === 0 || x === -1) && y < 2,
  (x, y) => (y > 0 ? x >= -3 && x <= 2 : x === -3 || x === 2),
];
const DUNGAREES = 6;

// ---- putting one together

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function colours([fur, , hatColour, pattern, shirt, pants]) {
  const [, a, j, b, k, h, e] = FURS[fur];
  const [, L, M, D] = CLOTH[hatColour];
  const [, , S, U] = CLOTH[shirt];
  const [, lit, Q, P] = CLOTH[pants];
  const trim = (of) => (PALE.has(of) ? CLOTH[of][3] : '#f8f4e8');
  const print = pattern === DUNGAREES ? [Q === S ? lit : Q, P] : [trim(shirt), PALE.has(shirt) ? '#6a5a5a' : '#b8b0b4'];
  const [r, p] = PACK;
  const all = { '#': '#000000', a, j, b, k, h, e, L, M, D, A: trim(hatColour), W: '#ffffff', I: '#e0e0ee', S, U, X: print[0], Y: print[1], Q, P, r, p };
  return Object.fromEntries(Object.entries(all).map(([letter, hex]) => [letter, rgb(hex)]));
}

// One frame, as letters.
function letters(look, frame) {
  const grid = new Array(CELL * CELL).fill('.');
  const { top, head, rows } = BODY[frame];
  const put = (x, y, letter) => {
    if (x >= 0 && x < CELL && y >= 0 && y < CELL) grid[y * CELL + x] = letter;
  };
  rows.forEach((row, y) => [...row].forEach((letter, x) => letter !== '.' && put(x + 1, y + top, letter)));

  const printed = PRINT[look[3]];
  const shirt = grid.flatMap((letter, i) => (letter === 'S' || letter === 'U' ? [[i % CELL, Math.floor(i / CELL)]] : []));
  const first = Math.min(...shirt.map(([, y]) => y));
  const middle = head[0] + 2 + (frame > 5 ? 2 : 0);
  for (const [x, y] of shirt) if (printed(x - middle, y - first)) put(x, y, grid[y * CELL + x] === 'S' ? 'X' : 'Y');

  const worn = HATS[look[1]];
  if (!worn) return grid;
  const body = [...grid];
  const view = worn.views[Math.floor(frame / 3)];
  const [x0, y0] = [head[0] + 1 + view.x, head[1] + view.y];
  const on = (x, y) => (view.rows[y]?.[x] ?? '.') !== '.';
  view.rows.forEach((row, y) => {
    for (let x = -1; x <= row.length; x++) {
      if (on(x, y)) put(x0 + x, y0 + y, row[x]);
      if (on(x, y) && !on(x, y - 1)) put(x0 + x, y0 + y - 1, '#');
      if (!on(x, y) && (on(x - 1, y) || on(x + 1, y))) put(x0 + x, y0 + y, '#');
    }
  });
  if (frame > 5) {
    body.forEach((letter, i) => {
      if (letter !== '.' && NEAR_EAR((i % CELL) - head[0] - 1, Math.floor(i / CELL) - head[1])) grid[i] = letter;
    });
  }
  return grid;
}

// The pixels of one frame, 32 by 32, four bytes each.
export function pixels(look, frame) {
  const paint = colours(look);
  const out = new Uint8ClampedArray(CELL * CELL * 4);
  letters(look, frame).forEach((letter, i) => letter !== '.' && out.set([...paint[letter], 255], i * 4));
  return out;
}

if (import.meta.env?.DEV) {
  const drawn = [FURS, HATS, CLOTH, PRINT, CLOTH, CLOTH];
  drawn.forEach((list, i) => console.assert(list.length === SIZES[i], `${PARTS[i]} doesn't match look.js`));
}

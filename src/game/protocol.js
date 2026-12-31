// The original game's binary protocol, carried over. Every packet opens with its 3-bit token and a
// 2-bit rat number, and squares are 5 bits a coordinate, so a move is still two bytes:
//
//   0 1 0 p p r r r   r r c c c c c n
//
// The cat's packets are new, and the same shape: where it is, with what it's doing in place of the
// rat's number. When it catches a rat: where the rat was sent, then where its cheese fell.
//
// The original left the last bit of a move unused. Here `n` is the race's number, odd or even, so
// a move still on its way when a new race starts can't count in it.
//
// A start also says which of the settings to draw the maze in, 4 bits beside the race's number.
//
// The maze takes one bit a square, 56 bytes for 21x21 (the original spent 4 bits, 200 for 20x20).
import { MODES } from './cat.js';
import { SIDE } from './maze.js';

const TOKEN = { CAUGHT: 0b001, CAT: 0b110, MOVE: 0b010, CHEESE: 0b011, WIN: 0b100, START: 0b101 };
const NOWHERE = 255; // it had no cheese to drop
const MAZE_BYTES = Math.ceil((SIDE * SIDE) / 8);

const place = (token, id, row, col, race) => [
  (token << 5) | (id << 3) | (row >> 2),
  ((row & 0b11) << 6) | (col << 1) | (race & 1),
];

export const encodeMove = (id, row, col, race) => Uint8Array.from(place(TOKEN.MOVE, id, row, col, race));
export const encodeWin = (id, row, col, race) => Uint8Array.from(place(TOKEN.WIN, id, row, col, race));
export const encodeCaught = (id, row, col, drop, race) =>
  Uint8Array.from([...place(TOKEN.CAUGHT, id, row, col, race), drop?.row ?? NOWHERE, drop?.col ?? NOWHERE]);
export const encodeCat = (cat, race) => Uint8Array.from(place(TOKEN.CAT, MODES.indexOf(cat.mode), cat.row, cat.col, race));
export const encodeCheese = (id, row, col, next, race) =>
  Uint8Array.from([...place(TOKEN.CHEESE, id, row, col, race), next.row, next.col]);

export function encodeStart(floor, cheese, race, setting = 0) {
  const out = new Uint8Array(3 + MAZE_BYTES);
  out.set([(TOKEN.START << 5) | (setting << 1) | (race & 1), cheese.row, cheese.col]);
  floor.forEach((open, i) => {
    if (open) out[3 + (i >> 3)] |= 0x80 >> (i & 7);
  });
  return out;
}

// Null for anything that isn't a well-formed packet: these arrive from other people's browsers.
export function decode(bytes) {
  const token = bytes[0] >> 5;
  if (token === TOKEN.START) {
    if (bytes.length !== 3 + MAZE_BYTES) return null;
    const floor = new Uint8Array(SIDE * SIDE);
    for (let i = 0; i < floor.length; i++) floor[i] = (bytes[3 + (i >> 3)] >> (7 - (i & 7))) & 1;
    const cheese = { row: bytes[1], col: bytes[2] };
    if (cheese.row >= SIDE || cheese.col >= SIDE) return null;
    return { type: 'start', race: bytes[0] & 1, setting: (bytes[0] >> 1) & 0b1111, cheese, floor };
  }
  const type = { [TOKEN.MOVE]: 'move', [TOKEN.CHEESE]: 'cheese', [TOKEN.WIN]: 'win', [TOKEN.CAUGHT]: 'caught', [TOKEN.CAT]: 'cat' }[token];
  if (!type || bytes.length !== (type === 'cheese' || type === 'caught' ? 4 : 2)) return null;
  const packet = {
    type,
    id: (bytes[0] >> 3) & 0b11,
    row: ((bytes[0] & 0b111) << 2) | (bytes[1] >> 6),
    col: (bytes[1] >> 1) & 0b11111,
    race: bytes[1] & 1,
  };
  if (packet.row >= SIDE || packet.col >= SIDE) return null;
  if (type === 'cat') {
    packet.mode = MODES[packet.id];
    if (!packet.mode) return null;
  }
  if (type === 'cheese') {
    packet.cheese = { row: bytes[2], col: bytes[3] };
    if (packet.cheese.row >= SIDE || packet.cheese.col >= SIDE) return null;
  }
  if (type === 'caught') {
    packet.drop = bytes[2] === NOWHERE && bytes[3] === NOWHERE ? null : { row: bytes[2], col: bytes[3] };
    if (packet.drop && (packet.drop.row >= SIDE || packet.drop.col >= SIDE)) return null;
  }
  return packet;
}

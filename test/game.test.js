import { describe, expect, test } from 'vitest';
import { botStep } from '../src/game/bot.js';
import { CHEESE_TO_WIN, Match, STEP_MS } from '../src/game/match.js';
import { CORNERS, SIDE, at, buildMaze, distances, placeCheese } from '../src/game/maze.js';
import { decode, encodeCheese, encodeMove, encodeStart, encodeWin } from '../src/game/protocol.js';
import { RaceView } from '../src/game/view.js';

// A small seeded generator, so a failing maze can be made again.
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const everyone = [true, true, true, true];

describe('the maze', () => {
  test('every floor square can be reached, and the outer wall is whole', () => {
    for (let seed = 0; seed < 300; seed++) {
      const floor = buildMaze(seeded(seed));
      const dist = distances(floor, 1, 1);
      floor.forEach((open, i) => open && expect(dist[i]).toBeGreaterThanOrEqual(0));
      for (let i = 0; i < SIDE; i++) {
        for (const edge of [at(0, i), at(SIDE - 1, i), at(i, 0), at(i, SIDE - 1)]) expect(floor[edge]).toBe(0);
      }
      for (const [r, c] of CORNERS) {
        expect(floor[at(r, c === 1 ? 2 : c - 1)] + floor[at(r === 1 ? 2 : r - 1, c)]).toBe(2);
      }
    }
  });

  test('a cheese lands on floor, away from every rat and about as far from each', () => {
    let spread = 0;
    for (let seed = 0; seed < 200; seed++) {
      const random = seeded(seed);
      const floor = buildMaze(random);
      const rats = CORNERS.map(([row, col]) => ({ row, col }));
      const cheese = placeCheese(floor, rats, random);
      const away = rats.map((r) => distances(floor, r.row, r.col)[at(cheese.row, cheese.col)]);
      expect(floor[at(cheese.row, cheese.col)]).toBe(1);
      expect(Math.min(...away)).toBeGreaterThanOrEqual(11);
      spread += Math.max(...away) - Math.min(...away);
    }
    expect(spread / 200).toBeLessThan(10);
  });
});

describe('the protocol', () => {
  test('a move is two bytes, a new cheese four, the whole maze 59', () => {
    const floor = buildMaze(seeded(1));
    expect(encodeMove(3, 19, 20, 1)).toHaveLength(2);
    expect(encodeCheese(0, 1, 2, { row: 3, col: 4 }, 0)).toHaveLength(4);
    expect(encodeStart(floor, { row: 1, col: 1 }, 0)).toHaveLength(59);
  });

  test('every packet comes back as it went', () => {
    for (let id = 0; id < 4; id++) {
      for (let row = 0; row < SIDE; row++) {
        for (let col = 0; col < SIDE; col++) {
          expect(decode(encodeMove(id, row, col, 1))).toEqual({ type: 'move', id, row, col, race: 1 });
          expect(decode(encodeWin(id, row, col, 0))).toEqual({ type: 'win', id, row, col, race: 0 });
        }
      }
    }
    expect(decode(encodeCheese(2, 5, 6, { row: 20, col: 19 }, 1))).toEqual({ type: 'cheese', id: 2, row: 5, col: 6, race: 1, cheese: { row: 20, col: 19 } });
    const floor = buildMaze(seeded(2));
    expect(decode(encodeStart(floor, { row: 9, col: 7 }, 1))).toEqual({ type: 'start', race: 1, cheese: { row: 9, col: 7 }, floor });
  });

  test('junk is nothing', () => {
    for (const bytes of [[], [0], [0xff, 0xff], [0b01000000], [0b01000111, 0b11111110], [0b01000000, 0, 0], [0b10100000, 1, 1]]) {
      expect(decode(Uint8Array.from(bytes))).toBeNull();
    }
  });
});

describe('the referee', () => {
  const open = () => Uint8Array.from({ length: SIDE * SIDE }, (_, i) => {
    const [r, c] = [Math.floor(i / SIDE), i % SIDE];
    return r && c && r < SIDE - 1 && c < SIDE - 1 ? 1 : 0;
  });
  const match = (seats = everyone) => new Match(seats, { floor: open(), random: seeded(4) });

  test('refuses walls, jumps, diagonals and another rat', () => {
    const m = match();
    m.cheese = { row: 10, col: 10 };
    expect(m.move(0, 0, 1, 1000)).toBe('no');
    expect(m.move(0, 1, 3, 1000)).toBe('no');
    expect(m.move(0, 2, 2, 1000)).toBe('no');
    expect(m.move(0, 1, 1, 1000)).toBe('no');
    m.rats[1].col = 2;
    expect(m.move(0, 1, 2, 1000)).toBe('no');
    expect(m.move(0, 2, 1, 1000)).toBe('move');
  });

  test('nobody goes faster than a held key for long', () => {
    const m = match([true, false, false, false]);
    m.cheese = { row: 19, col: 19 };
    let made = 0;
    for (let t = 1000; t < 11000; t += 20) {
      const { row, col } = m.rats[0];
      if (m.move(0, row === 1 ? 2 : 1, col, t) === 'move') made++;
    }
    expect(made).toBeLessThanOrEqual(10000 / (STEP_MS * 0.93) + 5);
    expect(made).toBeGreaterThan(70);
  });

  test('the third cheese wins, and nothing counts after it', () => {
    const m = match([true, true, false, false]);
    let t = 0;
    for (let n = 1; n <= CHEESE_TO_WIN; n++) {
      const { row, col } = m.rats[0];
      m.cheese = { row, col: col + 1 };
      expect(m.move(0, row, col + 1, (t += 1000))).toBe(n === CHEESE_TO_WIN ? 'win' : 'cheese');
    }
    expect(m.winner).toBe(0);
    expect(m.move(1, 2, SIDE - 2, t + 1000)).toBe('no');
  });
});

describe("a player's view", () => {
  // A player and a referee with the network between them.
  const table = () => {
    const m = new Match([true, true, false, false], { random: seeded(8) });
    const sent = [];
    const view = new RaceView(0, [{ name: 'A' }, { name: 'B' }, null, null], (b) => sent.push(b));
    view.receive(encodeStart(m.floor, m.cheese, 1));
    return { m, view, sent };
  };
  const answer = (m, view, bytes, t) => {
    const p = decode(bytes);
    const result = m.move(0, p.row, p.col, t);
    const { row, col } = m.rats[0];
    view.receive(result === 'cheese' ? encodeCheese(0, row, col, m.cheese, 1) : encodeMove(0, row, col, 1));
    return result;
  };

  test('steps show before the host answers', () => {
    const { view } = table();
    expect(view.step([0, 1])).toBe(true);
    expect(view.rats[0].col).toBe(2);
  });

  test('ends up where the host says after a refusal in the middle of a run', () => {
    const { m, view, sent } = table();
    view.step([0, 1]);
    view.step([0, -1]);
    view.step([1, 0]);
    Object.assign(m.rats[1], { row: 1, col: 2 }); // the other rat got there first
    sent.forEach((bytes, i) => answer(m, view, bytes, 5000 + i * 500));
    expect(view.pending).toHaveLength(0);
    expect([view.rats[0].row, view.rats[0].col]).toEqual([m.rats[0].row, m.rats[0].col]);
  });

  test('ignores packets from the last race', () => {
    const { view } = table();
    expect(view.receive(encodeMove(1, 2, SIDE - 2, 0))).toBeNull();
    expect(view.rats[1].row).toBe(1);
  });
});

test('four bots always finish a race, on squares they could know about', () => {
  for (let seed = 0; seed < 40; seed++) {
    const m = new Match(everyone, { random: seeded(seed) });
    let t = 0;
    let turns = 0;
    while (m.winner === null && turns++ < 3000) {
      t += 60;
      const step = botStep(m, turns % 4);
      if (step) m.move(turns % 4, step.row, step.col, t);
    }
    expect(m.winner, `seed ${seed}`).not.toBeNull();
  }
});

import { expect, test } from 'vitest';
import { STEP_MS } from '../src/game/match.js';
import { Steering } from '../src/ui/steering.js';

// Plays key events against a map at 60 frames a second, paced as main.js paces it.
// '#' is wall. Returns every square the rat stood on, as 'row,col'.
function walk(map, start, events, ms = 2000) {
  const steering = new Steering();
  const DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
  let [row, col] = start;
  let nextStep = 0;
  const path = [];
  const due = [...events];
  for (let now = 0; now < ms; now += 1000 / 60) {
    while (due.length && due[0][0] <= now) {
      const [at, what, dir] = due.shift();
      steering[what](dir, at);
    }
    const go = (dir) => {
      const [r, c] = [row + DIRS[dir][0], col + DIRS[dir][1]];
      if ((map[r]?.[c] ?? '#') === '#') return false;
      [row, col] = [r, c];
      path.push(`${r},${c}`);
      return true;
    };
    if (now >= nextStep && steering.next(now, go)) nextStep = (now - nextStep < STEP_MS / 4 ? nextStep : now) + STEP_MS;
  }
  return path;
}
const tap = (at, dir, length = 90) => [[at, 'press', dir], [at + length, 'release', dir]];
const hall = ['..............'];
const corner = ['####.###', '........'];

test('one press is one square, quick or slow', () => {
  for (const length of [5, 60, 120, 200, 280]) expect(walk(hall, [0, 0], tap(50, 'right', length))).toEqual(['0,1']);
});

test('five presses are five squares', () => {
  const presses = [0, 1, 2, 3, 4].flatMap((i) => tap(50 + i * 220, 'right'));
  expect(walk(hall, [0, 0], presses)).toHaveLength(5);
});

test('holding walks at a steady pace and stops on letting go', () => {
  const path = walk(hall, [0, 0], [[0, 'press', 'right'], [1000, 'release', 'right']], 3000);
  expect(path).toHaveLength(5); // at 0, 300, 500, 700 and 900 ms
});

test('a turn tapped early is taken at the corner', () => {
  const path = walk(corner, [1, 0], [[0, 'press', 'right'], ...tap(600, 'up', 80), [760, 'release', 'right']]);
  expect(path).toEqual(['1,1', '1,2', '1,3', '1,4', '0,4']);
});

test('a second key held takes the corner, and the first does not pull you on from it', () => {
  const path = walk(corner, [1, 0], [[0, 'press', 'right'], [350, 'press', 'up']], 3000);
  expect(path.at(-1)).toBe('0,4');
});

test('two quick taps make the turn', () => {
  expect(walk(corner, [1, 3], [...tap(50, 'right'), ...tap(130, 'up')])).toEqual(['1,4', '0,4']);
});

test('a press into a wall does nothing later', () => {
  expect(walk(corner, [1, 3], [...tap(50, 'up'), ...tap(200, 'right')])).toEqual(['1,4']);
});

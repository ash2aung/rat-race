import { expect, test } from 'vitest';
import { SIZES, classicLook, cleanLook, shuffleLook } from '../src/game/look.js';
import { Host } from '../src/net/host.js';
import { CELL, COLOUR_CHOICES, FRAMES, FUR_CHOICES, HAT_NAMES, PATTERNS, pixels } from '../src/ui/rats.js';

test('there is something to draw for every number a look can hold', () => {
  expect([FUR_CHOICES, HAT_NAMES, COLOUR_CHOICES, PATTERNS, COLOUR_CHOICES, COLOUR_CHOICES].map((list) => list.length)).toEqual(SIZES);
  const plain = [0, 0, 0, 0, 0, 1];
  SIZES.forEach((size, part) => {
    for (let n = 0; n < size; n++) {
      for (let frame = 0; frame < FRAMES; frame++) {
        const drawn = pixels(plain.with(part, n), frame);
        expect(drawn.length).toBe(CELL * CELL * 4);
        expect(drawn.filter((_, i) => i % 4 === 3 && drawn[i]).length).toBeGreaterThan(200);
      }
    }
  });
});

test('every choice looks different from every other, from the front and the back', () => {
  for (const frame of [1, 4]) {
    SIZES.forEach((size, part) => {
      const base = [0, 1, 0, 0, 0, 1];
      const seen = new Set([...Array(size).keys()].map((n) => pixels(base.with(part, n), frame).join()));
      expect(seen.size).toBe(size);
    });
  }
});

test('hats and rats stay inside their box', () => {
  for (let hat = 0; hat < HAT_NAMES.length; hat++) {
    for (let frame = 0; frame < FRAMES; frame++) {
      const drawn = pixels([0, hat, 0, 0, 0, 1], frame);
      const row = (y) => drawn.slice(y * CELL * 4, (y + 1) * CELL * 4);
      // Anything but outline along the top would mean the rest had been cut off.
      expect(row(0).some((v, i) => i % 4 !== 3 && v)).toBe(false);
    }
  }
});

test('only a real look is let in', () => {
  expect(cleanLook([0, 1, 2, 3, 4, 5])).toEqual([0, 1, 2, 3, 4, 5]);
  for (const bad of [null, 'red', {}, [], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5, 6], [0, 9, 0, 0, 0, 0], [-1, 0, 0, 0, 0, 0], [0.5, 0, 0, 0, 0, 0], ['0', 0, 0, 0, 0, 0]]) {
    expect(cleanLook(bad)).toBe(null);
  }
  for (let i = 0; i < 500; i++) {
    const look = shuffleLook();
    expect(cleanLook(look)).toEqual(look);
    expect(look[4]).not.toBe(look[5]);
  }
  for (const id of [0, 1, 2, 3]) expect(cleanLook(classicLook(id))).not.toBe(null);
});

test('everyone in a room hears what everyone is wearing', () => {
  const host = new Host({ code: 'BCDF' });
  const inbox = [[], []];
  const link = (i) => ({ send: (data) => typeof data === 'string' && inbox[i].push(JSON.parse(data)), close() {} });
  const last = (i, t) => inbox[i].filter((m) => m.t === t).at(-1);
  host.join(link(0), 'A', 'token-number-0', [1, 2, 3, 4, 5, 6]);
  host.join(link(1), 'B', 'token-number-1', 'nonsense');
  expect(last(1, 'room').seats.map((s) => s?.look)).toEqual([[1, 2, 3, 4, 5, 6], null, undefined, undefined]);
  // Anyone may change their own, and rubbish changes nothing.
  host.receive(1, JSON.stringify({ t: 'look', look: [7, 8, 11, 6, 11, 11] }));
  host.receive(1, JSON.stringify({ t: 'look', look: [99] }));
  expect(last(0, 'room').seats[1].look).toEqual([7, 8, 11, 6, 11, 11]);
  host.receive(0, '{"t":"start"}');
  expect(last(0, 'race').racers.map((r) => r?.look)).toEqual([[1, 2, 3, 4, 5, 6], [7, 8, 11, 6, 11, 11], undefined, undefined]);
  host.close();
});

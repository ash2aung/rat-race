import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { distances, SIDE, at } from '../src/game/maze.js';
import { decode, encodeMove } from '../src/game/protocol.js';
import { COUNTDOWN_MS, Host, cleanName } from '../src/net/host.js';

let host;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  host.close();
  vi.useRealTimers();
});

const player = () => {
  const got = [];
  return { got, closed: false, send: (d) => got.push(d), close() { this.closed = true; } };
};
const json = (link, t) => link.got.filter((d) => typeof d === 'string').map((d) => JSON.parse(d)).filter((m) => m.t === t);
const packets = (link) => link.got.filter((d) => typeof d !== 'string').map(decode);
const room = (links, options) => {
  host = new Host(options);
  return links.map((link, i) => host.join(link, `P${i}`));
};

test('four sit down, a fifth is told it is full, and a leaver frees the seat', () => {
  const links = Array.from({ length: 5 }, player);
  expect(room(links)).toEqual([0, 1, 2, 3, -1]);
  expect(json(links[4], 'full')).toHaveLength(1);
  host.leave(2);
  expect(json(links[0], 'room').at(-1).seats[2]).toBeNull();
  expect(host.join(player(), 'New')).toBe(2);
});

test('without bots it takes two to race', () => {
  room([player()], { bots: false });
  expect(host.canStart).toBe(false);
  host.join(player(), 'B');
  expect(host.canStart).toBe(true);
});

test('everyone gets the same maze, and nobody moves before the count is over', () => {
  const links = [player(), player()];
  room(links, { bots: false });
  host.start();
  const [a, b] = links.map((l) => packets(l)[0]);
  expect(a).toEqual(b);
  const right = encodeMove(0, 1, 2, a.race);
  host.receive(0, right);
  expect(host.match.rats[0].col).toBe(1);
  vi.advanceTimersByTime(COUNTDOWN_MS + 10);
  host.receive(0, right);
  expect(host.match.rats[0].col).toBe(2);
  expect(packets(links[1]).at(-1)).toMatchObject({ type: 'move', id: 0, row: 1, col: 2 });
});

test("you can only move your own rat, and junk doesn't matter", () => {
  const links = [player(), player()];
  room(links, { bots: false });
  host.start();
  vi.advanceTimersByTime(COUNTDOWN_MS + 10);
  host.receive(1, encodeMove(0, 1, 2, host.raceNumber));
  for (const junk of ['{', '{"t":"race"}', new Uint8Array(0), new Uint8Array(500)]) host.receive(1, junk);
  expect(host.match.rats[0].col).toBe(1);
});

test('someone who drops out mid-race is replaced by a bot that plays on', () => {
  const links = [player(), player()];
  room(links);
  host.start();
  vi.advanceTimersByTime(COUNTDOWN_MS + 10);
  host.leave(1);
  expect(json(links[0], 'left')).toEqual([{ t: 'left', id: 1, bot: true }]);
  vi.advanceTimersByTime(3000);
  expect(packets(links[0]).some((p) => p.type === 'move' && p.id === 1)).toBe(true);
});

test('someone who joins mid-race waits for the next one', () => {
  room([player()]);
  host.start();
  const late = player();
  const id = host.join(late, 'Late');
  expect(json(late, 'room').at(-1).racing).toBe(true);
  vi.advanceTimersByTime(COUNTDOWN_MS + 2000);
  expect(packets(late)).toHaveLength(0);
  host.finish();
  host.start();
  expect(packets(late)[0].type).toBe('start');
  expect(json(late, 'race')[0].you).toBe(id);
});

test('a full race can be won over the wire', () => {
  const link = player();
  room([link, player()], { bots: false });
  host.start();
  vi.advanceTimersByTime(COUNTDOWN_MS + 10);
  for (let guard = 0; host.match && guard < 500; guard++) {
    const { rats, cheese, floor } = host.match;
    const home = distances(floor, cheese.row, cheese.col);
    const here = at(rats[0].row, rats[0].col);
    const next = [-SIDE, 1, SIDE, -1].map((d) => here + d).find((i) => home[i] >= 0 && home[i] < home[here]);
    host.receive(0, encodeMove(0, Math.floor(next / SIDE), next % SIDE, host.raceNumber));
    vi.advanceTimersByTime(130);
  }
  expect(packets(link).at(-1)).toMatchObject({ type: 'win', id: 0 });
  expect(json(link, 'room').at(-1)).toMatchObject({ racing: false, seats: [{ wins: 1 }, { wins: 0 }, null, null] });
});

test('a silent guest is dropped, but not because this page slept', () => {
  const guest = player();
  room([{ ...player(), local: true }, guest]);
  vi.advanceTimersByTime(10000);
  expect(host.seats[1]).not.toBeNull();
  vi.advanceTimersByTime(6000);
  expect(host.seats[1]).toBeNull();
  expect(guest.closed).toBe(true);
});

test('names are trimmed to something that fits', () => {
  room([]);
  expect(cleanName('  a\n\u0000b  ')).toBe('a b');
  expect(cleanName('x'.repeat(50))).toHaveLength(12);
  expect(cleanName('')).toBe('Rat');
  expect(cleanName({})).toBe('Rat');
});

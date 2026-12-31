import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { CORNERS, SIDE, at, distances } from '../src/game/maze.js';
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
const tell = (id, order) => host.receive(id, JSON.stringify(order));
const room = (links, { cat = false, ...options } = {}) => {
  host = new Host({ code: 'BCDF', ...options });
  host.cat = cat;
  return links.map((link, i) => host.join(link, `P${i}`, `token-number-${i}`));
};
const go = () => {
  tell(host.leader, { t: 'start' });
  vi.advanceTimersByTime(COUNTDOWN_MS + 10);
};

test('four sit down, a fifth is turned away, and a leaver frees the seat', () => {
  expect(room(Array.from({ length: 5 }, player))).toEqual([0, 1, 2, 3, -1]);
  tell(2, { t: 'bye' });
  expect(host.seats[2]).toBeNull();
  expect(host.join(player(), 'New', 'token-number-9')).toBe(2);
});

test('two people can race with no bots at all', () => {
  const links = [player(), player()];
  room(links);
  expect(json(links[0], 'room').at(-1).seats.map((s) => !!s)).toEqual([true, true, false, false]);
  go();
  expect(host.match.running.map((r) => r.id)).toEqual([0, 1]);
  vi.advanceTimersByTime(5000);
  expect(packets(links[0]).filter((p) => p.type === 'move')).toHaveLength(0);
});

test('one alone needs somebody: a friend or a bot', () => {
  room([player()]);
  tell(0, { t: 'start' });
  expect(host.match).toBeNull();
  tell(0, { t: 'bot', seat: 2, on: true });
  go();
  expect(host.match.running.map((r) => r.id)).toEqual([0, 2]);
});

test('bots come and go one seat at a time, and give up a seat to a person', () => {
  room([player()]);
  for (const seat of [1, 2, 3]) tell(0, { t: 'bot', seat, on: true });
  tell(0, { t: 'bot', seat: 2, on: false });
  expect(host.seats.map((s) => s?.bot ?? s?.name)).toEqual(['P0', true, undefined, true]);
  expect(host.join(player(), 'A', 'token-number-5')).toBe(2);
  expect(host.join(player(), 'B', 'token-number-6')).toBe(1);
});

test('only whoever leads the room can change it, and the lead passes to whoever came next', () => {
  room([player(), player(), player()]);
  tell(1, { t: 'bot', seat: 3, on: true });
  tell(1, { t: 'cat', on: true });
  tell(1, { t: 'start' });
  expect([host.seats[3], host.cat, host.match]).toEqual([null, false, null]);
  tell(0, { t: 'bot', seat: 1, on: false });
  expect(host.seats[1].name).toBe('P1');
  tell(0, { t: 'bye' });
  host.join(player(), 'Late', 'token-number-7');
  expect(host.leader).toBe(1);
});

test('everyone gets the same maze, and nobody moves before the count is over', () => {
  const links = [player(), player()];
  room(links);
  tell(0, { t: 'start' });
  const [a, b] = links.map((l) => packets(l)[0]);
  expect(a).toEqual(b);
  const right = encodeMove(0, 1, 2, a.race);
  host.receive(0, right);
  expect(host.match.rats[0].col).toBe(1);
  vi.advanceTimersByTime(COUNTDOWN_MS + 10);
  host.receive(0, right);
  expect(packets(links[1]).at(-1)).toMatchObject({ type: 'move', id: 0, row: 1, col: 2 });
});

test("you can only move your own rat, and junk doesn't matter", () => {
  room([player(), player()]);
  go();
  host.receive(1, encodeMove(0, 1, 2, host.raceNumber));
  for (const junk of ['{', 'null', '[]', '{"t":"bot","seat":"x"}', new Uint8Array(0), new Uint8Array(500)]) {
    host.receive(1, junk);
    host.receive(0, junk);
  }
  expect(host.match.rats[0].col).toBe(1);
});

test('the race goes on without someone who leaves, and ends when only one is left', () => {
  const links = [player(), player(), player()];
  room(links);
  go();
  tell(2, { t: 'bye' });
  expect(json(links[0], 'left')).toEqual([{ t: 'left', id: 2 }]);
  expect(host.match).not.toBeNull();
  tell(1, { t: 'bye' });
  expect(json(links[0], 'alone')).toHaveLength(1);
  expect(host.match).toBeNull();
});

test('a dropped connection gets its seat, its race and its score back', () => {
  const links = [player(), player()];
  room(links);
  go();
  host.receive(1, encodeMove(1, 1, SIDE - 3, host.raceNumber));
  host.match.rats[1].score = 2;
  host.dropped(1, links[1]);
  expect(json(links[0], 'room').at(-1).seats[1].away).toBe(true);
  vi.advanceTimersByTime(6000);
  const back = player();
  expect(host.join(back, 'P1', 'token-number-1')).toBe(1);
  expect(json(back, 'race')[0]).toMatchObject({ you: 1, wait: 0 });
  expect(json(back, 'sync')[0].rats[1]).toEqual([1, SIDE - 3, 2, 0]);
  host.dropped(1, links[1]); // the old connection's own close, arriving late
  expect(host.seats[1].link).toBe(back);
});

test('a seat is not held for ever, and an empty room closes', () => {
  const onEmpty = vi.fn();
  const links = [player(), player()];
  room(links, { onEmpty });
  host.dropped(1, links[1]);
  const pong = setInterval(() => tell(0, { t: 'pong' }), 3000);
  vi.advanceTimersByTime(60000);
  expect(host.seats[1]).not.toBeNull();
  vi.advanceTimersByTime(40000);
  expect(host.seats[1]).toBeNull();
  clearInterval(pong);
  vi.advanceTimersByTime(130000);
  expect(onEmpty).toHaveBeenCalledTimes(1);
});

test('someone who joins mid-race waits for the next one', () => {
  room([player(), player()]);
  go();
  const late = player();
  const id = host.join(late, 'Late', 'token-number-8');
  expect(json(late, 'room').at(-1).racing).toBe(true);
  expect(packets(late)).toHaveLength(0);
  host.finish();
  go();
  expect(packets(late)[0].type).toBe('start');
  expect(json(late, 'race')[0].you).toBe(id);
});

test('a full race can be won over the wire', () => {
  const link = player();
  room([link, player()]);
  go();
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

test('the cat catches a rat that stands still, which goes home a cheese short', () => {
  const links = [player(), player()];
  room(links, { cat: true });
  go();
  const { match } = host;
  const inner = [...distances(match.floor, match.cat.row, match.cat.col)].findIndex((d) => d === 5);
  Object.assign(match.rats[0], { row: Math.floor(inner / SIDE), col: inner % SIDE, score: 2 });
  const pong = setInterval(() => [0, 1].forEach((id) => tell(id, { t: 'pong' })), 3000);
  vi.advanceTimersByTime(8500);
  clearInterval(pong);
  expect(packets(links[1]).filter((p) => p.type === 'caught')).toMatchObject([{ id: 0, row: 1, col: 1, drop: match.drops[0] }]);
  expect(match.drops).toHaveLength(1);
  expect(match.rats[0]).toMatchObject({ row: CORNERS[0][0], col: CORNERS[0][1], score: 1 });
});

test('every race is somewhere else, and all the settings come round', () => {
  room([player(), player()]);
  const seen = [];
  for (let i = 0; i < 24; i++) {
    tell(0, { t: 'start' });
    seen.push(host.setting);
    host.finish();
  }
  expect(seen.every((setting, i) => setting !== seen[i - 1])).toBe(true);
  expect(new Set(seen.slice(0, 6)).size).toBe(6);
});

test('names are trimmed to something that fits', () => {
  room([]);
  expect(cleanName('  a\n\u0000b  ')).toBe('a b');
  expect(cleanName('x'.repeat(50))).toHaveLength(12);
  expect(cleanName('')).toBe('Rat');
  expect(cleanName({})).toBe('Rat');
});

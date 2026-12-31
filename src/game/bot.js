// A rat for an empty seat. It plays by the players' rules: it knows only the squares the race has
// uncovered, takes the rest for open floor, and thinks again after every step.
import { SIDE, at } from './maze.js';

const CAT_REACH = 4; // it keeps this far from the cat if it can
const UNKNOWN_COST = 1.6; // it would rather go a little further by a way it can see

export function botStep(match, id) {
  const me = match.rats[id];
  const goals = new Set([match.cheese, ...match.drops].map((c) => at(c.row, c.col)));
  const start = at(me.row, me.col);
  const taken = new Set(match.running.filter((r) => r !== me).map((r) => at(r.row, r.col)));
  const next = search(match, start, goals, taken) ?? search(match, start, goals, new Set());
  if (next === null || taken.has(next)) return null;
  return { row: Math.floor(next / SIDE), col: next % SIDE };
}

function search({ floor, seen, cat }, start, goals, taken) {
  const cost = new Float32Array(SIDE * SIDE).fill(Infinity);
  const from = new Int16Array(SIDE * SIDE).fill(-1);
  const open = new Set([start]);
  let goal = -1; // whichever cheese is quickest to reach
  cost[start] = 0;
  while (open.size) {
    let here = -1;
    for (const i of open) if (here === -1 || cost[i] < cost[here]) here = i;
    if (goals.has(here)) {
      goal = here;
      break;
    }
    open.delete(here);
    for (const d of [-SIDE, 1, SIDE, -1]) {
      const to = here + d;
      const [r, c] = [Math.floor(to / SIDE), to % SIDE];
      if (r < 1 || c < 1 || r > SIDE - 2 || c > SIDE - 2 || taken.has(to)) continue;
      if (seen[to] && !floor[to]) continue;
      const near = cat && cat.mode !== 'nap' ? CAT_REACH + 1 - Math.abs(cat.row - r) - Math.abs(cat.col - c) : 0;
      const total = cost[here] + (seen[to] ? 1 : UNKNOWN_COST) + (near > 0 ? near * 4 : 0);
      if (total >= cost[to]) continue;
      cost[to] = total;
      from[to] = here;
      open.add(to);
    }
  }
  if (goal === -1 || goal === start) return null;
  let step = goal;
  while (from[step] !== start) step = from[step];
  return step;
}

// Slower than a player holding a key, with a pause for thought now and then.
export const botPause = (random = Math.random) => 400 + random() * 80 + (random() < 0.08 ? 400 : 0);
